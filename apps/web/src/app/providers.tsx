import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { MotionConfig } from "motion/react";

import { CardGlow } from "@/app/effects/card-glow";
import { CursorTrail } from "@/app/effects/cursor-trail";
import { LogoSplash } from "@/app/effects/logo-splash";
import { queryClient, router } from "@/app/router";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

export function Providers() {
  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <TooltipProvider>
          <RouterProvider router={router} />
          <Toaster />
          <CardGlow />
          <CursorTrail />
          <LogoSplash />
        </TooltipProvider>
      </MotionConfig>
    </QueryClientProvider>
  );
}
