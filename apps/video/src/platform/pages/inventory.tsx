import { Boxes, ChevronRight, ChevronsUpDown, Hourglass, Package, Search } from "lucide-react";
import { Fragment } from "react";
import { useCurrentFrame } from "remotion";

import { Money } from "../../components/money";
import { useCopy } from "../../locale/locale";
import { movement } from "../../motion/progress";
import { useIsCompact } from "../../tour/stage";
import { Control } from "../control";
import { StatCard, StatRow } from "../stat-card";
import { ROW_HEIGHT, Row, Table, TableHead } from "../table";

type Place = { name: string; quantity: number; totalCost: number };

type Asset = {
  name: string;
  quantity: number;
  averageCost: number;
  totalCost: number;
  idleDays: number;
  places?: Place[];
};

const ASSETS: Asset[] = [
  { name: "Abyssal Whip", quantity: 7, averageCost: 13.13, totalCost: 91.94, idleDays: 10 },
  { name: "AWP | Asiimov", quantity: 12, averageCost: 82.75, totalCost: 993, idleDays: 6 },
  { name: "Dragon Claws", quantity: 8, averageCost: 58.17, totalCost: 465.32, idleDays: 9 },
  {
    name: "Elder's Bow",
    quantity: 6,
    averageCost: 88,
    totalCost: 528,
    idleDays: 4,
    places: [
      { name: "Main · Americas", quantity: 4, totalCost: 352 },
      { name: "Trade · Europe", quantity: 2, totalCost: 176 },
    ],
  },
  { name: "Gold (M)", quantity: 119, averageCost: 1.08, totalCost: 128.56, idleDays: 18 },
];
const TOTAL_COST = ASSETS.reduce((total, { totalCost }) => total + totalCost, 0);
const OPEN_AT = 50;
const COLUMNS = "1fr 160px 190px 190px 190px";
const COMPACT_COLUMNS = "1fr 60px 130px";

const numeric = { textAlign: "right" } as const;

export function Inventory() {
  const { filters, labels } = useCopy();
  const compact = useIsCompact();
  const opened = movement(useCurrentFrame(), OPEN_AT, 34);

  return (
    <>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 14 }}>
        <Control label={filters.asset} icon={Search} />
        <Control label={filters.allGames} icon={ChevronsUpDown} />
      </div>
      <StatRow>
        <StatCard label={labels.totalCost} icon={Boxes}>
          <Money value={TOTAL_COST} />
        </StatCard>
        <StatCard label={labels.holdTime} icon={Hourglass}>
          9 {labels.days}
        </StatCard>
      </StatRow>
      <Table>
        <TableHead
          columns={compact ? COMPACT_COLUMNS : COLUMNS}
          labels={[labels.asset]}
          numericLabels={
            compact
              ? [labels.shortQuantity, labels.totalCost]
              : [labels.quantity, labels.averageCost, labels.totalCost, labels.idleTime]
          }
        />
        {ASSETS.map(({ places, ...asset }) => (
          <Fragment key={asset.name}>
            <AssetRow asset={asset} opened={places ? opened : 0} />
            {places && <PlaceRows places={places} averageCost={asset.averageCost} opened={opened} />}
          </Fragment>
        ))}
      </Table>
    </>
  );
}

function AssetRow({ asset, opened }: { asset: Asset; opened: number }) {
  const { labels } = useCopy();
  const compact = useIsCompact();

  return (
    <Row columns={compact ? COMPACT_COLUMNS : COLUMNS}>
      <span style={{ display: "flex", alignItems: "center", gap: 16, fontWeight: 500 }}>
        <ChevronRight size={24} style={{ rotate: `${opened * 90}deg` }} />
        <Package size={24} color="var(--muted-foreground)" />
        {asset.name}
      </span>
      <span style={numeric}>{asset.quantity}</span>
      {!compact && (
        <span style={numeric}>
          <Money value={asset.averageCost} />
        </span>
      )}
      <span style={numeric}>
        <Money value={asset.totalCost} />
      </span>
      {!compact && (
        <span style={numeric}>
          {asset.idleDays} {labels.days}
        </span>
      )}
    </Row>
  );
}

function PlaceRows({ places, averageCost, opened }: { places: Place[]; averageCost: number; opened: number }) {
  const compact = useIsCompact();

  return (
    <div style={{ height: opened * ROW_HEIGHT * places.length, overflow: "hidden", opacity: opened }}>
      {places.map((place) => (
        <Row
          key={place.name}
          columns={compact ? COMPACT_COLUMNS : COLUMNS}
          style={{ color: "var(--muted-foreground)" }}
        >
          <span style={{ paddingLeft: 80 }}>{place.name}</span>
          <span style={numeric}>{place.quantity}</span>
          {!compact && (
            <span style={numeric}>
              <Money value={averageCost} />
            </span>
          )}
          <span style={numeric}>
            <Money value={place.totalCost} />
          </span>
          {!compact && <span />}
        </Row>
      ))}
    </div>
  );
}
