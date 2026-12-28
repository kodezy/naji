import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { Reveal } from "@/components/effects/reveal";
import { AuthLocaleMenu } from "@/components/layout/auth-locale-menu";
import { AuthThemeMenu } from "@/components/layout/auth-theme-menu";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type AuthCardProps = {
  title: string;
  description: ReactNode;
  mark?: ReactNode;
  centered?: boolean;
  homeLink?: boolean;
  children?: ReactNode;
  footer: ReactNode;
};

export function AuthCard({ title, description, mark, centered, homeLink = true, children, footer }: AuthCardProps) {
  const brand = (
    <>
      <img src="/logo.png" alt="" className="size-8" data-logo-target />
      <span className="text-lg font-semibold">Naji</span>
    </>
  );

  return (
    <main className="relative flex min-h-svh items-center justify-center overflow-hidden bg-background p-4">
      <div className="absolute top-4 right-4 z-10 flex gap-1">
        <AuthThemeMenu />
        <AuthLocaleMenu />
      </div>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 [background-image:linear-gradient(var(--border)_1px,transparent_1px),linear-gradient(90deg,var(--border)_1px,transparent_1px)] [background-size:48px_48px] opacity-40 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute top-1/4 left-1/2 size-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,var(--spotlight),transparent_70%)] [animation:auth-glow_9s_ease-in-out_infinite_alternate]"
      />
      <Reveal className="relative flex w-full max-w-sm flex-col gap-4">
        {homeLink ? (
          <Link
            to="/"
            className="flex items-center gap-2 self-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {brand}
          </Link>
        ) : (
          <div className="flex items-center justify-center gap-2">{brand}</div>
        )}
        <Card>
          <CardHeader className={centered ? "justify-items-center text-center" : undefined}>
            {mark}
            <CardTitle className="text-base font-semibold">
              <h1>{title}</h1>
            </CardTitle>
            <CardDescription>{description}</CardDescription>
          </CardHeader>
          {children && <CardContent>{children}</CardContent>}
        </Card>
        <p className="text-center text-sm text-muted-foreground">{footer}</p>
      </Reveal>
    </main>
  );
}
