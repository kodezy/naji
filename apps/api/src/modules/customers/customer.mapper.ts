import type { Customer } from "@naji/schemas";

type CustomerRow = { id: string; name: string; phone: string | null };

export function toCustomer({ id, name, phone }: CustomerRow): Customer {
  return { id, name, phone };
}
