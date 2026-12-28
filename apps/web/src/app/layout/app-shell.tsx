import { Outlet } from "@tanstack/react-router";

import { AppSidebar } from "@/app/layout/app-sidebar";
import { PageTransition } from "@/app/layout/page-transition";
import { useRealtime } from "@/app/layout/use-realtime";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";

export function AppShell() {
  useRealtime();

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="min-w-0">
        <PageTransition>
          <Outlet />
        </PageTransition>
      </SidebarInset>
    </SidebarProvider>
  );
}
