type Stage = { width: number; height: number; contentHeight: number };

export type Place = { x: number; y: number; z: number; size: number; light: number };

const CONTAINED_WIDTH = 960;
const MAX_RADIUS = 560;
const DEPTH = 300;
const LARGEST_PIECE = 0.9;
const MAX_PIECE_ROOM = 144;
const NARROW_SCALE = 0.8;
const TEXT_GAP = 12;
const BACK_SCALE = 0.76;
const BACK_LIGHT = 0.8;
const BREATHING_ROOM = 1.1;
const MAX_SIDE_DRIFT = 70;
const SQUARENESS = 8;
const INWARD_FALLOFF = 13;
const STEPS = 240;

export function createOrbit({
  width,
  height,
  contentHeight,
}: Stage): (progress: number, pieceSize: number, drift: number) => Place {
  const contained = width >= CONTAINED_WIDTH;
  const lane = (height - contentHeight) / 2;
  const pieceRoom = Math.min(lane, MAX_PIECE_ROOM);
  const largest = pieceRoom * LARGEST_PIECE;
  const scale = contained ? 1 : NARROW_SCALE;
  const radiusX = contained ? Math.min(MAX_RADIUS, width / 2 - largest * 0.6) : width / 2 + largest * 2.5;
  const sideDrift = Math.min(MAX_SIDE_DRIFT, Math.max(width / 2 - radiusX - largest * 0.55, 0));
  const radiusY = (height - lane) / 2;
  const path = Array.from({ length: STEPS + 1 }, (_, step) => {
    const angle = (step / STEPS) * Math.PI * 2;

    return { x: soften(Math.cos(angle)) * radiusX, y: soften(Math.sin(angle)) * radiusY };
  });
  const distances = [0];

  for (const [index, point] of path.entries()) {
    const previous = path[index - 1];

    if (previous) {
      distances.push((distances[index - 1] ?? 0) + Math.hypot(point.x - previous.x, point.y - previous.y));
    }
  }

  return (progress, pieceSize, drift) => {
    const target = (progress - Math.floor(progress)) * (distances[STEPS] ?? 0);
    const next = Math.max(
      distances.findIndex((distance) => distance > target),
      1,
    );
    const from = path[next - 1] ?? { x: 0, y: 0 };
    const to = path[next] ?? from;
    const start = distances[next - 1] ?? 0;
    const along = (target - start) / ((distances[next] ?? 1) - start || 1);
    const x = from.x + (to.x - from.x) * along;
    const y = from.y + (to.y - from.y) * along;
    const nearness = (1 - y / radiusY) / 2;
    const size = pieceRoom * pieceSize * scale * (BACK_SCALE + (1 - BACK_SCALE) * nearness);

    const outwardX = (x / radiusX) ** (SQUARENESS - 1);
    const outwardY = (y / radiusY) ** (drift < 0 ? INWARD_FALLOFF : SQUARENESS - 1);
    const laneDrift = Math.max(lane - size * BREATHING_ROOM - TEXT_GAP, 0) / 2;

    return {
      x: x + outwardX * drift * sideDrift,
      y: y + outwardY * drift * laneDrift,
      z: (nearness * 2 - 1) * DEPTH,
      size,
      light: BACK_LIGHT + (1 - BACK_LIGHT) * nearness,
    };
  };
}

function soften(value: number): number {
  return Math.sign(value) * Math.abs(value) ** (2 / SQUARENESS);
}
