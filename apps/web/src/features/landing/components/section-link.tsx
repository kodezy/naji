import { Link } from "@tanstack/react-router";
import { useReducedMotion } from "motion/react";
import { useTranslation } from "react-i18next";

import type { LandingSection } from "@/features/landing/constants/sections";

type SectionLinkProps = { section: LandingSection; current?: boolean };

export function SectionLink({ section, current = false }: SectionLinkProps) {
  const { t } = useTranslation("landing");
  const still = useReducedMotion();

  return (
    <Link
      to="/"
      hash={section}
      hashScrollIntoView={{ behavior: still ? "auto" : "smooth" }}
      resetScroll={false}
      data-current={current}
      className="flex min-h-10 items-center rounded-md text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-[current=true]:text-foreground md:min-h-8"
    >
      {t(`sections.${section}`)}
    </Link>
  );
}
