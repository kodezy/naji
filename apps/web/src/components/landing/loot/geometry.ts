import {
  BufferAttribute,
  type BufferGeometry,
  CatmullRomCurve3,
  ExtrudeGeometry,
  LatheGeometry,
  Path,
  Shape,
  SplineCurve,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";

const CREASE = 0.5;

export type Point = [x: number, y: number];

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

export function lathe(profile: Point[], segments = 64): BufferGeometry {
  const points = profile.map(([radius, height]) => new Vector2(radius, height));
  const outward = (points[0]?.y ?? 0) <= (points.at(-1)?.y ?? 0) ? points : points.reverse();

  return shade(toCreasedNormals(new LatheGeometry(outward, segments), CREASE));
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

export function polygon(points: Point[], holes: Point[][] = []): Shape {
  const shape = new Shape(points.map(([x, y]) => new Vector2(x, y)));

  shape.holes.push(...holes.map((hole) => new Path(hole.map(([x, y]) => new Vector2(x, y)))));

  return shape;
}

function rectangle(width: number, height: number): Shape {
  return polygon([
    [-width / 2, -height / 2],
    [width / 2, -height / 2],
    [width / 2, height / 2],
    [-width / 2, height / 2],
  ]);
}

export function box(width: number, height: number, depth: number, bevel = 0.02): BufferGeometry {
  return extrude(rectangle(width, height), depth - bevel * 2, bevel);
}

export function ellipse(radiusX: number, radiusY: number, [x, y]: Point = [0, 0]): Point[] {
  return Array.from({ length: 48 }, (_, index) => {
    const angle = (index / 48) * Math.PI * 2;

    return [x + Math.cos(angle) * radiusX, y + Math.sin(angle) * radiusY];
  });
}

export function rounded(points: Point[]): Point[] {
  const curve = new CatmullRomCurve3(
    points.map(([x, y]) => new Vector3(x, y, 0)),
    true,
    "centripetal",
  );

  return curve
    .getPoints(points.length * 6)
    .slice(0, -1)
    .map(({ x, y }) => [x, y]);
}

export function tracer([centerX, centerY]: Point, unit: number) {
  return (points: Point[]): Point[] => points.map(([x, y]) => [(x - centerX) / unit, (centerY - y) / unit]);
}

export function tube(
  path: [x: number, y: number, z: number][],
  radiusAt: (along: number) => number,
  closed = false,
): BufferGeometry {
  const curve = new CatmullRomCurve3(
    path.map((point) => new Vector3(...point)),
    closed,
    "centripetal",
  );
  const geometry = new TubeGeometry(curve, path.length * 8, 1, 12, closed);
  const position = geometry.getAttribute("position");
  const along = geometry.getAttribute("uv");
  const vertex = new Vector3();

  for (let index = 0; index < position.count; index += 1) {
    const center = curve.getPointAt(along.getX(index));

    vertex
      .fromBufferAttribute(position, index)
      .sub(center)
      .multiplyScalar(radiusAt(along.getX(index)))
      .add(center);
    position.setXYZ(index, vertex.x, vertex.y, vertex.z);
  }

  geometry.computeVertexNormals();

  return shade(geometry);
}

export function ribbon(path: Point[], halfWidthAt: (along: number) => number): Point[] {
  const curve = new SplineCurve(path.map(([x, y]) => new Vector2(x, y)));
  const edge = (side: number) =>
    Array.from({ length: 49 }, (_, index): Point => {
      const along = index / 48;
      const center = curve.getPointAt(along);
      const direction = curve.getTangentAt(along);
      const reach = halfWidthAt(along) * side;

      return [center.x - direction.y * reach, center.y + direction.x * reach];
    });

  return [...edge(-1), ...edge(1).reverse()];
}

export function tint(geometry: BufferGeometry, lightAt: (x: number, y: number, z: number) => number): BufferGeometry {
  const position = geometry.getAttribute("position");
  const color = geometry.getAttribute("color");

  for (let index = 0; index < position.count; index += 1) {
    const light = color.getX(index) * lightAt(position.getX(index), position.getY(index), position.getZ(index));

    color.setXYZ(index, light, light, light);
  }

  return geometry;
}

export function contains(outline: Point[], x: number, y: number): boolean {
  return outline.reduce((inside, [endX, endY], index) => {
    const [startX, startY] = outline.at(index - 1) as Point;
    const crosses = startY > y !== endY > y && x < ((startX - endX) * (y - endY)) / (startY - endY) + endX;

    return crosses ? !inside : inside;
  }, false);
}

export function bend(
  geometry: BufferGeometry,
  move: (x: number, y: number, z: number) => [number, number, number],
  crease = CREASE,
) {
  const position = geometry.getAttribute("position");

  for (let index = 0; index < position.count; index += 1) {
    position.setXYZ(index, ...move(position.getX(index), position.getY(index), position.getZ(index)));
  }

  return shade(toCreasedNormals(geometry, crease));
}
