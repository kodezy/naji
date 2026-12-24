import { ArrowDown, ArrowUp, CalendarDays, ChevronRight, Search, Shield } from "lucide-react";
import type { ReactNode } from "react";
import { useCurrentFrame } from "remotion";
import { DiscordIcon, TelegramIcon, WhatsAppIcon } from "web/brand-icons";

import { Money, Profit } from "../../components/money";
import { useCopy } from "../../locale/locale";
import { movement } from "../../motion/progress";
import { useIsCompact } from "../../tour/stage";
import { Control } from "../control";
import { SortLabel } from "../sort-label";
import { ROW_HEIGHT, Row, Table } from "../table";

type Community = {
  name: string;
  icon: ReactNode;
  members: number;
  bought: number;
  sold: number;
  transactions: number;
  profit: number;
};

const SORT_AT = 56;
const COMMUNITIES: Community[] = [
  {
    name: "Antica Market",
    icon: <WhatsAppIcon />,
    members: 3,
    bought: 1836.2,
    sold: 2904.75,
    transactions: 19,
    profit: 842.15,
  },
  {
    name: "Aurora",
    icon: <Shield size={26} />,
    members: 2,
    bought: 412.5,
    sold: 698.4,
    transactions: 8,
    profit: 118.9,
  },
  {
    name: "Boosting Club",
    icon: <DiscordIcon />,
    members: 2,
    bought: 0,
    sold: 330,
    transactions: 3,
    profit: 330,
  },
  {
    name: "Dust Traders",
    icon: <TelegramIcon />,
    members: 2,
    bought: 148.9,
    sold: 244.6,
    transactions: 4,
    profit: 52.8,
  },
  {
    name: "Night Market",
    icon: <DiscordIcon />,
    members: 4,
    bought: 702.15,
    sold: 1012.4,
    transactions: 9,
    profit: 214.7,
  },
  {
    name: "OSRS Trades",
    icon: <TelegramIcon />,
    members: 2,
    bought: 964.3,
    sold: 1480.6,
    transactions: 13,
    profit: 396.4,
  },
  {
    name: "Steel Wolves",
    icon: <Shield size={26} />,
    members: 1,
    bought: 96,
    sold: 151.2,
    transactions: 2,
    profit: 31.45,
  },
  {
    name: "Tibia Traders",
    icon: <DiscordIcon />,
    members: 3,
    bought: 2210.4,
    sold: 3987.3,
    transactions: 27,
    profit: 1284.6,
  },
  {
    name: "Valente",
    icon: <WhatsAppIcon />,
    members: 1,
    bought: 286.4,
    sold: 372.9,
    transactions: 5,
    profit: 64.35,
  },
];
const BY_PROFIT = COMMUNITIES.toSorted((first, second) => second.profit - first.profit);

const numeric = { textAlign: "right" } as const;
const collapsible = { ...numeric, overflow: "hidden" } as const;

export function Communities({ split }: { split: number }) {
  const { filters, labels } = useCopy();
  const frame = useCurrentFrame();
  const sorted = movement(frame, SORT_AT, 44);
  const sortsByProfit = frame >= SORT_AT;
  const compact = useIsCompact();
  const wide = 1 - split;
  const wideOpacity = Math.max(0, 1 - split * 3);
  const columns = compact ? "1fr 160px" : `1fr ${120 - split * 10}px ${wide * 170}px 170px ${wide * 160}px 160px`;

  return (
    <>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 14 }}>
        <Control label={filters.community} icon={Search} />
        <Control label={filters.month} icon={CalendarDays} />
      </div>
      <Table>
        <Row columns={columns} style={{ fontWeight: 500, color: "var(--muted-foreground)" }}>
          <SortLabel text={labels.community} icon={sortsByProfit ? undefined : ArrowUp} />
          {!compact && (
            <>
              <span style={numeric}>{labels.members}</span>
              <span style={{ ...collapsible, opacity: wideOpacity }}>{labels.bought}</span>
              <span style={numeric}>{labels.sold}</span>
              <span style={{ ...collapsible, opacity: wideOpacity }}>{labels.transactions}</span>
            </>
          )}
          <SortLabel text={labels.profit} icon={sortsByProfit ? ArrowDown : undefined} align="flex-end" />
        </Row>
        {COMMUNITIES.map((community, index) => (
          <Row
            key={community.name}
            columns={columns}
            style={{ translate: `0px ${(BY_PROFIT.indexOf(community) - index) * sorted * ROW_HEIGHT}px` }}
          >
            <span style={{ display: "flex", alignItems: "center", gap: 16, fontWeight: 500 }}>
              <ChevronRight size={24} />
              <span style={{ display: "flex", width: 26, color: "var(--muted-foreground)" }}>{community.icon}</span>
              {community.name}
            </span>
            {!compact && (
              <>
                <span style={numeric}>{community.members}</span>
                <span style={{ ...collapsible, opacity: wideOpacity }}>
                  <Money value={community.bought} />
                </span>
                <span style={numeric}>
                  <Money value={community.sold} />
                </span>
                <span style={{ ...collapsible, opacity: wideOpacity }}>{community.transactions}</span>
              </>
            )}
            <span style={numeric}>
              <Profit value={community.profit} />
            </span>
          </Row>
        ))}
      </Table>
    </>
  );
}
