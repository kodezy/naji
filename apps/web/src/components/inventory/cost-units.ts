import { INVENTORY_COST_SCALE } from "@naji/schemas";

export function toCostUnits(cost: string): bigint {
  const [whole, fraction = ""] = cost.split(".");

  return BigInt(whole + fraction.padEnd(INVENTORY_COST_SCALE, "0"));
}

export function fromCostUnits(units: bigint): string {
  const sign = units < 0n ? "-" : "";
  const digits = (units < 0n ? -units : units).toString().padStart(INVENTORY_COST_SCALE + 1, "0");

  return `${sign}${digits.slice(0, -INVENTORY_COST_SCALE)}.${digits.slice(-INVENTORY_COST_SCALE)}`;
}
