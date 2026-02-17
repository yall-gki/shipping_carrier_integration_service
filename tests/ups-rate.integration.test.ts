import { CarrierRegistry } from "../src/carriers/registry";
import { createUpsIntegration } from "../src/carriers/ups/upsIntegration";
import { UpsAuthClient } from "../src/carriers/ups/upsAuthClient";
import { UpsRateClient } from "../src/carriers/ups/upsRateClient";
import type { UpsConfig } from "../src/carriers/ups/upsConfig";
import { RateService } from "../src/services/rateService";
import { StubHttpClient } from "./helpers/stubHttpClient";
import { HttpTimeoutError } from "../src/http/errors";

class TestClock {
  constructor(private nowMs: number) {}
  now(): number {
    return this.nowMs;
  }
  advance(ms: number): void {
    this.nowMs += ms;
  }
}

const config: UpsConfig = {
  clientId: "client-id",
  clientSecret: "client-secret",
  oauthUrl: "https://auth.example.test/oauth/token",
  baseUrl: "https://api.example.test",
  rateVersion: "v2403",
  pickupType: "01",
  requestTimeoutMs: 5000,
  shipperNumber: "A1B2C3",
  shipperName: "Cybership"
};

const rateRequest = {
  origin: {
    line1: "1000 UPS Dr",
    city: "New York",
    stateProvince: "NY",
    postalCode: "10001",
    countryCode: "US"
  },
  destination: {
    line1: "123 Market St",
    city: "Chicago",
    stateProvince: "IL",
    postalCode: "60601",
    countryCode: "US"
  },
  packages: [
    {
      weight: { value: 5, unit: "LB" },
      dimensions: { length: 10, width: 8, height: 4, unit: "IN" }
    }
  ],
  serviceLevel: "GROUND"
};

const tokenResponse = {
  access_token: "token-123",
  token_type: "Bearer",
  expires_in: 3600
};

const rateResponse = {
  RateResponse: {
    RatedShipment: [
      {
        Service: { Code: "03", Description: "UPS Ground" },
        TotalCharges: { CurrencyCode: "USD", MonetaryValue: "72.36" },
        GuaranteedDelivery: { BusinessDaysInTransit: "3" }
      }
    ]
  }
};

function buildService(stub: StubHttpClient, clock: TestClock): RateService {
  const authClient = new UpsAuthClient(stub, config, clock);
  const rateClient = new UpsRateClient(stub, authClient, config);
  const registry = new CarrierRegistry();
  registry.register(createUpsIntegration(rateClient));
  return new RateService(registry);
}

test("builds UPS request and parses normalized response", async () => {
  const stub = new StubHttpClient();
  const clock = new TestClock(0);
  const service = buildService(stub, clock);

  stub.enqueue(
    (req) => req.method === "POST" && req.url === config.oauthUrl,
    {
      status: 200,
      headers: {},
      body: JSON.stringify(tokenResponse)
    }
  );

  stub.enqueue(
    (req) => req.method === "POST" && req.url.endsWith("/rating/v2403/Rate"),
    {
      status: 200,
      headers: {},
      body: JSON.stringify(rateResponse)
    }
  );

  const quotes = await service.getRates(rateRequest, "UPS");

  expect(quotes).toHaveLength(1);
  expect(quotes[0]).toMatchObject({
    carrier: "UPS",
    serviceCode: "03",
    serviceLevel: "GROUND",
    serviceName: "UPS Ground",
    totalCharge: { amount: "72.36", currency: "USD" },
    deliveryDays: 3
  });

  const rateCall = stub.requests[1];
  const payload = JSON.parse(rateCall.body ?? "{}");

  expect(payload).toMatchObject({
    RateRequest: {
      Request: { RequestOption: "Rate" },
      PickupType: { Code: "01" },
      Shipment: {
        Shipper: {
          Name: "Cybership",
          ShipperNumber: "A1B2C3",
          Address: {
            AddressLine: ["1000 UPS Dr"],
            City: "New York",
            StateProvinceCode: "NY",
            PostalCode: "10001",
            CountryCode: "US"
          }
        },
        ShipTo: {
          Address: {
            AddressLine: ["123 Market St"],
            City: "Chicago",
            StateProvinceCode: "IL",
            PostalCode: "60601",
            CountryCode: "US"
          }
        },
        ShipFrom: {
          Address: {
            AddressLine: ["1000 UPS Dr"],
            City: "New York",
            StateProvinceCode: "NY",
            PostalCode: "10001",
            CountryCode: "US"
          }
        },
        Service: { Code: "03" }
      }
    }
  });
});

