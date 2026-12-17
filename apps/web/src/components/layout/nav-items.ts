import {
  ArrowLeftRight,
  Boxes,
  ChartNoAxesColumn,
  HandCoins,
  type LucideIcon,
  Network,
  Swords,
  Users,
} from "lucide-react";

type NavItem = {
  to: "/performance" | "/transactions" | "/services" | "/inventory" | "/customers" | "/communities" | "/games";
  labelKey:
    | "nav.performance"
    | "nav.transactions"
    | "nav.services"
    | "nav.inventory"
    | "nav.customers"
    | "nav.communities"
    | "nav.games";
  icon: LucideIcon;
};

export const NAV_ITEMS: NavItem[] = [
  { to: "/performance", labelKey: "nav.performance", icon: ChartNoAxesColumn },
  { to: "/transactions", labelKey: "nav.transactions", icon: ArrowLeftRight },
  { to: "/services", labelKey: "nav.services", icon: HandCoins },
  { to: "/inventory", labelKey: "nav.inventory", icon: Boxes },
  { to: "/customers", labelKey: "nav.customers", icon: Users },
  { to: "/communities", labelKey: "nav.communities", icon: Network },
  { to: "/games", labelKey: "nav.games", icon: Swords },
];
