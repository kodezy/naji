import {
  ArrowLeftRight,
  Boxes,
  ChartNoAxesColumn,
  HandCoins,
  type LucideIcon,
  Network,
  PanelLeft,
  Plus,
  Swords,
  Users,
} from "lucide-react";
import type { ReactNode } from "react";
import { Img, staticFile } from "remotion";

import type { Copy } from "../locale/en-US";
import { useCopy } from "../locale/locale";
import { CHAT_GAP, CHAT_WIDTH, COMPACT_BOTTOM, useIsCompact, WIDE_BOTTOM } from "../tour/stage";

export type PageName = keyof Copy["pages"];

const PAGES = {
  results: ChartNoAxesColumn,
  transactions: ArrowLeftRight,
  services: HandCoins,
  inventory: Boxes,
  customers: Users,
  communities: Network,
  games: Swords,
} as const satisfies Record<PageName, LucideIcon>;

type PlatformWindowProps = {
  previousPage: PageName;
  page: PageName;
  switched: number;
  split: number;
  children: ReactNode;
};

export function PlatformWindow({ previousPage, page, switched, split, children }: PlatformWindowProps) {
  const compact = useIsCompact();

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        left: split * (CHAT_WIDTH + CHAT_GAP),
        display: "flex",
        overflow: "hidden",
        border: "2px solid var(--border)",
        borderRadius: 20,
        backgroundColor: "var(--background)",
      }}
    >
      {!compact && <Sidebar previousPage={previousPage} page={page} switched={switched} split={split} />}
      <main style={{ position: "relative", flex: 1, minWidth: 0 }}>
        <div
          style={{ position: "absolute", top: 86, left: 0, right: 0, height: 2, backgroundColor: "var(--border)" }}
        />
        {children}
      </main>
    </div>
  );
}

type PageProps = {
  page: PageName;
  action: keyof Copy["actions"];
  opacity: number;
  offset: number;
  children: ReactNode;
};

export function Page({ page, action, opacity, offset, children }: PageProps) {
  const compact = useIsCompact();

  return (
    <section style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", opacity }}>
      <PageHeader page={page} action={action} />
      <div
        style={{
          display: "flex",
          flex: 1,
          flexDirection: "column",
          gap: 22,
          minHeight: 0,
          padding: 24,
          paddingBottom: compact ? COMPACT_BOTTOM : WIDE_BOTTOM,
          translate: `0px ${offset}px`,
        }}
      >
        {children}
      </div>
    </section>
  );
}

const NAV_ITEM_HEIGHT = 54;
const NAV_ITEM_GAP = 6;
const PAGE_NAMES = Object.keys(PAGES) as PageName[];

function Sidebar({ previousPage, page, switched, split }: Omit<PlatformWindowProps, "children">) {
  const { pages } = useCopy();
  const from = PAGE_NAMES.indexOf(previousPage);
  const position = from + (PAGE_NAMES.indexOf(page) - from) * switched;

  return (
    <aside
      style={{
        width: 280 - split * 200,
        flexShrink: 0,
        overflow: "hidden",
        whiteSpace: "nowrap",
        borderRight: "2px solid var(--border)",
        backgroundColor: "var(--sidebar)",
        color: "var(--sidebar-foreground)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 14, height: 88, paddingLeft: 17 }}>
        <Img src={staticFile("logo.png")} style={{ width: 46, height: 46 }} />
        <span style={{ fontSize: 28, fontWeight: 600, color: "var(--foreground)", opacity: 1 - split }}>Naji</span>
      </div>
      <nav
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          gap: NAV_ITEM_GAP,
          padding: "14px 10px",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 14 + position * (NAV_ITEM_HEIGHT + NAV_ITEM_GAP),
            left: 10,
            right: 10,
            height: NAV_ITEM_HEIGHT,
            borderRadius: 10,
            backgroundColor: "var(--sidebar-accent)",
          }}
        />
        {PAGE_NAMES.map((name, index) => {
          const Icon = PAGES[name];
          const active = Math.max(0, 1 - Math.abs(position - index));

          return (
            <div
              key={name}
              style={{
                position: "relative",
                display: "flex",
                alignItems: "center",
                gap: 16,
                height: NAV_ITEM_HEIGHT,
                paddingLeft: 16,
              }}
            >
              <Icon
                size={26}
                color={`color-mix(in srgb, var(--sidebar-primary) ${active * 100}%, var(--sidebar-foreground))`}
                style={{ flexShrink: 0 }}
              />
              <span style={{ opacity: 1 - split }}>{pages[name]}</span>
            </div>
          );
        })}
      </nav>
    </aside>
  );
}

function PageHeader({ page, action }: Pick<PageProps, "page" | "action">) {
  const { pages, actions } = useCopy();
  const compact = useIsCompact();
  const Icon = PAGES[page];

  return (
    <header
      style={{
        display: "flex",
        alignItems: "center",
        gap: 14,
        height: 88,
        flexShrink: 0,
        padding: "0 24px",
        whiteSpace: "nowrap",
      }}
    >
      {compact && <PanelLeft size={26} style={{ marginRight: 10 }} />}
      <Icon size={26} color="var(--muted-foreground)" />
      <span style={{ fontSize: 30, fontWeight: 600 }}>{pages[page]}</span>
      <span
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          height: 52,
          marginLeft: "auto",
          padding: compact ? "0 14px" : "0 20px",
          borderRadius: 10,
          fontWeight: 500,
          backgroundColor: "var(--primary)",
          color: "var(--primary-foreground)",
        }}
      >
        <Plus size={24} />
        {!compact && actions[action]}
      </span>
    </header>
  );
}
