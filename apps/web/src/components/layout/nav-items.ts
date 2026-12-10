import { ArrowLeftRight, Boxes, LayoutDashboard, type LucideIcon, Swords, Users } from "lucide-react";

export type NavItem = {
  to: "/dashboard" | "/transactions" | "/inventory" | "/customers" | "/games";
  labelKey: "nav.dashboard" | "nav.transactions" | "nav.inventory" | "nav.customers" | "nav.games";
  icon: LucideIcon;
};

export const NAV_ITEMS: NavItem[] = [
  { to: "/dashboard", labelKey: "nav.dashboard", icon: LayoutDashboard },
  { to: "/transactions", labelKey: "nav.transactions", icon: ArrowLeftRight },
  { to: "/inventory", labelKey: "nav.inventory", icon: Boxes },
  { to: "/customers", labelKey: "nav.customers", icon: Users },
  { to: "/games", labelKey: "nav.games", icon: Swords },
];
