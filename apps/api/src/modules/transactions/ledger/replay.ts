import { type Decimal, round10 } from "../../../shared/money/decimal.js";

export type Balance = { quantity: bigint; cost: Decimal };

export type LedgerEntry = { id: string; type: "BUY" | "SELL"; quantity: bigint; total: Decimal };

export type ReplayedEntry = LedgerEntry & {
  costOfSale: Decimal | null;
  profit: Decimal | null;
  balanceQuantity: bigint;
  balanceCost: Decimal;
};

export class InsufficientBalanceError extends Error {
  constructor(
    readonly transactionId: string,
    readonly available: bigint,
    readonly requested: bigint,
  ) {
    super(`Insufficient balance for transaction ${transactionId}`);
    this.name = "InsufficientBalanceError";
  }
}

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
  return {
    balance: { quantity: balance.quantity + entry.quantity, cost: balance.cost.plus(entry.total) },
    sale: { costOfSale: null, profit: null },
  };
}

function applySell(balance: Balance, entry: LedgerEntry): { balance: Balance; sale: Sale } {
  if (entry.quantity > balance.quantity) {
    throw new InsufficientBalanceError(entry.id, balance.quantity, entry.quantity);
  }

  const costOfSale =
    entry.quantity === balance.quantity
      ? balance.cost
      : round10(balance.cost.times(entry.quantity.toString()).dividedBy(balance.quantity.toString()));

  return {
    balance: { quantity: balance.quantity - entry.quantity, cost: balance.cost.minus(costOfSale) },
    sale: { costOfSale, profit: entry.total.minus(costOfSale) },
  };
}
