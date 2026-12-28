import { useQueryClient } from "@tanstack/react-query";

const LEDGER_KEYS = [
  "transactions",
  "performance",
  "customers",
  "communities",
  "servers",
  "categories",
  "assets",
  "serviceCategories",
  "services",
  "inventory",
] as const;

export function useInvalidateLedger() {
  const queryClient = useQueryClient();

  return () => Promise.all(LEDGER_KEYS.map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
}
