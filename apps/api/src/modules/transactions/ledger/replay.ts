import { Decimal, round10 } from "../../../shared/money/decimal.js";

export type Balance = { quantity: bigint; cost: Decimal };

export type LedgerEntry = { id: string; type: "BUY" | "SELL"; quantity: bigint; total: Decimal };

export type ReplayedEntry = LedgerEntry & {
  costOfSale: Decimal | null;
  profit: Decimal | null;
  balanceQuantity: bigint;
  balanceCost: Decimal;
};

const NO_COST = new Decimal(0);

export function replay(start: Balance, entries: LedgerEntry[]): { entries: ReplayedEntry[]; final: Balance } {
  const replayed: ReplayedEntry[] = [];
  let balance = start;

  for (const entry of entries) {
    const next = entry.type === "BUY" ? applyBuy(balance, entry) : applySell(balance, entry);

    replayed.push({ ...entry, ...next.sale, balanceQuantity: next.balance.quantity, balanceCost: next.balance.cost });
    balance = next.balance;
  }

  return { entries: replayed, final: balance };
}

type Sale = { costOfSale: Decimal | null; profit: Decimal | null };

function applyBuy(balance: Balance, entry: LedgerEntry): { balance: Balance; sale: Sale } {
  const quantity = balance.quantity + entry.quantity;
  const sale = { costOfSale: null, profit: null };

  if (balance.quantity > 0n) {
    return { balance: { quantity, cost: balance.cost.plus(entry.total) }, sale };
  }

  const cost =
    quantity > 0n ? round10(entry.total.times(quantity.toString()).dividedBy(entry.quantity.toString())) : NO_COST;

  return { balance: { quantity, cost }, sale };
}

function applySell(balance: Balance, entry: LedgerEntry): { balance: Balance; sale: Sale } {
  const quantity = balance.quantity - entry.quantity;

  if (balance.quantity <= 0n) {
    return { balance: { quantity, cost: NO_COST }, sale: { costOfSale: NO_COST, profit: entry.total } };
  }

  if (entry.quantity > balance.quantity) {
    return {
      balance: { quantity, cost: NO_COST },
      sale: { costOfSale: balance.cost, profit: entry.total.minus(balance.cost) },
    };
  }

  const costOfSale =
    entry.quantity === balance.quantity
      ? balance.cost
      : round10(balance.cost.times(entry.quantity.toString()).dividedBy(balance.quantity.toString()));

  return {
    balance: { quantity, cost: balance.cost.minus(costOfSale) },
    sale: { costOfSale, profit: entry.total.minus(costOfSale) },
  };
}
