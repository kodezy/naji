import { useEffect } from "react";

export function useRefetchOnFocus(enabled: boolean, refetch: () => unknown) {
  useEffect(() => {
    if (!enabled) {
      return;
    }

    const onFocus = () => void refetch();

    window.addEventListener("focus", onFocus);

    return () => window.removeEventListener("focus", onFocus);
  }, [enabled, refetch]);
}
