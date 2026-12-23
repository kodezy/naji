import { useMoneyFormat } from "../locale/locale";

export function Money({ value }: { value: number }) {
  const format = useMoneyFormat();

  return <span style={{ whiteSpace: "nowrap" }}>{format(value)}</span>;
}

export function Profit({ value }: { value: number }) {
  return (
    <span style={{ whiteSpace: "nowrap", color: "var(--profit)" }}>
      +<Money value={value} />
    </span>
  );
}
