import { motion, useReducedMotion } from "motion/react";
import { type ReactNode, useState } from "react";

import { ARRIVAL_EASE } from "@/shared/motion/ease";

const WORD_STEP_SECONDS = 0.04;
const FOCUS_SECONDS = 0.7;

type HeroTextProps = { title: string; onArrive: () => void };

export function HeroText({ title, onArrive }: HeroTextProps) {
  const [arrived, setArrived] = useState(false);
  const words = title.split(" ");

  const arrive = () => {
    setArrived(true);
    onArrive();
  };

  return (
    <h1 className="pointer-events-auto max-w-xl text-center text-3xl font-semibold tracking-tight text-balance md:text-4xl xl:max-w-none">
      {arrived
        ? title
        : words.map((word, index) => (
            <FocusIn
              key={words.slice(0, index + 1).join(" ")}
              delay={index * WORD_STEP_SECONDS}
              onArrive={index === words.length - 1 ? arrive : undefined}
            >
              {word}
            </FocusIn>
          ))}
    </h1>
  );
}

type FocusInProps = { children: ReactNode; delay: number; onArrive?: () => void };

function FocusIn({ children, delay, onArrive }: FocusInProps) {
  const still = useReducedMotion();

  return (
    <>
      <motion.span
        className="inline-block"
        initial={still ? { opacity: 0 } : { opacity: 0, y: 12, filter: "blur(6px)" }}
        animate={still ? { opacity: 1 } : { opacity: 1, y: 0, filter: "blur(0px)" }}
        transition={{
          duration: FOCUS_SECONDS,
          delay,
          ease: ARRIVAL_EASE,
          opacity: { duration: FOCUS_SECONDS, delay, ease: "easeOut" },
        }}
        onAnimationComplete={onArrive}
      >
        {children}
      </motion.span>{" "}
    </>
  );
}
