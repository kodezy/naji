import { useEffect, useState } from "react";

export function useCooldown(seconds: number) {
  const [remaining, setRemaining] = useState(seconds);
  const counting = remaining > 0;

  useEffect(() => {
    if (!counting) {
      return;
    }

    const timer = setInterval(() => setRemaining((current) => current - 1), 1000);

    return () => clearInterval(timer);
  }, [counting]);

  return { remaining, restart: () => setRemaining(seconds) };
}
