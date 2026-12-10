import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { MotionConfig } from "motion/react";

import { queryClient } from "@/app/query-client";
import { router } from "@/app/router";
import { CardGlow } from "@/components/effects/card-glow";
import { CursorTrail } from "@/components/effects/cursor-trail";
import { LogoSplash } from "@/components/effects/logo-splash";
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
