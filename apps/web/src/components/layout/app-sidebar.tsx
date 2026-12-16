import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { Globe, LogOut, UserRound } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { AccountDialog } from "@/components/account/account-dialog";
import { LocaleOptions } from "@/components/layout/locale-options";
import { NAV_ITEMS } from "@/components/layout/nav-items";
import { UserAvatar } from "@/components/layout/user-avatar";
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
import { authClient } from "@/shared/auth/client";
import { sessionQueryOptions } from "@/shared/auth/session";
import { isGameScopedPath } from "@/shared/filters/search";

export function AppSidebar() {
  const { t } = useTranslation("layout");
  const { data: session } = useQuery(sessionQueryOptions);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { isMobile, setOpenMobile } = useSidebar();
  const reducedMotion = useReducedMotion();
  const gameId = useLocation({
    select: ({ pathname, search }) =>
      isGameScopedPath(pathname) && typeof search.gameId === "string" ? search.gameId : undefined,
  });
  const [accountOpen, setAccountOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const user = session?.user;

  useEffect(() => {
    if (isMobile) return;

    const updateScrolled = () => setIsScrolled(window.scrollY > 0);

    updateScrolled();
    window.addEventListener("scroll", updateScrolled, { passive: true });
    return () => window.removeEventListener("scroll", updateScrolled);
  }, [isMobile]);

  async function signOut() {
    await authClient.signOut();
    queryClient.clear();
    await navigate({ to: "/login", search: { redirect: undefined } });
  }

  return (
    <Sidebar
      collapsible="icon"
      data-scrolled={isScrolled || undefined}
      className="after:pointer-events-none after:absolute after:inset-y-0 after:left-full after:w-2 after:bg-linear-to-r after:from-black/20 after:to-transparent after:opacity-0 after:transition-opacity after:duration-150 data-[scrolled=true]:after:opacity-100"
    >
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
            <motion.div layoutRoot={!isMobile}>
              <SidebarMenu className="isolate">
                {NAV_ITEMS.map(({ to, labelKey, icon: Icon }) => {
                  const label = t(labelKey);

                  return (
                    <SidebarMenuItem key={to}>
                      <SidebarMenuButton
                        asChild
                        tooltip={label}
                        className="md:overflow-visible md:data-[active=true]:bg-transparent"
                      >
                        <Link
                          to={to}
                          search={isGameScopedPath(to) ? { gameId } : {}}
                          onClick={() => setOpenMobile(false)}
                          activeOptions={{ includeSearch: false }}
                          activeProps={{ "data-active": true, className: "font-medium" }}
                        >
                          {({ isActive }) => (
                            <>
                              {isActive && !isMobile && (
                                <motion.span
                                  aria-hidden="true"
                                  data-slot="sidebar-active-highlight"
                                  layoutId={reducedMotion ? undefined : "sidebar-active-highlight"}
                                  layout="position"
                                  transition={{ layout: { duration: reducedMotion ? 0 : 0.2, ease: "easeOut" } }}
                                  className="pointer-events-none absolute inset-0 -z-10 rounded-md bg-sidebar-accent"
                                />
                              )}
                              <Icon className="[[data-active=true]_&]:text-sidebar-primary" />
                              <span>{label}</span>
                            </>
                          )}
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </motion.div>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarSeparator />

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton tooltip={user?.name ?? user?.email}>
                  {user ? <UserAvatar name={user.name} image={user.image} /> : <UserRound />}
                  <span className="truncate">{user?.name ?? user?.email}</span>
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="start" collisionPadding={8} className="w-56">
                <DropdownMenuItem
                  onSelect={(event) => {
                    event.preventDefault();
                    setAccountOpen(true);
                  }}
                >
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

      {user && <AccountDialog open={accountOpen} onOpenChange={setAccountOpen} user={user} />}
    </Sidebar>
  );
}
