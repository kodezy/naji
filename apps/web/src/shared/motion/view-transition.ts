import { flushSync } from "react-dom";

type SwitchKind = "locale" | "theme";

export function withViewTransition(kind: SwitchKind, update: () => void): void {
  if (!canAnimate()) {
    update();

    return;
  }

  const root = document.documentElement;

  root.dataset.switch = kind;

  const transition = document.startViewTransition(() => {
    flushSync(update);
  });

  void transition.finished.finally(() => {
    delete root.dataset.switch;
  });
}

function canAnimate(): boolean {
  return (
    typeof document.startViewTransition === "function" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}
