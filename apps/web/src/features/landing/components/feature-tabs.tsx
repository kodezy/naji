import { animate, frame, motion, type PanInfo, useMotionValue, useReducedMotion } from "motion/react";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Screenshot } from "@/features/landing/components/screenshot";

const FEATURES = ["inventory", "services", "customers"] as const;

type Feature = (typeof FEATURES)[number];

const SWIPE_DISTANCE_PX = 60;
const SWIPE_VELOCITY_PX_PER_SECOND = 400;

const EDGE_RESISTANCE = 0.15;

const SETTLE = { type: "spring", stiffness: 500, damping: 45 } as const;

export function FeatureTabs() {
  const { t } = useTranslation("landing");
  const [active, setActive] = useState<Feature>(FEATURES[0]);
  const activeIndex = FEATURES.indexOf(active);
  const previous = FEATURES[activeIndex - 1];
  const next = FEATURES[activeIndex + 1];
  const x = useMotionValue(0);
  const still = useReducedMotion();
  const track = useRef<HTMLDivElement>(null);

  function show(feature: Feature) {
    const [first, second] = track.current?.children ?? [];
    const stride = (second as HTMLElement).offsetLeft - (first as HTMLElement).offsetLeft;
    const steps = FEATURES.indexOf(feature) - activeIndex;

    flushSync(() => setActive(feature));
    x.jump(x.get() + steps * stride);
    settle();
  }

  function settle() {
    animate(x, 0, still ? { duration: 0 } : SETTLE);
  }

  function changeFeature({ offset, velocity }: PanInfo) {
    const outwardVelocity = velocity.x * Math.sign(offset.x);
    const isSwipe = Math.abs(offset.x) > SWIPE_DISTANCE_PX || outwardVelocity > SWIPE_VELOCITY_PX_PER_SECOND;
    const target = offset.x < 0 ? next : previous;

    frame.update(() => (isSwipe && target ? show(target) : settle()));
  }

  return (
    <Tabs value={active} onValueChange={(value) => show(value as Feature)} className="gap-6">
      <TabsList aria-label={t("features.title")}>
        {FEATURES.map((feature) => (
          <TabsTrigger key={feature} value={feature}>
            {t(`features.${feature}.name`)}
          </TabsTrigger>
        ))}
      </TabsList>
      <div className="-mx-(--edge) overflow-x-clip px-(--edge) [--edge:1rem] [mask-image:linear-gradient(to_right,transparent,black_var(--edge),black_calc(100%-var(--edge)),transparent)] sm:[--edge:1.5rem]">
        <motion.div
          drag="x"
          dragDirectionLock
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={{ left: next ? 1 : EDGE_RESISTANCE, right: previous ? 1 : EDGE_RESISTANCE }}
          dragMomentum={false}
          onDragEnd={(_event, info) => changeFeature(info)}
          data-testid="feature-panels"
          style={{ x }}
          className="cursor-grab active:cursor-grabbing"
        >
          <div ref={track} className="flex gap-6" style={{ translate: `calc(${activeIndex} * (-100% - 1.5rem))` }}>
            {FEATURES.map((feature) => (
              <TabsContent
                key={feature}
                value={feature}
                forceMount
                inert={feature !== active}
                className="flex w-full flex-none flex-col gap-6 data-[state=active]:animate-none!"
              >
                <p className="text-base text-pretty text-muted-foreground">{t(`features.${feature}.description`)}</p>
                <Screenshot name={feature} alt={t(`features.${feature}.screenshot`)} />
              </TabsContent>
            ))}
          </div>
        </motion.div>
      </div>
    </Tabs>
  );
}
