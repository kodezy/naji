import { motion } from "motion/react";
import type { ReactNode } from "react";

import { cn } from "@/shared/cn";
import { ARRIVAL_EASE } from "@/shared/motion/ease";

const ARRIVED = { opacity: 1, y: 0 };

type RevealProps = { children: ReactNode; delay?: number; onScroll?: boolean; className?: string };

export function Reveal({ children, delay = 0, onScroll = false, className }: RevealProps) {
  return (
    <motion.div
      className={cn(className)}
      initial={{ opacity: 0, y: 8 }}
      {...(onScroll ? { whileInView: ARRIVED, viewport: { once: true } } : { animate: ARRIVED })}
      transition={{ duration: 0.28, delay, ease: ARRIVAL_EASE }}
    >
      {children}
    </motion.div>
  );
}
