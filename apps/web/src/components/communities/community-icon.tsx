import type { CommunityIcon as CommunityIconKey } from "@naji/schemas";
import {
  AtSign,
  Castle,
  Coins,
  Crown,
  Gamepad2,
  Gem,
  Globe,
  Handshake,
  Hash,
  Headset,
  Link,
  Megaphone,
  MessageCircle,
  MessagesSquare,
  Send,
  Shield,
  ShoppingBag,
  Store,
  Swords,
  UsersRound,
} from "lucide-react";

import { DiscordIcon, TelegramIcon, WhatsAppIcon } from "@/components/communities/brand-icons";
import type { PickerIcon } from "@/components/ui/icon-grid-picker";
import { cn } from "@/shared/cn";

export const COMMUNITY_ICONS: Record<CommunityIconKey, PickerIcon> = {
  whatsapp: WhatsAppIcon,
  discord: DiscordIcon,
  telegram: TelegramIcon,
  "message-circle": MessageCircle,
  "messages-square": MessagesSquare,
  headset: Headset,
  send: Send,
  globe: Globe,
  "users-round": UsersRound,
  hash: Hash,
  "at-sign": AtSign,
  megaphone: Megaphone,
  handshake: Handshake,
  store: Store,
  "shopping-bag": ShoppingBag,
  "gamepad-2": Gamepad2,
  castle: Castle,
  crown: Crown,
  shield: Shield,
  swords: Swords,
  gem: Gem,
  coins: Coins,
  link: Link,
};

export function CommunityIcon({ icon, className }: { icon: CommunityIconKey; className?: string }) {
  const Icon = COMMUNITY_ICONS[icon];

  return <Icon aria-hidden className={cn("size-4 shrink-0 text-muted-foreground", className)} />;
}
