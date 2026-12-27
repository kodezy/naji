import { Outlet } from "@tanstack/react-router";

import { ExportNotice } from "@/components/account/export-notice";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { PageTransition } from "@/components/layout/page-transition";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { useRealtime } from "@/hooks/use-realtime";

export function AppShell() {
  useRealtime();

  return (
    <SidebarProvider>
      <ExportNotice />
      <AppSidebar />
      <SidebarInset className="min-w-0">
        <PageTransition>
          <Outlet />
        </PageTransition>
      </SidebarInset>
    </SidebarProvider>
  );
}
