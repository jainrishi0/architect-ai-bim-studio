import type { Point2D, Wall } from '../model/types';

export interface DetectedRoom {
  id: string;
  polygon: Point2D[];
  area: number;
  perimeter: number;
  levelId: string;
}

const KEY_PRECISION = 3;
const pointKey = (p: Point2D) => `${p.x.toFixed(KEY_PRECISION)},${p.y.toFixed(KEY_PRECISION)}`;
const cross = (a: Point2D, b: Point2D, c: Point2D) =>
  (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

function signedArea(points: Point2D[]): number {
  return points.reduce((sum, p, i) => {
    const next = points[(i + 1) % points.length];
    return sum + p.x * next.y - next.x * p.y;
  }, 0) / 2;
}

function canonicalCycle(keys: string[]): string {
  const rotations = (arr: string[]) => arr.map((_, i) => [...arr.slice(i), ...arr.slice(0, i)].join('|'));
  const forward = rotations(keys);
  const reverse = rotations([...keys].reverse());
  return [...forward, ...reverse].sort()[0];
}

/** Finds enclosed, simple wall-loop rooms. Coordinates are metres; endpoints within 1 mm are joined. */
export function detectRooms(walls: Wall[], minimumArea = 1): DetectedRoom[] {
  const graph = new Map<string, { point: Point2D; neighbors: Set<string> }>();
  const edges = new Set<string>();
  const wallByEdge = new Map<string, Wall>();
  for (const wall of walls) {
    if (wall.start.x === wall.end.x && wall.start.y === wall.end.y) continue;
    const a = pointKey(wall.start), b = pointKey(wall.end);
    if (a === b) continue;
    if (!graph.has(a)) graph.set(a, { point: { x: Number(a.split(',')[0]), y: Number(a.split(',')[1]) }, neighbors: new Set() });
    if (!graph.has(b)) graph.set(b, { point: { x: Number(b.split(',')[0]), y: Number(b.split(',')[1]) }, neighbors: new Set() });
    graph.get(a)!.neighbors.add(b); graph.get(b)!.neighbors.add(a);
    const edge = [a, b].sort().join('~');
    edges.add(edge); wallByEdge.set(edge, wall);
  }

  const found = new Map<string, DetectedRoom>();
  const maxNodes = 80;
  for (const [start] of graph) {
    const walk = (current: string, path: string[]) => {
      if (path.length > maxNodes) return;
      for (const next of graph.get(current)!.neighbors) {
        if (next === start && path.length >= 3) {
          const cycle = [...path];
          const signature = canonicalCycle(cycle);
          if (found.has(signature)) continue;
          const polygon = cycle.map(k => graph.get(k)!.point);
          // Exclude loops with crossing/non-simple edges.
          let simple = true;
          for (let i = 0; i < polygon.length && simple; i++) {
            for (let j = i + 1; j < polygon.length; j++) {
              if (j === i || j === i + 1 || (i === 0 && j === polygon.length - 1)) continue;
              if (Math.abs(cross(polygon[i], polygon[(i + 1) % polygon.length], polygon[j])) < 1e-8) {
                // Collinear non-adjacent edges are not accepted as a reliable room boundary.
                simple = false; break;
              }
            }
          }
          const area = Math.abs(signedArea(polygon));
          if (!simple || area < minimumArea) continue;
          const perimeter = polygon.reduce((sum, p, i) => sum + Math.hypot(polygon[(i + 1) % polygon.length].x-p.x, polygon[(i + 1) % polygon.length].y-p.y), 0);
          const boundaryWalls = cycle.map((k, i) => wallByEdge.get([k, cycle[(i + 1) % cycle.length]].sort().join('~'))).filter(Boolean) as Wall[];
          const levels = [...new Set(boundaryWalls.map(w => w.levelId))];
          if (levels.length !== 1) continue;
          found.set(signature, { id: `room-${signature.split('|').join('_')}`, polygon, area, perimeter, levelId: levels[0] });
          continue;
        }
        if (path.includes(next)) continue;
        // Restrict traversal to a consistent orientation to reduce duplicate work.
        if (next < start) continue;
        walk(next, [...path, next]);
      }
    };
    walk(start, [start]);
  }
  return [...found.values()].sort((a, b) => a.area - b.area);
}
