import { z } from "zod";
import type { RateRequest } from "./types";

const zWeightUnit = z.enum(["LB", "KG"]);
const zDimensionUnit = z.enum(["IN", "CM"]);

export const zAddress = z.object({
  name: z.string().min(1).optional(),
  company: z.string().min(1).optional(),
  line1: z.string().min(1),
  line2: z.string().min(1).optional(),
  city: z.string().min(1),
  stateProvince: z.string().min(1).optional(),
  postalCode: z.string().min(1),
  countryCode: z.string().min(2).max(2)
});

export const zWeight = z.object({
  value: z.number().positive(),
  unit: zWeightUnit
});

export const zDimensions = z.object({
  length: z.number().positive(),
  width: z.number().positive(),
  height: z.number().positive(),
  unit: zDimensionUnit
});

export const zPackage = z.object({
  weight: zWeight,
  dimensions: zDimensions
});

export const zServiceLevel = z.enum([
  "GROUND",
  "2_DAY",
  "3_DAY",
  "NEXT_DAY",
  "NEXT_DAY_EARLY_AM",
  "NEXT_DAY_SAVER"
]);

export const zRateRequest = z.object({
  origin: zAddress,
  destination: zAddress,
  packages: z.array(zPackage).min(1),
  serviceLevel: zServiceLevel.optional(),
  shipper: zAddress.optional()
});

export function parseRateRequest(input: unknown): RateRequest {
  return zRateRequest.parse(input);
}
