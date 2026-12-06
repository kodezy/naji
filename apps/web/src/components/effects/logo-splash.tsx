import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import {
  finishLogoSplashPlay,
  markLogoSplashSeen,
  shouldPlayLogoSplash,
} from "@/components/effects/logo-splash-session";
import { NajiMark } from "@/components/effects/naji-mark";

const FULL_MS = 1000;
const REDUCED_MS = 400;

export function LogoSplash() {
  const [reduced] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [visible, setVisible] = useState(shouldPlayLogoSplash);

  useEffect(() => {
    if (!visible) {
      return;
    }

    markLogoSplashSeen();

    const root = document.getElementById("root");
    root?.setAttribute("inert", "");

    function blockKeyboard(event: KeyboardEvent) {
      event.preventDefault();
      event.stopPropagation();
    }

    window.addEventListener("keydown", blockKeyboard, true);

    const timeout = window.setTimeout(
      () => {
        finishLogoSplashPlay();
        setVisible(false);
      },
      reduced ? REDUCED_MS : FULL_MS,
    );

    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener("keydown", blockKeyboard, true);
      root?.removeAttribute("inert");

      const focusable = root?.querySelector<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      focusable?.focus();
    };
  }, [reduced, visible]);

  if (!visible) {
    return null;
  }

  return createPortal(
    <motion.div
      animate={{ opacity: 0 }}
      aria-hidden="true"
      className="fixed inset-0 z-[200] flex items-center justify-center bg-background"
      data-testid="logo-splash"
      initial={{ opacity: 1 }}
      transition={reduced ? { duration: 0.4 } : { delay: 0.7, duration: 0.3 }}
    >
      <NajiMark />
    </motion.div>,
    document.body,
  );
}
