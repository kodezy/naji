import { MathUtils } from "three";

import { DEPTHS, type Piece } from "@/components/landing/loot/arrangement";

export const FLOAT_REACH = 7;

const MAX_FIELD_WIDTH = 1520;
const MAX_PIECE_ROOM = 94;
const LANE_SHARE = 0.65;
const NARROW_WIDTH = 960;
const NARROW_SCALE = 0.8;
const TEXT_GAP = 14;
const COMFORTABLE_GAP = 26;
const ATTEMPTS = 400;
const SEED = 7;

export type Box = { width: number; height: number };

type Spot = { x: number; y: number; size: number };

export type Place = Spot & { piece: Piece };

export function scatter(pieces: readonly Piece[], stage: Box, text: Box): Place[] {
  const lane = (stage.height - text.height) / 2;
  const scale = stage.width < NARROW_WIDTH ? NARROW_SCALE : 1;
  const room = Math.min(lane * LANE_SHARE, MAX_PIECE_ROOM) * scale;
  const fieldWidth = Math.min(stage.width, MAX_FIELD_WIDTH);
  const places: Place[] = [];

  MathUtils.seededRandom(SEED);

  for (const piece of pieces) {
    const size = room * piece.size * DEPTHS[piece.depth].scale;
    const reach = size / 2 + FLOAT_REACH;
    let best: Spot | undefined;
    let widestGap = Number.NEGATIVE_INFINITY;

    for (let attempt = 0; attempt < ATTEMPTS && widestGap < COMFORTABLE_GAP; attempt += 1) {
      const spot = {
        x: piece.side * MathUtils.seededRandom() * (fieldWidth / 2 - reach),
        y: (MathUtils.seededRandom() - 0.5) * (stage.height - reach * 2),
        size,
      };
      const gap = gapToNearest(spot, places);

      if (gap > widestGap && clearsText(spot, reach, text)) {
        best = spot;
        widestGap = gap;
      }
    }

    if (best) {
      places.push({ ...best, piece });
    }
  }

  return places;
}

function clearsText({ x, y }: Spot, reach: number, text: Box): boolean {
  const clearance = reach + TEXT_GAP;

  return Math.abs(x) >= text.width / 2 + clearance || Math.abs(y) >= text.height / 2 + clearance;
}

function gapToNearest({ x, y, size }: Spot, places: Place[]): number {
  return places.reduce(
    (nearest, place) => Math.min(nearest, Math.hypot(x - place.x, y - place.y) - (size + place.size) / 2),
    Number.POSITIVE_INFINITY,
  );
}
