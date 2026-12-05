import { useEffect } from "react";

const CARD_SELECTOR = "[data-slot=card]";

export function CardGlow() {
  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!fine || reduced) {
      return;
    }

    let frame = 0;
    let x = 0;
    let y = 0;

    function paint() {
      frame = 0;

      for (const card of document.querySelectorAll<HTMLElement>(CARD_SELECTOR)) {
        const box = card.getBoundingClientRect();

        card.style.setProperty("--glow-x", `${x - box.left}px`);
        card.style.setProperty("--glow-y", `${y - box.top}px`);
      }
    }

    function move(event: PointerEvent) {
      if (event.pointerType !== "mouse") {
        return;
      }

      x = event.clientX;
      y = event.clientY;

      if (frame === 0) {
        frame = requestAnimationFrame(paint);
      }
    }

    window.addEventListener("pointermove", move, { passive: true });

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
    };
  }, []);

  return null;
}
