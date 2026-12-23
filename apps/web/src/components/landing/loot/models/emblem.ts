import type { BufferGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { extrude, polygon, tracer } from "@/components/landing/loot/geometry";

const onMark = tracer([128, 128], 128);

const dragon = onMark([
  [69, 1],
  [84, 19],
  [104, 33],
  [129, 42],
  [153, 46],
  [182, 70],
  [181, 58],
  [205, 78],
  [222, 97],
  [248, 106],
  [250, 117],
  [248, 127],
  [188, 145],
  [168, 134],
  [157, 132],
  [199, 255],
  [134, 240],
  [59, 166],
  [57, 172],
  [58, 233],
  [6, 250],
  [20, 224],
  [20, 121],
  [8, 100],
  [44, 107],
  [60, 115],
  [139, 191],
  [109, 124],
  [88, 118],
  [97, 108],
  [119, 93],
  [101, 87],
  [82, 86],
  [107, 75],
  [141, 75],
  [127, 65],
  [85, 45],
  [75, 26],
]);

const eye = onMark([
  [181, 86],
  [192, 103],
  [209, 104],
]);

const jaw = onMark([
  [237, 141],
  [233, 133],
  [208, 127],
  [193, 128],
  [213, 148],
  [224, 147],
  [221, 160],
  [203, 166],
  [202, 157],
  [188, 145],
]);

export function emblem(size: number, depth: number): BufferGeometry {
  const bevel = 0.012 / size;

  return mergeGeometries([
    extrude(polygon(dragon, [eye]), depth / size, bevel),
    extrude(polygon(jaw), depth / size, bevel),
  ]).scale(size, size, size);
}
