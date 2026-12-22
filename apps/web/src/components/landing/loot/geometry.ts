import {
  BufferAttribute,
  type BufferGeometry,
  ExtrudeGeometry,
  LatheGeometry,
  Shape,
  SplineCurve,
  Vector2,
} from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";

const CREASE = 0.5;

type Point = [x: number, y: number];

type Arc = { start: number; length: number };

export function facet(geometry: BufferGeometry): BufferGeometry {
  const faceted = geometry.toNonIndexed();

  faceted.computeVertexNormals();
  shade(faceted);

  const normal = faceted.getAttribute("normal");
  const color = faceted.getAttribute("color");

  for (let index = 0; index < normal.count; index += 1) {
    if (normal.getX(index) * normal.getZ(index) > 0) {
      color.setXYZ(index, color.getX(index) * 0.5, color.getY(index) * 0.5, color.getZ(index) * 0.5);
    }
  }

  return faceted;
}

export function shade(geometry: BufferGeometry): BufferGeometry {
  const position = geometry.getAttribute("position");
  const colors = new Float32Array(position.count * 3);
  const diagonals = Array.from(
    { length: position.count },
    (_, index) => position.getY(index) - position.getX(index) / 2,
  );
  const lowest = diagonals.reduce((low, value) => Math.min(low, value), Number.POSITIVE_INFINITY);
  const highest = diagonals.reduce((high, value) => Math.max(high, value), Number.NEGATIVE_INFINITY);

  diagonals.forEach((value, index) => {
    colors.fill(0.5 + (0.9 * (value - lowest)) / (highest - lowest), index * 3, index * 3 + 3);
  });

  geometry.setAttribute("color", new BufferAttribute(colors, 3));

  return geometry;
}

export function smooth(profile: Point[]): Point[] {
  const curve = new SplineCurve(profile.map(([radius, height]) => new Vector2(radius, height)));

  return curve.getPoints(48).map(({ x, y }) => [Math.max(x, 0), y]);
}

export function lathe(profile: Point[], arc: Arc = { start: 0, length: Math.PI * 2 }): BufferGeometry {
  const points = profile.map(([radius, height]) => new Vector2(radius, height));
  const outward = (points[0]?.y ?? 0) <= (points.at(-1)?.y ?? 0) ? points : points.reverse();

  return shade(toCreasedNormals(new LatheGeometry(outward, 64, arc.start, arc.length), CREASE));
}

export function extrude(shape: Shape, depth: number, bevel: number): BufferGeometry {
  const geometry = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelOffset: -bevel,
    bevelSegments: 4,
  });

  geometry.translate(0, 0, -depth / 2);

  return shade(toCreasedNormals(geometry, CREASE));
}

export function polygon(points: Point[]): Shape {
  return new Shape(points.map(([x, y]) => new Vector2(x, y)));
}

export function bend(geometry: BufferGeometry, move: (x: number, y: number, z: number) => [number, number, number]) {
  const position = geometry.getAttribute("position");

  for (let index = 0; index < position.count; index += 1) {
    position.setXYZ(index, ...move(position.getX(index), position.getY(index), position.getZ(index)));
  }

  return shade(toCreasedNormals(geometry, CREASE));
}
