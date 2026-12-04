import type { TerrainPoint } from "../Types/IslandObject";

function cross(a: TerrainPoint, b: TerrainPoint, c: TerrainPoint) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function squareCorners(point: TerrainPoint, radius: number): TerrainPoint[] {
  return [
    { x: point.x - radius, y: point.y - radius },
    { x: point.x + radius, y: point.y - radius },
    { x: point.x + radius, y: point.y + radius },
    { x: point.x - radius, y: point.y + radius },
  ];
}

function convexHull(points: TerrainPoint[]): TerrainPoint[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const half = (items: TerrainPoint[]) => {
    const result: TerrainPoint[] = [];
    for (const point of items) {
      while (
        result.length >= 2 &&
        cross(result[result.length - 2], result[result.length - 1], point) <= 0
      ) {
        result.pop();
      }
      result.push(point);
    }
    return result;
  };

  const lower = half(sorted);
  const upper = half([...sorted].reverse());
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

export function getSquareBrushPolygons(
  points: TerrainPoint[],
  radius: number,
): TerrainPoint[][] {
  if (points.length === 0) return [];
  if (points.length === 1) return [squareCorners(points[0], radius)];

  return points.slice(1).map((point, index) =>
    convexHull([
      ...squareCorners(points[index], radius),
      ...squareCorners(point, radius),
    ]),
  );
}
