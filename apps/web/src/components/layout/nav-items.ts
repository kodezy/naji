import { ArrowLeftRight, LayoutDashboard, type LucideIcon, Swords, Tags, Users } from "lucide-react";

export type NavItem = {
  to: "/dashboard" | "/transactions" | "/customers" | "/games" | "/categories";
  label: string;
  icon: LucideIcon;
};

export const NAV_ITEMS: NavItem[] = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { to: "/customers", label: "Customers", icon: Users },
  { to: "/games", label: "Games", icon: Swords },
  { to: "/categories", label: "Categories", icon: Tags },
];
