import { useLocale } from "./store";

export function useFormat() {
  const locale = useLocale();

  return { locale };
}
