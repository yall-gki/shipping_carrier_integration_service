import { z } from "zod";
import dotenv from "dotenv";
import type { UpsConfig } from "../carriers/ups/upsConfig";

dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().int().default(3000),
  UPS_CLIENT_ID: z.string().min(1, "UPS_CLIENT_ID is required"),
  UPS_CLIENT_SECRET: z.string().min(1, "UPS_CLIENT_SECRET is required"),
  UPS_OAUTH_URL: z.string().url().default("https://wwwcie.ups.com/security/v1/oauth/token"),
  UPS_BASE_URL: z.string().url().default("https://wwwcie.ups.com/api"),
  UPS_RATE_VERSION: z.string().default("v2403"),
  UPS_PICKUP_TYPE: z.string().default("01"),
  UPS_REQUEST_TIMEOUT_MS: z.coerce.number().int().default(15000),
  UPS_SHIPPER_NUMBER: z.string().optional(),
  UPS_SHIPPER_NAME: z.string().optional()
});

const env = envSchema.parse(process.env);

export const config = {
  port: env.PORT,
  ups: {
    clientId: env.UPS_CLIENT_ID,
    clientSecret: env.UPS_CLIENT_SECRET,
    oauthUrl: env.UPS_OAUTH_URL,
    baseUrl: env.UPS_BASE_URL,
    rateVersion: env.UPS_RATE_VERSION,
    pickupType: env.UPS_PICKUP_TYPE,
    requestTimeoutMs: env.UPS_REQUEST_TIMEOUT_MS,
    shipperNumber: env.UPS_SHIPPER_NUMBER,
    shipperName: env.UPS_SHIPPER_NAME ?? "Cybership"
  } satisfies UpsConfig
};
