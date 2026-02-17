import type { ServiceLevel } from "../../domain/types";

const UPS_SERVICE_BY_LEVEL: Record<ServiceLevel, { code: string; name: string }> = {
  GROUND: { code: "03", name: "UPS Ground" },
  "2_DAY": { code: "02", name: "UPS 2nd Day Air" },
  "3_DAY": { code: "12", name: "UPS 3 Day Select" },
  NEXT_DAY: { code: "01", name: "UPS Next Day Air" },
  NEXT_DAY_EARLY_AM: { code: "14", name: "UPS Next Day Air Early" },
  NEXT_DAY_SAVER: { code: "13", name: "UPS Next Day Air Saver" }
};

const UPS_LEVEL_BY_CODE: Record<string, ServiceLevel> = Object.fromEntries(
  Object.entries(UPS_SERVICE_BY_LEVEL).map(([level, value]) => [value.code, level as ServiceLevel])
);

const UPS_NAME_BY_CODE: Record<string, string> = Object.fromEntries(
  Object.entries(UPS_SERVICE_BY_LEVEL).map(([_, value]) => [value.code, value.name])
);

export function getUpsServiceForLevel(level: ServiceLevel): { code: string; name: string } {
  return UPS_SERVICE_BY_LEVEL[level];
}

export function getServiceLevelFromUpsCode(code: string): ServiceLevel | undefined {
  return UPS_LEVEL_BY_CODE[code];
}

export function getServiceNameFromUpsCode(code: string): string {
  return UPS_NAME_BY_CODE[code] ?? `UPS Service ${code}`;
}
