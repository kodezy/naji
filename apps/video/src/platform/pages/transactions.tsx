import { ArrowDownLeft, ArrowUpRight, ChevronsUpDown, HandCoins, Search } from "lucide-react";
import { useCurrentFrame } from "remotion";

import { Money, Profit } from "../../components/money";
import { useCopy } from "../../locale/locale";
import { arrival } from "../../motion/progress";
import { REQUEST, TRANSACTIONS_AT } from "../../tour/assistant-beats";
import { Control } from "../control";
import { ROW_HEIGHT, Row, Table, TableHead } from "../table";

type Transaction = {
  type: "buy" | "sell" | "service";
  name: string;
  customer: string;
  quantity?: number;
  total: number;
  profit?: number;
};

const REGISTERED_AT = REQUEST.done - TRANSACTIONS_AT;
const REGISTERED: Transaction[] = [
  { type: "service", name: "Fire Cape", customer: "Renan", total: 90, profit: 90 },
  { type: "sell", name: "AWP | Asiimov", customer: "Caio", quantity: 2, total: 190, profit: 24.5 },
];

const RECORDED: Transaction[] = [
  { type: "sell", name: "Dragon Claws", customer: "Bruna", quantity: 1, total: 74.9, profit: 16.73 },
  { type: "buy", name: "AWP | Asiimov", customer: "Otávio", quantity: 3, total: 248.25 },
  { type: "sell", name: "Abyssal Whip", customer: "Lara", quantity: 4, total: 68, profit: 15.48 },
  { type: "buy", name: "Gold (M)", customer: "Júlia", quantity: 60, total: 64.8 },
  { type: "sell", name: "Elder's Bow", customer: "Renan", quantity: 1, total: 120, profit: 32 },
  { type: "buy", name: "Dragon Claws", customer: "Lara", quantity: 5, total: 290.85 },
  { type: "sell", name: "Gold (M)", customer: "Bruna", quantity: 40, total: 58, profit: 14.8 },
  { type: "buy", name: "Abyssal Whip", customer: "Júlia", quantity: 6, total: 78.78 },
  { type: "sell", name: "AK-47 | Vulcan", customer: "Caio", quantity: 1, total: 96, profit: 21.4 },
  { type: "buy", name: "Elder's Bow", customer: "Otávio", quantity: 2, total: 176 },
];

const COLUMNS = "132px 1fr 100px 46px 116px 110px";

export function Transactions() {
  const { filters, labels } = useCopy();
  const entered = arrival(useCurrentFrame(), REGISTERED_AT, 44);

  return (
    <>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 14 }}>
        <Control label={filters.transaction} icon={Search} />
        <Control label={filters.allGames} icon={ChevronsUpDown} />
      </div>
      <Table rows={10}>
        <TableHead
          columns={COLUMNS}
          labels={[labels.type, labels.name, labels.customer]}
          numericLabels={[labels.shortQuantity, labels.total, labels.profit]}
        />
        <div style={{ height: entered * ROW_HEIGHT * REGISTERED.length, overflow: "hidden", opacity: entered }}>
          {REGISTERED.map((transaction) => (
            <TransactionRow key={transaction.name} transaction={transaction} highlight={1} />
          ))}
        </div>
        {RECORDED.map((transaction) => (
          <TransactionRow key={`${transaction.type}-${transaction.name}`} transaction={transaction} />
        ))}
      </Table>
    </>
  );
}

function TransactionRow({ transaction, highlight }: { transaction: Transaction; highlight?: number }) {
  const { type, name, customer, quantity, total, profit } = transaction;

  return (
    <Row columns={COLUMNS} highlight={highlight}>
      <TypeBadge type={type} />
      <span style={{ fontWeight: 500 }}>{name}</span>
      <span>{customer}</span>
      <span style={{ textAlign: "right", color: quantity ? undefined : "var(--muted-foreground)" }}>
        {quantity ?? "—"}
      </span>
      <span style={{ textAlign: "right" }}>
        <Money value={total} />
      </span>
      <span style={{ textAlign: "right", color: "var(--muted-foreground)" }}>
        {profit ? <Profit value={profit} /> : "—"}
      </span>
    </Row>
  );
}

const TYPES = {
  buy: { icon: ArrowDownLeft, color: "var(--profit)" },
  sell: { icon: ArrowUpRight, color: "var(--loss)" },
  service: { icon: HandCoins, color: "var(--muted-foreground)" },
} as const;

function TypeBadge({ type }: { type: Transaction["type"] }) {
  const { labels } = useCopy();
  const { icon: Icon, color } = TYPES[type];

  return (
    <span
      style={{
        display: "flex",
        alignItems: "center",
        gap: 6,
        justifySelf: "start",
        height: 36,
        padding: "0 10px",
        border: `2px solid color-mix(in srgb, ${color} 20%, transparent)`,
        borderRadius: 8,
        fontSize: 20,
        fontWeight: 500,
        color,
        backgroundColor: `color-mix(in srgb, ${color} 15%, transparent)`,
      }}
    >
      <Icon size={20} />
      {labels[type]}
    </span>
  );
}
