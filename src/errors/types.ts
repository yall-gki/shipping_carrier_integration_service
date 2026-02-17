import type { CarrierName } from "../domain/types";

export type ErrorType =
  | "VALIDATION"
  | "AUTH"
  | "RATE_LIMIT"
  | "UPSTREAM"
  | "NETWORK"
  | "TIMEOUT"
  | "PARSE"
  | "INTERNAL";

export interface CarrierErrorProps {
  type: ErrorType;
  message: string;
  carrier?: CarrierName;
  code?: string;
  status?: number;
  retryable?: boolean;
  details?: unknown;
}

export class CarrierError extends Error {
  readonly type: ErrorType;
  readonly carrier?: CarrierName;
  readonly code?: string;
  readonly status?: number;
  readonly retryable: boolean;
  readonly details?: unknown;

  constructor(props: CarrierErrorProps) {
    super(props.message);
    this.name = "CarrierError";
    this.type = props.type;
    this.carrier = props.carrier;
    this.code = props.code;
    this.status = props.status;
    this.retryable = props.retryable ?? false;
    this.details = props.details;
  }
}

export function isCarrierError(error: unknown): error is CarrierError {
  return error instanceof CarrierError;
}

export function toErrorResponse(error: unknown): { status: number; body: { error: CarrierErrorProps } } {
  if (isCarrierError(error)) {
    return {
      status: error.status ?? mapStatus(error.type),
      body: {
        error: {
          type: error.type,
          message: error.message,
          carrier: error.carrier,
          code: error.code,
          status: error.status,
          retryable: error.retryable,
          details: error.details
        }
      }
    };
  }

  return {
    status: 500,
    body: {
      error: {
        type: "INTERNAL",
        message: "Unexpected error",
        retryable: false
      }
    }
  };
}

function mapStatus(type: ErrorType): number {
  switch (type) {
    case "VALIDATION":
      return 400;
    case "AUTH":
      return 401;
    case "RATE_LIMIT":
      return 429;
    case "TIMEOUT":
      return 504;
    case "NETWORK":
    case "PARSE":
    case "UPSTREAM":
      return 502;
    default:
      return 500;
  }
}
