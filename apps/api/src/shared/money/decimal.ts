import { Prisma } from "@naji/database";

const PRECISION = 40;
const SCALE = 10;

export const Decimal = Prisma.Decimal.clone({ precision: PRECISION });

export type Decimal = InstanceType<typeof Decimal>;

export type Amount = { toString(): string } | null;

export function round10(value: Decimal): Decimal {
  return value.toDecimalPlaces(SCALE, Decimal.ROUND_HALF_EVEN);
}

export function sumAmounts(values: Amount[]): Decimal {
  return values.reduce<Decimal>((total, value) => (value ? total.plus(value.toString()) : total), new Decimal(0));
}
