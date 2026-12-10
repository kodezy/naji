import { useFormat } from "@/shared/i18n/use-format";

export function Money({ value }: { value: string }) {
  const { money } = useFormat();

  return <span className="tabular">{money(value)}</span>;
}
