import { CatchBoundary, Link } from "@tanstack/react-router";
import { lazy, Suspense, useRef } from "react";
import { useTranslation } from "react-i18next";

import { Reveal } from "@/components/effects/reveal";
import { Faq } from "@/components/landing/faq";
import { FeatureTabs } from "@/components/landing/feature-tabs";
import { LandingFooter } from "@/components/landing/landing-footer";
import { LandingHeader } from "@/components/landing/landing-header";
import { LedgerExample } from "@/components/landing/ledger-example";
import { McpTutorial } from "@/components/landing/mcp-tutorial";
import { Screenshot } from "@/components/landing/screenshot";
import { SectionHeading } from "@/components/landing/section-heading";
import { Button } from "@/components/ui/button";

const LootScene = lazy(() => import("@/components/landing/loot/loot-scene"));

export function LandingPage() {
  const { t } = useTranslation("landing");
  const content = useRef<HTMLDivElement>(null);
  const showsScene = typeof WebGL2RenderingContext !== "undefined";

  return (
    <div id="top" className="min-h-svh overflow-x-clip bg-background">
      <LandingHeader />
      <main className="mx-auto flex max-w-6xl flex-col gap-24 px-4 py-16 md:gap-32 md:px-6 md:py-24">
        <section className="flex flex-col gap-12">
          <div className="relative pt-10 pb-14 md:pt-12 md:pb-24 xl:pt-20 xl:pb-32">
            {showsScene && (
              <div className="absolute -top-16 -bottom-12 left-1/2 w-screen -translate-x-1/2 max-lg:[mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)] md:-top-24">
                <CatchBoundary getResetKey={() => "loot-scene"} errorComponent={() => null}>
                  <Suspense fallback={null}>
                    <Reveal className="size-full">
                      <LootScene content={content} />
                    </Reveal>
                  </Suspense>
                </CatchBoundary>
              </div>
            )}
            <div ref={content} className="pointer-events-none relative">
              <Reveal className="flex flex-col items-center gap-4 text-center *:pointer-events-auto">
                <h1 className="max-w-xl text-3xl font-semibold tracking-tight text-balance md:text-4xl xl:max-w-none">
                  {t("hero.title")}
                </h1>
                <p className="max-w-80 text-base text-pretty text-muted-foreground md:max-w-xl md:text-balance xl:max-w-none">
                  {t("hero.description")}
                </p>
              </Reveal>
            </div>
          </div>
          <Reveal delay={0.08}>
            <Screenshot name="performance" alt={t("hero.screenshot")} />
          </Reveal>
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
