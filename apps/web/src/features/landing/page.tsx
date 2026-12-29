import { CatchBoundary, Link } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { Reveal } from "@/components/effects/reveal";
import { Button } from "@/components/ui/button";
import { Faq } from "@/features/landing/components/faq";
import { FeatureTabs } from "@/features/landing/components/feature-tabs";
import { HeroText } from "@/features/landing/components/hero-text";
import { HeroTour } from "@/features/landing/components/hero-tour";
import { LandingFooter } from "@/features/landing/components/landing-footer";
import { LandingHeader } from "@/features/landing/components/landing-header";
import { LedgerExample } from "@/features/landing/components/ledger-example";
import { McpTutorial } from "@/features/landing/components/mcp-tutorial";
import { SectionHeading } from "@/features/landing/components/section-heading";

const loadLootScene = () => import("@/features/landing/loot/loot-scene");
const LootScene = lazy(loadLootScene);

export function LandingPage() {
  const { t } = useTranslation("landing");
  const content = useRef<HTMLDivElement>(null);
  const [textArrived, setTextArrived] = useState(false);
  const canShowScene = typeof WebGL2RenderingContext !== "undefined";

  useEffect(() => {
    if (canShowScene) {
      loadLootScene().catch(() => undefined);
    }
  }, [canShowScene]);

  return (
    <div id="top" className="min-h-svh overflow-x-clip bg-background">
      <LandingHeader />
      <main className="mx-auto flex max-w-6xl flex-col gap-24 px-4 py-16 md:gap-32 md:px-6 md:py-24">
        <section className="flex flex-col gap-12">
          <div className="relative pt-10 pb-14 md:pt-12 md:pb-24 xl:pt-20 xl:pb-32">
            {canShowScene && textArrived && (
              <div className="absolute -top-16 -bottom-12 left-1/2 w-screen -translate-x-1/2 max-lg:[mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)] md:-top-24">
                <CatchBoundary getResetKey={() => "loot-scene"} errorComponent={() => null}>
                  <Suspense fallback={null}>
                    <LootScene content={content} />
                  </Suspense>
                </CatchBoundary>
              </div>
            )}
            <div ref={content} className="pointer-events-none relative mx-auto w-fit">
              <HeroText title={t("hero.title")} onArrive={() => setTextArrived(true)} />
            </div>
          </div>
          <HeroTour />
        </section>
        <section id="features" className="flex scroll-mt-24 flex-col gap-16 md:gap-24">
          <Reveal onScroll className="flex flex-col gap-6">
            <SectionHeading title={t("features.title")} />
            <FeatureTabs />
          </Reveal>
          <Reveal onScroll className="grid items-center gap-8 lg:grid-cols-[2fr_3fr] lg:gap-16">
            <SectionHeading title={t("ledger.title")} description={t("ledger.description")} />
            <LedgerExample />
          </Reveal>
        </section>
        <section id="mcp" className="flex scroll-mt-24 flex-col gap-10">
          <Reveal onScroll>
            <SectionHeading title={t("mcp.title")} description={t("mcp.description")} />
          </Reveal>
          <McpTutorial />
        </section>
        <section id="faq" className="scroll-mt-24">
          <Reveal onScroll className="mx-auto flex max-w-3xl flex-col gap-8">
            <SectionHeading title={t("faq.title")} />
            <Faq />
          </Reveal>
        </section>
        <section>
          <Reveal onScroll className="flex flex-col items-center gap-6 text-center">
            <SectionHeading title={t("closing")} />
            <Button asChild size="lg">
              <Link to="/signup">{t("signUp")}</Link>
            </Button>
          </Reveal>
        </section>
      </main>
      <LandingFooter />
    </div>
  );
}
