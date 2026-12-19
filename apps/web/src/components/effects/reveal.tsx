import { motion } from "motion/react";
import type { ReactNode } from "react";

import { cn } from "@/shared/cn";
import { ARRIVAL_EASE } from "@/shared/motion/ease";

type RevealProps = { children: ReactNode; delay?: number; className?: string };

export function Reveal({ children, delay = 0, className }: RevealProps) {
  return (
    <motion.div
      className={cn(className)}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay, ease: ARRIVAL_EASE }}
    >
      {children}
    </motion.div>
  );
}
