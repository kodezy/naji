import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { type LogoFlight, measureLogoFlight } from "@/components/effects/logo-splash-flight";
import {
  finishLogoSplashPlay,
  markLogoSplashSeen,
  shouldPlayLogoSplash,
} from "@/components/effects/logo-splash-session";
import { NajiMark } from "@/components/effects/naji-mark";
import { cn } from "@/shared/cn";
import { ARRIVAL_EASE } from "@/shared/motion/ease";

const FULL_MS = 1000;
const REDUCED_MS = 400;
const FLY_AT_MS = 500;
const FLY_S = 0.45;

type Stage = LogoFlight | "fade" | null;

export function LogoSplash() {
  const [reduced] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [visible, setVisible] = useState(shouldPlayLogoSplash);
  const [stage, setStage] = useState<Stage>(reduced ? "fade" : null);
  const markRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!visible) {
      return;
    }

    markLogoSplashSeen();

    const fly = reduced
      ? undefined
      : window.setTimeout(() => setStage(measureLogoFlight(markRef.current) ?? "fade"), FLY_AT_MS);

    const end = window.setTimeout(
      () => {
        finishLogoSplashPlay();
        setVisible(false);
      },
      reduced ? REDUCED_MS : FULL_MS,
    );

    return () => {
      window.clearTimeout(fly);
      window.clearTimeout(end);
    };
  }, [reduced, visible]);

  if (!visible) {
    return null;
  }

  const fadeSeconds = reduced ? REDUCED_MS / 1000 : 0.3;
  const flight = typeof stage === "object" ? stage : null;

  return createPortal(
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[200] flex items-center justify-center"
      data-testid="logo-splash"
    >
      <motion.div
        animate={{ opacity: 0 }}
        className="absolute inset-0 bg-background"
        initial={{ opacity: 1 }}
        transition={{ delay: reduced ? 0 : FLY_AT_MS / 1000, duration: fadeSeconds, ease: "easeOut" }}
      />
      <motion.div
        animate={markTarget(stage)}
        className={cn("relative transition-colors duration-500", flight ? "text-primary" : "text-foreground")}
        data-testid="logo-splash-mark"
        initial={{ opacity: 1, scale: 1, x: 0, y: 0 }}
        ref={markRef}
        transition={
          flight
            ? {
                opacity: { delay: FLY_S - 0.1, duration: 0.1 },
                scale: { duration: FLY_S, ease: ARRIVAL_EASE },
                x: { duration: FLY_S, ease: ARRIVAL_EASE },
                y: { duration: FLY_S, ease: ARRIVAL_EASE },
              }
            : { duration: fadeSeconds, ease: "easeOut" }
        }
      >
        <NajiMark animated={!reduced} />
      </motion.div>
    </div>,
    document.body,
  );
}

function markTarget(stage: Stage) {
  if (stage === "fade") {
    return { opacity: 0 };
  }

  if (stage) {
    return { ...stage, opacity: 0 };
  }

  return { opacity: 1, scale: 1, x: 0, y: 0 };
}
