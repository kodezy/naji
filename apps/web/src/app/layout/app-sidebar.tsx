import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { ChevronsUpDown, Globe, LogOut, SunMoon, UserRound } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { LocaleOptions } from "@/components/layout/locale-options";
import { NAV_ITEMS } from "@/components/layout/nav-items";
import { ThemeOptions } from "@/components/layout/theme-options";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
  useSidebar,
} from "@/components/ui/sidebar";
import { AccountDialog } from "@/features/account/components/account-dialog";
import { UserAvatar } from "@/features/account/components/user-avatar";
import { authClient } from "@/shared/auth/client";
import { SESSION_QUERY_KEY, sessionQueryOptions } from "@/shared/auth/session";
import { isGameScopedPath } from "@/shared/filters/search";

export function AppSidebar() {
  const { t } = useTranslation("layout");
  const { data: session } = useQuery(sessionQueryOptions);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { setOpenMobile } = useSidebar();
  const gameId = useLocation({
    select: ({ pathname, search }) =>
      isGameScopedPath(pathname) && typeof search.gameId === "string" ? search.gameId : undefined,
  });
  const [accountOpen, setAccountOpen] = useState(false);
  const userMenuRef = useRef<HTMLButtonElement>(null);
  const user = session?.user;

  async function signOut() {
    await authClient.signOut();
    queryClient.removeQueries({ queryKey: SESSION_QUERY_KEY });
    await navigate({ to: "/login", search: { redirect: undefined } });
    queryClient.clear();
  }

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-14 justify-center">
        <Link
          to="/performance"
          search={{ gameId }}
          onClick={() => setOpenMobile(false)}
          aria-label="Naji"
          className="flex h-8 items-center gap-2 rounded-md px-1.5 outline-hidden ring-sidebar-ring focus-visible:ring-2"
        >
          <img src="/logo.png" alt="" className="size-7 shrink-0" data-logo-target />
          <span className="truncate text-base font-semibold group-data-[collapsible=icon]:hidden">Naji</span>
        </Link>
      </SidebarHeader>

      <SidebarSeparator />

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {NAV_ITEMS.map(({ to, labelKey, icon: Icon }) => {
                const label = t(labelKey);

                return (
                  <SidebarMenuItem key={to}>
                    <SidebarMenuButton asChild tooltip={label}>
                      <Link
                        to={to}
                        search={isGameScopedPath(to) ? { gameId } : {}}
                        onClick={() => setOpenMobile(false)}
                        activeOptions={{ includeSearch: false }}
                        activeProps={{ "data-active": true, className: "font-medium" }}
                      >
                        <Icon className="[[data-active=true]_&]:text-sidebar-primary" />
                        <span>{label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarSeparator />

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton ref={userMenuRef} tooltip={user?.name ?? user?.email}>
                  {user ? <UserAvatar name={user.name} image={user.image} /> : <UserRound />}
                  <span className="truncate">{user?.name ?? user?.email}</span>
                  <ChevronsUpDown className="ml-auto text-muted-foreground group-data-[collapsible=icon]:hidden" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="start" collisionPadding={8} className="w-56">
                <DropdownMenuItem onSelect={() => setAccountOpen(true)}>
                  <UserRound />
                  {t("account")}
                </DropdownMenuItem>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>
                    <Globe />
                    {t("language")}
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent collisionPadding={8}>
                    <LocaleOptions />
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>
                    <SunMoon />
                    {t("theme")}
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent collisionPadding={8}>
                    <ThemeOptions />
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => void signOut()}>
                  <LogOut />
                  {t("signOut")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />

      {user && (
        <AccountDialog
          open={accountOpen}
          onOpenChange={setAccountOpen}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            userMenuRef.current?.focus();
          }}
          user={user}
        />
      )}
    </Sidebar>
  );
}
