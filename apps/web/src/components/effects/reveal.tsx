import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

import { cn } from "@/shared/cn";
import { ARRIVAL_EASE } from "@/shared/motion/ease";

const ARRIVED = { opacity: 1, y: 0 };

const ON_MOUNT = { distance: 8, duration: 0.28, trigger: { animate: ARRIVED } };

const ON_SCROLL = {
  distance: 24,
  duration: 0.6,
  trigger: { whileInView: ARRIVED, viewport: { once: true, margin: "0px 0px -80px 0px" } },
};

type RevealProps = { children: ReactNode; delay?: number; onScroll?: boolean; className?: string };

export function Reveal({ children, delay = 0, onScroll = false, className }: RevealProps) {
  const still = useReducedMotion();
  const { distance, duration, trigger } = onScroll ? ON_SCROLL : ON_MOUNT;

  return (
    <motion.div
      className={cn(className)}
      initial={{ opacity: 0, y: still ? 0 : distance }}
      {...trigger}
      transition={{ duration, delay, ease: ARRIVAL_EASE }}
    >
      {children}
    </motion.div>
  );
}
