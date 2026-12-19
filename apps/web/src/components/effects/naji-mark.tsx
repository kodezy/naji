import { motion, type Variants } from "motion/react";

import { ARRIVAL_EASE } from "@/shared/motion/ease";

const outline: Variants = {
  hidden: { fillOpacity: 0, pathLength: 0, strokeOpacity: 1 },
  shown: {
    fillOpacity: 1,
    pathLength: 1,
    strokeOpacity: 0,
    transition: {
      fillOpacity: { delay: 0.3, duration: 0.25, ease: ARRIVAL_EASE },
      pathLength: { duration: 0.5, ease: ARRIVAL_EASE },
      strokeOpacity: { delay: 0.4, duration: 0.15 },
    },
  },
};

const speck: Variants = {
  hidden: { opacity: 0 },
  shown: { opacity: 1, transition: { delay: 0.35, duration: 0.2 } },
};

export function NajiMark({ animated }: { animated: boolean }) {
  return (
    <motion.svg
      animate="shown"
      aria-hidden="true"
      className="size-48"
      fill="currentColor"
      initial={animated ? "hidden" : false}
      stroke="currentColor"
      strokeLinejoin="round"
      strokeWidth={1.5}
      viewBox="0 0 256 256"
      xmlns="http://www.w3.org/2000/svg"
    >
      <motion.path
        d="M69 1 84 19 104 33 129 42 153 46 182 70 181 58 183 59 205 78 222 97 248 106 250 117 248 127 188 145 168 134 157 132 199 255 134 240 59 166 57 172 58 233 6 250 20 224 20 121 8 100 44 107 60 115 139 191 141 190 109 124 105 121 88 118 97 108 119 93 101 87 82 86 96 78 107 75 141 75 127 65 92 52 85 45 75 26Z"
        variants={outline}
      />
      <motion.circle cx="148" cy="98" r="2.2" stroke="none" variants={speck} />
      <motion.circle cx="162" cy="90" r="1.6" stroke="none" variants={speck} />
      <motion.circle cx="171" cy="102" r="1.3" stroke="none" variants={speck} />
      <motion.circle cx="132" cy="86" r="1.4" stroke="none" variants={speck} />
      <motion.circle cx="156" cy="112" r="1.8" stroke="none" variants={speck} />
      <motion.path
        d="M237 141 233 133 228 130 208 127 193 128 213 148 224 147 221 160 207 166 203 166 202 157 188 145Z"
        variants={outline}
      />
    </motion.svg>
  );
}
