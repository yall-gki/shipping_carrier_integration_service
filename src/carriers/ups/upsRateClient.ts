import type { RateQuote, RateRequest, Dimensions, Weight, Address, Package } from "../../domain/types";
import type { HttpClient, HttpResponse } from "../../http/types";
import { HttpNetworkError, HttpTimeoutError } from "../../http/errors";
import { CarrierError } from "../../errors/types";
import type { UpsConfig } from "./upsConfig";
import { UpsAuthClient } from "./upsAuthClient";
import {
  getServiceLevelFromUpsCode,
  getServiceNameFromUpsCode,
  getUpsServiceForLevel
} from "./upsServiceLevels";
import {
  zUpsErrorResponse,
  zUpsRateResponse,
  type UpsRateResponse,
  type UpsRatedShipment
} from "./upsSchemas";

const UPS_WEIGHT_UOM: Record<Weight["unit"], string> = {
  LB: "LBS",
  KG: "KGS"
};

const UPS_DIM_UOM: Record<Dimensions["unit"], string> = {
  IN: "IN",
  CM: "CM"
};

export class UpsRateClient {
  constructor(
    private readonly http: HttpClient,
    private readonly auth: UpsAuthClient,
    private readonly config: UpsConfig
  ) {}

  async getRates(request: RateRequest): Promise<RateQuote[]> {
    const token = await this.auth.getAccessToken();
    const { url, payload } = buildRateRequest(request, this.config);

    try {
      const response = await this.http.request({
        method: "POST",
        url,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload),
        timeoutMs: this.config.requestTimeoutMs
      });

      if (response.status >= 400) {
        throw mapUpsHttpError(response);
      }

      const parsedJson = safeJson(response.body);
      const parsedResponse = zUpsRateResponse.safeParse(parsedJson);
      if (!parsedResponse.success) {
        throw new CarrierError({
          type: "PARSE",
          message: "Unable to parse UPS rating response",
          carrier: "UPS",
          details: parsedResponse.error.flatten()
        });
      }

      const ratedShipments = normalizeRatedShipments(parsedResponse.data);
      return ratedShipments.map((shipment) => {
        const serviceCode = shipment.Service.Code;
        const serviceLevel = getServiceLevelFromUpsCode(serviceCode);
        const deliveryDays = shipment.GuaranteedDelivery?.BusinessDaysInTransit
          ? Number(shipment.GuaranteedDelivery.BusinessDaysInTransit)
          : undefined;

        return {
          carrier: "UPS",
          serviceCode,
          serviceLevel,
          serviceName: shipment.Service.Description ?? getServiceNameFromUpsCode(serviceCode),
          totalCharge: {
            amount: shipment.TotalCharges.MonetaryValue,
            currency: shipment.TotalCharges.CurrencyCode
          },
          deliveryDays,
          guaranteed: Boolean(shipment.GuaranteedDelivery?.DeliveryByTime)
        };
      });
    } catch (error) {
      if (error instanceof CarrierError) {
        throw error;
      }

      if (error instanceof HttpTimeoutError) {
        throw new CarrierError({
          type: "TIMEOUT",
          message: "UPS rate request timed out",
          carrier: "UPS",
          retryable: true
        });
      }

      if (error instanceof HttpNetworkError) {
        throw new CarrierError({
          type: "NETWORK",
          message: "UPS rate request network error",
          carrier: "UPS",
          retryable: true,
          details: error.message
        });
      }

      throw new CarrierError({
        type: "INTERNAL",
        message: "Unexpected UPS rate error",
        carrier: "UPS",
        details: error instanceof Error ? error.message : undefined
      });
    }
  }
}

