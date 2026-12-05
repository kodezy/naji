import { Prisma } from "@naji/database";

const PRECISION = 40;
const SCALE = 10;

export const Decimal = Prisma.Decimal.clone({ precision: PRECISION });

export type Decimal = InstanceType<typeof Decimal>;

export function round10(value: Decimal): Decimal {
  return value.toDecimalPlaces(SCALE, Decimal.ROUND_HALF_EVEN);
}
