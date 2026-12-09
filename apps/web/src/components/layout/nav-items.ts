import { ArrowLeftRight, Boxes, LayoutDashboard, type LucideIcon, Swords, Users } from "lucide-react";

export type NavItem = {
  to: "/dashboard" | "/transactions" | "/inventory" | "/customers" | "/games";
  label: string;
  icon: LucideIcon;
};

export const NAV_ITEMS: NavItem[] = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { to: "/inventory", label: "Inventory", icon: Boxes },
  { to: "/customers", label: "Customers", icon: Users },
  { to: "/games", label: "Games", icon: Swords },
];
