import type { InventoryStock } from "@naji/schemas";

export function stockPlace({ account, server }: InventoryStock): string {
  return [account, server].filter(Boolean).join(" · ");
}
