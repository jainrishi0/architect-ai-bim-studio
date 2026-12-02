import type { Point2D } from '../model/types';

export interface CirculationObstacle { id: string; polygon: Point2D[]; }
export interface CirculationRouteOptions {
  start: Point2D;
  end: Point2D;
  obstacles?: CirculationObstacle[];
  boundary?: Point2D[];
  /** Doorway spans on the boundary where the circulation centreline may cross. */
  boundaryGates?: { start:Point2D; end:Point2D }[];
  clearWidth: number;
  cellSize?: number;
  edgePadding?: number;
  maxCells?: number;
}
export interface CirculationRouteResult {
  status: 'routed' | 'blocked';
  points: Point2D[];
  length: number;
  clearWidth: number;
  visitedCells: number;
}

function distance(a: Point2D, b: Point2D): number { return Math.hypot(a.x - b.x, a.y - b.y); }
function pointSegmentDistance(p: Point2D, a: Point2D, b: Point2D): number {
  const dx = b.x - a.x, dy = b.y - a.y, length2 = dx * dx + dy * dy;
  if (length2 < 1e-12) return distance(p, a);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}
function insidePolygon(point: Point2D, polygon: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i], b = polygon[j];
    if ((a.y > point.y) !== (b.y > point.y) &&
      point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
function boundaryClearance(point:Point2D,boundary:Point2D[],gates:{start:Point2D;end:Point2D}[]=[]):number {
  let clearance=Infinity;
  for(let i=0;i<boundary.length;i++){
    const a=boundary[i],b=boundary[(i+1)%boundary.length],dx=b.x-a.x,dy=b.y-a.y,len2=dx*dx+dy*dy;
    if(len2<1e-12)continue;
    const spans:{start:number;end:number}[]=[];
    for(const gate of gates){
      if(pointSegmentDistance(gate.start,a,b)>.03||pointSegmentDistance(gate.end,a,b)>.03)continue;
      const t0=((gate.start.x-a.x)*dx+(gate.start.y-a.y)*dy)/len2;
      const t1=((gate.end.x-a.x)*dx+(gate.end.y-a.y)*dy)/len2;
      const start=Math.max(0,Math.min(t0,t1)),end=Math.min(1,Math.max(t0,t1));
      if(end>start+1e-8)spans.push({start,end});
    }
    spans.sort((x,y)=>x.start-y.start);
    const merged:{start:number;end:number}[]=[];
    for(const span of spans){const last=merged[merged.length-1];if(last&&span.start<=last.end+1e-8)last.end=Math.max(last.end,span.end);else merged.push({...span});}
    const segments:{start:number;end:number}[]=[];let cursor=0;
    for(const span of merged){if(span.start>cursor+1e-8)segments.push({start:cursor,end:span.start});cursor=Math.max(cursor,span.end);}
    if(cursor<1-1e-8)segments.push({start:cursor,end:1});
    for(const segment of segments){
      const p0={x:a.x+dx*segment.start,y:a.y+dy*segment.start};
      const p1={x:a.x+dx*segment.end,y:a.y+dy*segment.end};
      clearance=Math.min(clearance,pointSegmentDistance(point,p0,p1));
    }
  }
  return clearance;
}
function obstacleClearance(point: Point2D, polygon: Point2D[]): number {
  if (insidePolygon(point, polygon)) return 0;
  return boundaryClearance(point, polygon);
}
function simplify(points: Point2D[]): Point2D[] {
  if (points.length < 3) return points;
  const result: Point2D[] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const a = result[result.length - 1], b = points[i], c = points[i + 1];
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (Math.abs(cross) > 1e-7) result.push(b);
  }
  result.push(points[points.length - 1]);
  return result;
}

/**
 * Grid-based A* router for plan circulation. A route is only accepted where its
 * centreline can preserve clearWidth around polygon obstacles and inside an
 * optional room/zone boundary. It is a design check, not a statutory approval.
 */
