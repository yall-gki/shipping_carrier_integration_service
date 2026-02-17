export type CarrierName = "UPS" | "FEDEX" | "USPS" | "DHL";

export type WeightUnit = "LB" | "KG";
export type DimensionUnit = "IN" | "CM";

export interface Address {
  name?: string;
  company?: string;
  line1: string;
  line2?: string;
  city: string;
  stateProvince?: string;
  postalCode: string;
  countryCode: string;
}

export interface Weight {
  value: number;
  unit: WeightUnit;
}

export interface Dimensions {
  length: number;
  width: number;
  height: number;
  unit: DimensionUnit;
}

export interface Package {
  weight: Weight;
  dimensions: Dimensions;
}

export type ServiceLevel =
  | "GROUND"
  | "2_DAY"
  | "3_DAY"
  | "NEXT_DAY"
  | "NEXT_DAY_EARLY_AM"
  | "NEXT_DAY_SAVER";

export interface RateRequest {
  origin: Address;
  destination: Address;
  packages: Package[];
  serviceLevel?: ServiceLevel;
  shipper?: Address;
}

export interface Money {
  amount: string;
  currency: string;
}

export interface RateQuote {
  carrier: CarrierName;
  serviceCode: string;
  serviceLevel?: ServiceLevel;
  serviceName: string;
  totalCharge: Money;
  deliveryDays?: number;
  guaranteed?: boolean;
}
