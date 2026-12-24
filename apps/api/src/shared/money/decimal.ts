import { Prisma } from "@naji/database";
import { INVENTORY_COST_SCALE } from "@naji/schemas";

const PRECISION = 40;

export const Decimal = Prisma.Decimal.clone({ precision: PRECISION });

export type Decimal = InstanceType<typeof Decimal>;

export type Amount = { toString(): string } | null;

export function roundCost(value: Decimal): Decimal {
  return value.toDecimalPlaces(INVENTORY_COST_SCALE, Decimal.ROUND_HALF_EVEN);
}

export function sumAmounts(values: Amount[]): Decimal {
  return values.reduce<Decimal>((total, value) => (value ? total.plus(value.toString()) : total), new Decimal(0));
}