export function routeCirculation(options: CirculationRouteOptions): CirculationRouteResult {
  const cell = options.cellSize ?? 0.1, padding = options.edgePadding ?? 0;
  const maxCells = options.maxCells ?? 160_000;
  const halfWidth = options.clearWidth / 2 + padding;
  if (![options.start.x, options.start.y, options.end.x, options.end.y, options.clearWidth, cell, padding].every(Number.isFinite) ||
      options.clearWidth <= 0 || cell <= 0 || padding < 0 || maxCells < 16) {
    throw new Error('Circulation route needs finite coordinates, positive clear width/cell size and non-negative padding.');
  }
  const obstacles = (options.obstacles ?? []).filter((item) => item.polygon.length >= 3);
  const boundary = options.boundary;
  if (boundary && boundary.length < 3) throw new Error('Circulation boundary needs at least three points.');

  const sourcePoints = [options.start, options.end, ...obstacles.flatMap((o) => o.polygon), ...(boundary ?? [])];
  const margin = Math.max(halfWidth + cell * 2, 0.5);
  const minX = (boundary ? Math.min(...boundary.map((p) => p.x)) : Math.min(...sourcePoints.map((p) => p.x))) - margin;
  const minY = (boundary ? Math.min(...boundary.map((p) => p.y)) : Math.min(...sourcePoints.map((p) => p.y))) - margin;
  const maxX = (boundary ? Math.max(...boundary.map((p) => p.x)) : Math.max(...sourcePoints.map((p) => p.x))) + margin;
  const maxY = (boundary ? Math.max(...boundary.map((p) => p.y)) : Math.max(...sourcePoints.map((p) => p.y))) + margin;
  const columns = Math.ceil((maxX - minX) / cell), rows = Math.ceil((maxY - minY) / cell);
  if (columns <= 0 || rows <= 0 || columns * rows > maxCells) throw new Error('Circulation grid exceeds the configured cell budget; increase cellSize or reduce the search area.');

  const pointAt = (x: number, y: number): Point2D => ({ x: minX + (x + 0.5) * cell, y: minY + (y + 0.5) * cell });
  const indexAt = (p: Point2D) => ({ x: Math.max(0, Math.min(columns - 1, Math.floor((p.x - minX) / cell))),
    y: Math.max(0, Math.min(rows - 1, Math.floor((p.y - minY) / cell))) });
  const blocked = (x: number, y: number): boolean => {
    const p = pointAt(x, y);
    if (boundary && (!insidePolygon(p, boundary) || boundaryClearance(p, boundary, options.boundaryGates) + 1e-7 < halfWidth)) return true;
    return obstacles.some((obstacle) => obstacleClearance(p, obstacle.polygon) + 1e-7 < halfWidth);
  };
  const start = indexAt(options.start), end = indexAt(options.end);
  if (blocked(start.x, start.y) || blocked(end.x, end.y)) {
    return { status: 'blocked', points: [], length: 0, clearWidth: options.clearWidth, visitedCells: 0 };
  }

  const key = (x: number, y: number) => y * columns + x;
  const startKey = key(start.x, start.y), endKey = key(end.x, end.y);
  const count = columns * rows;
  const g = new Float64Array(count); g.fill(Infinity); g[startKey] = 0;
  const parent = new Int32Array(count); parent.fill(-1);
  const closed = new Uint8Array(count);
  const heuristic = (x: number, y: number) => {
    const dx = Math.abs(end.x - x), dy = Math.abs(end.y - y);
    return cell * (Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy));
  };
  const open: { id: number; score: number }[] = [{ id: startKey, score: heuristic(start.x, start.y) }];
  const push = (item: { id: number; score: number }) => {
    open.push(item); let i = open.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (open[p].score <= item.score) break; open[i] = open[p]; i = p; }
    open[i] = item;
  };
  const pop = () => {
    const first = open[0], last = open.pop()!;
    if (open.length) { let i = 0; while (true) { let c = i * 2 + 1; if (c >= open.length) break; if (c + 1 < open.length && open[c + 1].score < open[c].score) c++; if (open[c].score >= last.score) break; open[i] = open[c]; i = c; } open[i] = last; }
    return first;
  };
  const directions = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]] as const;
  let visited = 0, found = false;
  while (open.length) {
    const current = pop(), x = current.id % columns, y = Math.floor(current.id / columns);
    if (closed[current.id]) continue;
    closed[current.id] = 1; visited++;
    if (current.id === endKey) { found = true; break; }
    for (const [dx, dy] of directions) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= columns || ny >= rows || blocked(nx, ny)) continue;
      if (dx !== 0 && dy !== 0 && (blocked(x + dx, y) || blocked(x, y + dy))) continue;
      const next = key(nx, ny); if (closed[next]) continue;
      const tentative = g[current.id] + cell * (dx !== 0 && dy !== 0 ? Math.SQRT2 : 1);
      if (tentative + 1e-9 >= g[next]) continue;
      g[next] = tentative; parent[next] = current.id; push({ id: next, score: tentative + heuristic(nx, ny) });
    }
  }
  if (!found) return { status: 'blocked', points: [], length: 0, clearWidth: options.clearWidth, visitedCells: visited };

  const gridPath: Point2D[] = [];
  for (let cursor = endKey; cursor !== -1; cursor = parent[cursor]) {
    gridPath.push(pointAt(cursor % columns, Math.floor(cursor / columns)));
    if (cursor === startKey) break;
  }
  gridPath.reverse();
  const simplified = simplify([options.start, ...gridPath.slice(1, -1), options.end]);
  let length = 0; for (let i = 1; i < simplified.length; i++) length += distance(simplified[i - 1], simplified[i]);
  return { status: 'routed', points: simplified, length, clearWidth: options.clearWidth, visitedCells: visited };
}