test("reuses token until expiry then refreshes", async () => {
  const stub = new StubHttpClient();
  const clock = new TestClock(0);
  const service = buildService(stub, clock);

  stub.enqueue(
    (req) => req.method === "POST" && req.url === config.oauthUrl,
    {
      status: 200,
      headers: {},
      body: JSON.stringify({
        access_token: "token-1",
        token_type: "Bearer",
        expires_in: 120
      })
    }
  );

  stub.enqueue(
    (req) => req.method === "POST" && req.url.endsWith("/rating/v2403/Rate"),
    {
      status: 200,
      headers: {},
      body: JSON.stringify(rateResponse)
    }
  );

  stub.enqueue(
    (req) => req.method === "POST" && req.url.endsWith("/rating/v2403/Rate"),
    {
      status: 200,
      headers: {},
      body: JSON.stringify(rateResponse)
    }
  );

  stub.enqueue(
    (req) => req.method === "POST" && req.url === config.oauthUrl,
    {
      status: 200,
      headers: {},
      body: JSON.stringify({
        access_token: "token-2",
        token_type: "Bearer",
        expires_in: 120
      })
    }
  );

  stub.enqueue(
    (req) => req.method === "POST" && req.url.endsWith("/rating/v2403/Rate"),
    {
      status: 200,
      headers: {},
      body: JSON.stringify(rateResponse)
    }
  );

  await service.getRates(rateRequest, "UPS");
  clock.advance(1000);
  await service.getRates(rateRequest, "UPS");
  clock.advance(1000 * 100);
  await service.getRates(rateRequest, "UPS");

  const tokenRequests = stub.requests.filter((req) => req.url === config.oauthUrl);
  expect(tokenRequests).toHaveLength(2);
});

test("maps UPS 4xx errors into structured upstream error", async () => {
  const stub = new StubHttpClient();
  const clock = new TestClock(0);
  const service = buildService(stub, clock);

  stub.enqueue(
    (req) => req.method === "POST" && req.url === config.oauthUrl,
    {
      status: 200,
      headers: {},
      body: JSON.stringify(tokenResponse)
    }
  );

  stub.enqueue(
    (req) => req.method === "POST" && req.url.endsWith("/rating/v2403/Rate"),
    {
      status: 400,
      headers: {},
      body: JSON.stringify({
        response: {
          errors: [{ code: "123", message: "Invalid request" }]
        }
      })
    }
  );

  await expect(service.getRates(rateRequest, "UPS")).rejects.toMatchObject({
    type: "UPSTREAM",
    code: "123",
    status: 400
  });
});

test("maps UPS 5xx errors into retryable upstream error", async () => {
  const stub = new StubHttpClient();
  const clock = new TestClock(0);
  const service = buildService(stub, clock);

  stub.enqueue(
    (req) => req.method === "POST" && req.url === config.oauthUrl,
    {
      status: 200,
      headers: {},
      body: JSON.stringify(tokenResponse)
    }
  );

  stub.enqueue(
    (req) => req.method === "POST" && req.url.endsWith("/rating/v2403/Rate"),
    {
      status: 500,
      headers: {},
      body: "Internal Error"
    }
  );

  await expect(service.getRates(rateRequest, "UPS")).rejects.toMatchObject({
    type: "UPSTREAM",
    status: 500,
    retryable: true
  });
});

test("handles malformed JSON responses", async () => {
  const stub = new StubHttpClient();
  const clock = new TestClock(0);
  const service = buildService(stub, clock);

  stub.enqueue(
    (req) => req.method === "POST" && req.url === config.oauthUrl,
    {
      status: 200,
      headers: {},
      body: JSON.stringify(tokenResponse)
    }
  );

  stub.enqueue(
    (req) => req.method === "POST" && req.url.endsWith("/rating/v2403/Rate"),
    {
      status: 200,
      headers: {},
      body: "not-json"
    }
  );

  await expect(service.getRates(rateRequest, "UPS")).rejects.toMatchObject({
    type: "PARSE"
  });
});

test("handles timeouts", async () => {
  const stub = new StubHttpClient();
  const clock = new TestClock(0);
  const service = buildService(stub, clock);

  stub.enqueue(
    (req) => req.method === "POST" && req.url === config.oauthUrl,
    {
      status: 200,
      headers: {},
      body: JSON.stringify(tokenResponse)
    }
  );

  stub.enqueue(
    (req) => req.method === "POST" && req.url.endsWith("/rating/v2403/Rate"),
    {
      error: new HttpTimeoutError()
    }
  );

  await expect(service.getRates(rateRequest, "UPS")).rejects.toMatchObject({
    type: "TIMEOUT",
    retryable: true
  });
});

test("validates input before calling carriers", async () => {
  const stub = new StubHttpClient();
  const clock = new TestClock(0);
  const service = buildService(stub, clock);

  await expect(
    service.getRates({
      destination: rateRequest.destination,
      packages: rateRequest.packages
    })
  ).rejects.toMatchObject({
    type: "VALIDATION"
  });

  expect(stub.requests).toHaveLength(0);
});
