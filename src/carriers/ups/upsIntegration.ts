import type { CarrierIntegration } from "../types";
import { UpsRateClient } from "./upsRateClient";

export function createUpsIntegration(rateClient: UpsRateClient): CarrierIntegration {
  return {
    name: "UPS",
    operations: {
      rate: {
        type: "rate",
        execute: (input) => rateClient.getRates(input)
      }
    }
  };
}
