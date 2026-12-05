import { formatMoney } from "@/shared/format/money";

export function Money({ value }: { value: string }) {
  return <span className="tabular">{formatMoney(value)}</span>;
}
