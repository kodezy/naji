import { REFERENCE_SOURCES } from "@naji/schemas";
import { Link } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import { useTranslation } from "react-i18next";

import { AuthLocaleMenu } from "@/components/auth/auth-locale-menu";
import { AuthThemeMenu } from "@/components/auth/auth-theme-menu";

export function CreditsPage() {
  const { t } = useTranslation("landing");

  return (
    <div className="min-h-svh bg-background">
      <header className="border-b">
        <div className="mx-auto flex h-14 max-w-3xl items-center px-4 md:px-6">
          <Link
            to="/"
            className="flex items-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <img src="/logo.png" alt="" className="size-7" />
            <span className="font-semibold">Naji</span>
          </Link>
          <div className="ml-auto flex items-center gap-1">
            <AuthThemeMenu />
            <AuthLocaleMenu />
          </div>
        </div>
      </header>
      <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10 md:px-6 md:py-16">
        <div className="flex max-w-xl flex-col gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{t("credits.title")}</h1>
          <p className="text-base text-pretty text-muted-foreground">{t("credits.description")}</p>
        </div>
        <ul className="divide-y rounded-lg border">
          {Object.values(REFERENCE_SOURCES).map(({ name, url }) => (
            <li key={url}>
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-11 flex-wrap items-center gap-x-3 px-4 py-2 outline-none hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
              >
                <span className="font-medium">{name}</span>
                <span className="min-w-0 truncate text-muted-foreground">{url.replace("https://", "")}</span>
                <ExternalLink aria-hidden className="ml-auto size-4 text-muted-foreground" />
              </a>
            </li>
          ))}
        </ul>
        <p className="max-w-xl text-pretty text-muted-foreground">{t("credits.affiliation")}</p>
      </main>
    </div>
  );
}
