import { useFormat } from "@/shared/i18n/use-format";

export function Quantity({ value }: { value: number }) {
  const { quantity } = useFormat();

  return <span className="tabular">{quantity(value)}</span>;
}
