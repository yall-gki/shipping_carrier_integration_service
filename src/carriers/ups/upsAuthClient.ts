import type { HttpClient } from "../../http/types";
import { HttpNetworkError, HttpTimeoutError } from "../../http/errors";
import { CarrierError } from "../../errors/types";
import type { Clock } from "../../utils/clock";
import { zUpsTokenResponse } from "./upsSchemas";
import type { UpsConfig } from "./upsConfig";

const EXPIRY_BUFFER_MS = 30_000;

interface TokenCache {
  token: string;
  expiresAt: number;
}

export class UpsAuthClient {
  private cache?: TokenCache;

  constructor(
    private readonly http: HttpClient,
    private readonly config: UpsConfig,
    private readonly clock: Clock
  ) {}

  async getAccessToken(): Promise<string> {
    const now = this.clock.now();
    if (this.cache && this.cache.expiresAt > now) {
      return this.cache.token;
    }

    const body = new URLSearchParams({
      grant_type: "client_credentials"
    }).toString();

    const authorization = Buffer.from(
      `${this.config.clientId}:${this.config.clientSecret}`
    ).toString("base64");

    try {
      const response = await this.http.request({
        method: "POST",
        url: this.config.oauthUrl,
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: `Basic ${authorization}`
        },
        body,
        timeoutMs: this.config.requestTimeoutMs
      });

      if (response.status >= 400) {
        throw new CarrierError({
          type: "AUTH",
          message: `UPS OAuth failed with status ${response.status}`,
          carrier: "UPS",
          status: response.status,
          retryable: response.status >= 500
        });
      }

      const parsedBody = safeJson(response.body);
      const parsedToken = zUpsTokenResponse.safeParse(parsedBody);
      if (!parsedToken.success) {
        throw new CarrierError({
          type: "PARSE",
          message: "Unable to parse UPS OAuth response",
          carrier: "UPS",
          details: parsedToken.error.flatten()
        });
      }

      const expiresAt = Math.max(
        now,
        now + parsedToken.data.expires_in * 1000 - EXPIRY_BUFFER_MS
      );

      this.cache = {
        token: parsedToken.data.access_token,
        expiresAt
      };

      return this.cache.token;
    } catch (error) {
      if (error instanceof CarrierError) {
        throw error;
      }

      if (error instanceof HttpTimeoutError) {
        throw new CarrierError({
          type: "TIMEOUT",
          message: "UPS OAuth request timed out",
          carrier: "UPS",
          retryable: true
        });
      }

      if (error instanceof HttpNetworkError) {
        throw new CarrierError({
          type: "NETWORK",
          message: "UPS OAuth network error",
          carrier: "UPS",
          retryable: true,
          details: error.message
        });
      }

      throw new CarrierError({
        type: "INTERNAL",
        message: "Unexpected UPS OAuth error",
        carrier: "UPS",
        details: error instanceof Error ? error.message : undefined
      });
    }
  }
}

function safeJson(payload: string): unknown {
  try {
    return JSON.parse(payload);
  } catch {
    throw new CarrierError({
      type: "PARSE",
      message: "Invalid JSON in UPS OAuth response",
      carrier: "UPS"
    });
  }
}
