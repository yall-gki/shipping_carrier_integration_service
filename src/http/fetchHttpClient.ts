import type { HttpClient, HttpRequest, HttpResponse } from "./types";
import { HttpNetworkError, HttpTimeoutError } from "./errors";

export class FetchHttpClient implements HttpClient {
  async request(request: HttpRequest): Promise<HttpResponse> {
    const controller = new AbortController();
    const timeout = request.timeoutMs ?? 15000;
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
      const response = await fetch(request.url, {
        method: request.method,
        headers: request.headers,
        body: request.body,
        signal: controller.signal
      });

      const body = await response.text();
      const headers: Record<string, string> = {};
      response.headers.forEach((value, key) => {
        headers[key] = value;
      });

      return {
        status: response.status,
        headers,
        body
      };
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new HttpTimeoutError();
      }

      throw new HttpNetworkError(error instanceof Error ? error.message : "Network error");
    } finally {
      clearTimeout(timeoutId);
    }
  }
}
