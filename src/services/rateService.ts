import { ZodError } from "zod";
import type { CarrierName, RateQuote, RateRequest } from "../domain/types";
import { parseRateRequest } from "../domain/schemas";
import { CarrierRegistry } from "../carriers/registry";
import { CarrierError } from "../errors/types";

export class RateService {
  constructor(
    private readonly registry: CarrierRegistry,
    private readonly defaultCarrier: CarrierName = "UPS"
  ) {}

  async getRates(input: unknown, carrier?: string): Promise<RateQuote[]> {
    let request: RateRequest;
    try {
      request = parseRateRequest(input);
    } catch (error) {
      if (error instanceof ZodError) {
        throw new CarrierError({
          type: "VALIDATION",
          message: "Invalid rate request",
          details: error.flatten()
        });
      }
      throw error;
    }

    const carrierName = resolveCarrierName(carrier, this.defaultCarrier);
    const operation = this.registry.getOperation(carrierName, "rate");
    return operation.execute(request);
  }
}

const SUPPORTED_CARRIERS: CarrierName[] = ["UPS", "FEDEX", "USPS", "DHL"];

function resolveCarrierName(value: unknown, fallback: CarrierName): CarrierName {
  if (!value) {
    return fallback;
  }

  if (typeof value !== "string") {
    throw new CarrierError({
      type: "VALIDATION",
      message: "Carrier must be a string"
    });
  }

  const normalized = value.toUpperCase();
  if (SUPPORTED_CARRIERS.includes(normalized as CarrierName)) {
    return normalized as CarrierName;
  }

  throw new CarrierError({
    type: "VALIDATION",
    message: `Unsupported carrier: ${value}`
  });
}
