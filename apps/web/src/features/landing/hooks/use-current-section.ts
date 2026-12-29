import { useEffect, useState } from "react";

import { LANDING_SECTIONS, type LandingSection } from "@/features/landing/constants/sections";

const READING_LINE = "-25% 0px -75% 0px";

export function useCurrentSection(): LandingSection | undefined {
  const [current, setCurrent] = useState<LandingSection>();

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          const section = LANDING_SECTIONS.find((name) => name === target.id);

          setCurrent((previous) => (isIntersecting ? section : previous === section ? undefined : previous));
        }
      },
      { rootMargin: READING_LINE },
    );

    for (const section of LANDING_SECTIONS) {
      const element = document.getElementById(section);

      if (element) {
        observer.observe(element);
      }
    }

    return () => observer.disconnect();
  }, []);

  return current;
}
