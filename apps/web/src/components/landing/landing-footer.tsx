import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { SectionLink } from "@/components/landing/section-link";
import { LANDING_SECTIONS } from "@/components/landing/sections";

export function LandingFooter() {
  const { t } = useTranslation("landing");

  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-2 px-4 py-6 md:px-6">
        <p className="text-muted-foreground">{t("footer")}</p>
        <nav aria-label={t("sections.footerLabel")} className="flex gap-6">
          {LANDING_SECTIONS.map((section) => (
            <SectionLink key={section} section={section} />
          ))}
          <Link
            to="/credits"
            className="flex min-h-10 items-center rounded-md text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring md:min-h-8"
          >
            {t("credits.title")}
          </Link>
        </nav>
      </div>
    </footer>
  );
}
