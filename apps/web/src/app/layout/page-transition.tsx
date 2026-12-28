import { useMatches } from "@tanstack/react-router";
import { motion } from "motion/react";
import type { ReactNode } from "react";

import { ARRIVAL_EASE } from "@/shared/motion/ease";

export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = useMatches({ select: (matches) => matches.at(-1)?.pathname });

  return (
    <motion.div
      key={pathname}
      className="flex min-h-0 flex-1 flex-col"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: ARRIVAL_EASE }}
    >
      {children}
    </motion.div>
  );
}
