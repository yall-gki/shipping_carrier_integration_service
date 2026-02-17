import { config } from "./config/env";
import { CarrierRegistry } from "./carriers/registry";
import { createUpsIntegration } from "./carriers/ups/upsIntegration";
import { UpsAuthClient } from "./carriers/ups/upsAuthClient";
import { UpsRateClient } from "./carriers/ups/upsRateClient";
import { FetchHttpClient } from "./http/fetchHttpClient";
import { RateService } from "./services/rateService";
import { SystemClock } from "./utils/clock";

export function buildRateService(): RateService {
  const http = new FetchHttpClient();
  const clock = new SystemClock();
  const authClient = new UpsAuthClient(http, config.ups, clock);
  const rateClient = new UpsRateClient(http, authClient, config.ups);

  const registry = new CarrierRegistry();
  registry.register(createUpsIntegration(rateClient));

  return new RateService(registry);
}
