const NUMBER = new Intl.NumberFormat("pt-BR");

export function Quantity({ value }: { value: number }) {
  return <span className="tabular">{NUMBER.format(value)}</span>;
}
