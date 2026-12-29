import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { TourVideo } from "@/features/landing/components/tour-video";
import { useIsMobile } from "@/hooks/use-mobile";
import { useLocale } from "@/shared/i18n/store";
import { ARRIVAL_EASE } from "@/shared/motion/ease";
import { useResolvedTheme } from "@/shared/theme/store";

const ARRIVED = { opacity: 1, y: 0, scale: 1, rotateX: 0 };

export function HeroTour() {
  const { t } = useTranslation("landing");
  const still = useReducedMotion();
  const isMobile = useIsMobile();
  const variant = `${useLocale()}-${useResolvedTheme()}`;
  const [settled, setSettled] = useState(false);
  const desktop = `/landing/tour-${variant}`;
  const mobile = `/landing/tour-mobile-${variant}`;
  const video = `${isMobile ? mobile : desktop}.mp4`;
  const waiting = still ? { opacity: 0 } : { opacity: 0, y: 40, scale: 0.97, rotateX: 8 };

  return (
    <motion.div
      data-testid="hero-tour"
      className="relative mx-auto w-full max-md:max-w-90"
      initial={waiting}
      animate={settled ? ARRIVED : waiting}
      transition={{ duration: 0.9, delay: 0.25, ease: ARRIVAL_EASE }}
      transformTemplate={(_, transform) => (transform === "none" ? "none" : `perspective(1400px) ${transform}`)}
    >
      <picture>
        <source media="(max-width: 767px)" srcSet={`${mobile}.webp`} width={780} height={1440} />
        <img
          src={`${desktop}.webp`}
          alt={t("hero.screenshot")}
          width={1600}
          height={1000}
          onLoad={() => setSettled(true)}
          onError={() => setSettled(true)}
          className="h-auto w-full"
        />
      </picture>
      {settled && !still && <TourVideo key={video} source={video} />}
    </motion.div>
  );
}
