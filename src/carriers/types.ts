import type { RateQuote, RateRequest, CarrierName } from "../domain/types";

export type CarrierOperationType = "rate" | "label" | "track" | "addressValidate";

export interface OperationInputMap {
  rate: RateRequest;
  label: unknown;
  track: unknown;
  addressValidate: unknown;
}

export interface OperationOutputMap {
  rate: RateQuote[];
  label: unknown;
  track: unknown;
  addressValidate: unknown;
}

export interface CarrierOperation<K extends CarrierOperationType> {
  type: K;
  execute(input: OperationInputMap[K]): Promise<OperationOutputMap[K]>;
}

export type CarrierOperations = Partial<{
  [K in CarrierOperationType]: CarrierOperation<K>;
}>;

export interface CarrierIntegration {
  name: CarrierName;
  operations: CarrierOperations;
}
