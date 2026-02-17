import type { CarrierIntegration, CarrierOperation, CarrierOperationType } from "./types";
import type { CarrierName } from "../domain/types";
import { CarrierError } from "../errors/types";

export class CarrierRegistry {
  private carriers = new Map<CarrierName, CarrierIntegration>();

  register(carrier: CarrierIntegration): void {
    this.carriers.set(carrier.name, carrier);
  }

  getCarrier(name: CarrierName): CarrierIntegration {
    const carrier = this.carriers.get(name);
    if (!carrier) {
      throw new CarrierError({
        type: "INTERNAL",
        message: `Carrier not registered: ${name}`,
        carrier: name
      });
    }
    return carrier;
  }

  getOperation<K extends CarrierOperationType>(
    name: CarrierName,
    operation: K
  ): CarrierOperation<K> {
    const carrier = this.getCarrier(name);
    const handler = carrier.operations[operation];
    if (!handler) {
      throw new CarrierError({
        type: "INTERNAL",
        message: `Carrier ${name} does not support operation ${operation}`,
        carrier: name
      });
    }
    return handler as CarrierOperation<K>;
  }
}