function buildRateRequest(request: RateRequest, config: UpsConfig): { url: string; payload: unknown } {
  const requestOption = request.serviceLevel ? "Rate" : "Shop";
  const url = joinUrl(
    config.baseUrl,
    `/rating/${config.rateVersion}/${requestOption}`
  );

  const shipperAddress = request.shipper ?? request.origin;

  const payload = {
    RateRequest: {
      Request: {
        RequestOption: requestOption
      },
      PickupType: {
        Code: config.pickupType
      },
      Shipment: {
        Shipper: {
          Name: shipperAddress.name ?? config.shipperName,
          ShipperNumber: config.shipperNumber,
          Address: mapAddress(shipperAddress)
        },
        ShipTo: {
          Address: mapAddress(request.destination)
        },
        ShipFrom: {
          Address: mapAddress(request.origin)
        },
        Service: request.serviceLevel
          ? {
              Code: getUpsServiceForLevel(request.serviceLevel).code
            }
          : undefined,
        Package: request.packages.map(mapPackage)
      }
    }
  };

  return {
    url,
    payload: removeUndefined(payload)
  };
}

function mapAddress(address: Address): Record<string, unknown> {
  const lines = [address.line1, address.line2].filter(Boolean) as string[];
  return {
    AddressLine: lines,
    City: address.city,
    StateProvinceCode: address.stateProvince,
    PostalCode: address.postalCode,
    CountryCode: address.countryCode
  };
}

function mapPackage(pkg: Package): Record<string, unknown> {
  return {
    PackagingType: {
      Code: "02",
      Description: "Customer Supplied Package"
    },
    Dimensions: {
      UnitOfMeasurement: {
        Code: UPS_DIM_UOM[pkg.dimensions.unit]
      },
      Length: String(pkg.dimensions.length),
      Width: String(pkg.dimensions.width),
      Height: String(pkg.dimensions.height)
    },
    PackageWeight: {
      UnitOfMeasurement: {
        Code: UPS_WEIGHT_UOM[pkg.weight.unit]
      },
      Weight: String(pkg.weight.value)
    }
  };
}

function mapUpsHttpError(response: HttpResponse): CarrierError {
  const maybeJson = safeJsonOptional(response.body);
  const upsError = maybeJson ? zUpsErrorResponse.safeParse(maybeJson) : null;
  const errorDetails = upsError?.success ? upsError.data.response.errors[0] : undefined;

  const base = {
    carrier: "UPS" as const,
    status: response.status,
    code: errorDetails?.code,
    message: errorDetails?.message ?? `UPS rating error (status ${response.status})`
  };

  if (response.status === 401 || response.status === 403) {
    return new CarrierError({
      type: "AUTH",
      retryable: false,
      ...base
    });
  }

  if (response.status === 429) {
    return new CarrierError({
      type: "RATE_LIMIT",
      retryable: true,
      ...base
    });
  }

  return new CarrierError({
    type: "UPSTREAM",
    retryable: response.status >= 500,
    ...base
  });
}

function normalizeRatedShipments(parsed: UpsRateResponse): UpsRatedShipment[] {
  const rated = parsed.RateResponse.RatedShipment;
  return Array.isArray(rated) ? rated : [rated];
}

function safeJson(payload: string): unknown {
  try {
    return JSON.parse(payload);
  } catch {
    throw new CarrierError({
      type: "PARSE",
      message: "Invalid JSON in UPS rating response",
      carrier: "UPS"
    });
  }
}

function safeJsonOptional(payload: string): unknown | undefined {
  try {
    return JSON.parse(payload);
  } catch {
    return undefined;
  }
}

function joinUrl(base: string, path: string): string {
  return `${base.replace(/\/$/, "")}/${path.replace(/^\//, "")}`;
}

function removeUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .map((item) => removeUndefined(item))
      .filter((item) => item !== undefined) as T;
  }

  if (value && typeof value === "object") {
    const result: Record<string, unknown> = {};
    Object.entries(value as Record<string, unknown>).forEach(([key, entry]) => {
      if (entry === undefined) {
        return;
      }
      result[key] = removeUndefined(entry);
    });
    return result as T;
  }

  return value;
}
