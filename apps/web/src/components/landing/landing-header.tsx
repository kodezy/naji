import { Link } from "@tanstack/react-router";
import { useReducedMotion } from "motion/react";
import { useTranslation } from "react-i18next";

import { AuthLocaleMenu } from "@/components/auth/auth-locale-menu";
import { AuthThemeMenu } from "@/components/auth/auth-theme-menu";
import { SectionLink } from "@/components/landing/section-link";
import { LANDING_SECTIONS } from "@/components/landing/sections";
import { useCurrentSection } from "@/components/landing/use-current-section";
import { Button } from "@/components/ui/button";
import { useScrolled } from "@/hooks/use-scrolled";

export function LandingHeader() {
  const { t } = useTranslation("landing");
  const still = useReducedMotion();
  const isScrolled = useScrolled();
  const current = useCurrentSection();

  return (
    <header
      data-scrolled={isScrolled}
      className="sticky top-0 z-20 border-b border-border bg-background transition-colors duration-150 data-[scrolled=true]:border-input"
    >
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4 md:px-6">
        <Link
          to="/"
          hash="top"
          hashScrollIntoView={{ behavior: still ? "auto" : "smooth" }}
          resetScroll={false}
          className="flex items-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <img src="/logo.png" alt="" className="size-7" data-logo-target />
          <span className="font-semibold max-[389px]:sr-only">Naji</span>
        </Link>
        <nav aria-label={t("sections.label")} className="ml-6 flex gap-6 max-md:hidden">
          {LANDING_SECTIONS.map((section) => (
            <SectionLink key={section} section={section} current={section === current} />
          ))}
        </nav>
        <div className="ml-auto flex items-center max-[359px]:-mr-1 sm:gap-1">
          <AuthThemeMenu />
          <AuthLocaleMenu />
          <Button asChild variant="ghost" className="sm:ml-2 max-sm:px-3 max-[359px]:px-2.5">
            <Link to="/login">{t("signIn")}</Link>
          </Button>
          <Button asChild variant="outline" className="max-sm:px-3 max-[359px]:px-2.5">
            <Link to="/signup">{t("signUp")}</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
