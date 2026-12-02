import type { MEPDevice, MEPRun } from '../model/types';
import type { Point2D } from '../model/types';

export interface MEPCoordinationIssue {
  code: 'MEP_RUN_CROSSING' | 'MEP_DEVICE_OVERLAP' | 'MEP_DEVICE_RUN_CLEARANCE';
  elementId: string;
  relatedId: string;
  message: string;
}

/** Rotated rectangular plan envelope for an equipment device. */
export function mepDeviceFootprint(device: MEPDevice): Point2D[] {
  const w=device.width/2, d=device.depth/2, cosine=Math.cos(device.rotation), sine=Math.sin(device.rotation);
  const local:Point2D[]=[{x:-w,y:-d},{x:w,y:-d},{x:w,y:d},{x:-w,y:d}];
  return local.map(point=>({x:device.position.x+point.x*cosine-point.y*sine,y:device.position.y+point.x*sine+point.y*cosine}));
}

export function mepRunLength(run: MEPRun): number {
  return Math.hypot(run.end.x - run.start.x, run.end.y - run.start.y);
}

/** Plan footprint of a straight service run. For circular pipes the diameter is preferred. */
export function mepRunFootprint(run: MEPRun): Point2D[] {
  const dx = run.end.x - run.start.x, dy = run.end.y - run.start.y;
  const length = Math.hypot(dx, dy);
  const width = run.kind === 'pipe' && run.diameter ? run.diameter : run.width;
  if (!Number.isFinite(length) || length <= 1e-8 || !Number.isFinite(width) || width <= 0) {
    throw new Error('MEP run footprint requires distinct endpoints and a positive width.');
  }
  const nx = -dy / length * width / 2, ny = dx / length * width / 2;
  return [
    { x: run.start.x + nx, y: run.start.y + ny },
    { x: run.end.x + nx, y: run.end.y + ny },
    { x: run.end.x - nx, y: run.end.y - ny },
    { x: run.start.x - nx, y: run.start.y - ny }
  ];
}

function pointSegmentDistance(p: Point2D, a: Point2D, b: Point2D): number {
  const dx = b.x - a.x, dy = b.y - a.y, length2 = dx * dx + dy * dy;
  if (length2 < 1e-12) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function orientation(a: Point2D, b: Point2D, c: Point2D): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function onSegment(a:Point2D,b:Point2D,p:Point2D,epsilon=1e-9):boolean{
  return p.x>=Math.min(a.x,b.x)-epsilon&&p.x<=Math.max(a.x,b.x)+epsilon&&
    p.y>=Math.min(a.y,b.y)-epsilon&&p.y<=Math.max(a.y,b.y)+epsilon;
}

function segmentsIntersect(a: Point2D, b: Point2D, c: Point2D, d: Point2D): boolean {
  const abC=orientation(a,b,c),abD=orientation(a,b,d),cdA=orientation(c,d,a),cdB=orientation(c,d,b);
  if (((abC>1e-9&&abD< -1e-9)||(abC< -1e-9&&abD>1e-9)) &&
      ((cdA>1e-9&&cdB< -1e-9)||(cdA< -1e-9&&cdB>1e-9))) return true;
  return (Math.abs(abC)<=1e-9&&onSegment(a,b,c)) ||
    (Math.abs(abD)<=1e-9&&onSegment(a,b,d)) ||
    (Math.abs(cdA)<=1e-9&&onSegment(c,d,a)) ||
    (Math.abs(cdB)<=1e-9&&onSegment(c,d,b));
}

function segmentDistance(a: Point2D, b: Point2D, c: Point2D, d: Point2D): number {
  if (segmentsIntersect(a, b, c, d)) return 0;
  return Math.min(pointSegmentDistance(a, c, d), pointSegmentDistance(b, c, d),
    pointSegmentDistance(c, a, b), pointSegmentDistance(d, a, b));
}

/**
 * Advisory 2D/vertical-envelope coordination screen. It reports likely clashes,
 * not pressure-drop, thermal, fire-code, electrical or installation compliance.
 * Rotated equipment is conservatively represented by its plan bounding radius.
 */
export function checkMEPCoordination(
  devices: MEPDevice[],
  runs: MEPRun[],
  minimumClearance = 0.05
): MEPCoordinationIssue[] {
  if (!Number.isFinite(minimumClearance) || minimumClearance < 0) {
    throw new Error('MEP coordination clearance must be finite and non-negative.');
  }
  const issues: MEPCoordinationIssue[] = [];
  for (let i = 0; i < runs.length; i++) {
    const a = runs[i], aWidth = a.kind === 'pipe' && a.diameter ? a.diameter : Math.max(a.width, a.height);
    for (let j = i + 1; j < runs.length; j++) {
      const b = runs[j];
      if (a.levelId !== b.levelId) continue;
      const bWidth = b.kind === 'pipe' && b.diameter ? b.diameter : Math.max(b.width, b.height);
      const verticalOverlap = a.elevation < b.elevation + b.height + minimumClearance &&
        b.elevation < a.elevation + a.height + minimumClearance;
      if (verticalOverlap && segmentDistance(a.start, a.end, b.start, b.end) <
        (aWidth + bWidth) / 2 + minimumClearance) {
        issues.push({ code: 'MEP_RUN_CROSSING', elementId: a.id, relatedId: b.id,
          message: 'Service-run clearances overlap in plan and vertical envelope; review the crossing and add a coordinated offset.' });
      }
    }
  }
  for (const device of devices) {
    const radius = Math.hypot(device.width, device.depth) / 2;
    const deviceBottom = device.elevation, deviceTop = device.elevation + device.height;
    for (const run of runs) {
      if (device.levelId !== run.levelId) continue;
      const runWidth = run.kind === 'pipe' && run.diameter ? run.diameter : Math.max(run.width, run.height);
      const verticalOverlap = deviceBottom < run.elevation + run.height + minimumClearance &&
        run.elevation < deviceTop + minimumClearance;
      if (verticalOverlap && pointSegmentDistance(device.position, run.start, run.end) <
        radius + runWidth / 2 + minimumClearance) {
        issues.push({ code: 'MEP_DEVICE_RUN_CLEARANCE', elementId: device.id, relatedId: run.id,
          message: 'Equipment envelope conflicts with a service run; check access and maintenance clearance.' });
      }
    }
  }
  for (let i = 0; i < devices.length; i++) for (let j = i + 1; j < devices.length; j++) {
    const a = devices[i], b = devices[j];
    if (a.levelId !== b.levelId) continue;
    const verticalOverlap = a.elevation < b.elevation + b.height &&
      b.elevation < a.elevation + a.height;
    const distance = Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y);
    const threshold = Math.hypot(a.width, a.depth) / 2 + Math.hypot(b.width, b.depth) / 2 + minimumClearance;
    if (verticalOverlap && distance < threshold) {
      issues.push({ code: 'MEP_DEVICE_OVERLAP', elementId: a.id, relatedId: b.id,
        message: 'MEP equipment envelopes overlap; verify equipment separation and service access.' });
    }
  }
  return issues;
}

function csvCell(value: string | number | undefined): string {
  return '"' + String(value ?? '').replaceAll('"', '""') + '"';
}

/** Unified export with one row per MEP device or service run; lengths are stored in metres. */
export function mepScheduleCsv(devices: MEPDevice[], runs: MEPRun[]): string {
  const header = ['Element type', 'ID', 'Name', 'System', 'Kind', 'Storey ID', 'X / Start X (m)',
    'Y / Start Y (m)', 'End X (m)', 'End Y (m)', 'Elevation (m)', 'Length (m)',
    'Width (m)', 'Depth / Height (m)', 'Diameter (m)', 'Flow rate', 'Electrical load'];
  const rows: (string | number | undefined)[][] = [
    header,
    ...devices.map(device => ['Device', device.id, device.name, device.system, device.kind, device.levelId,
      device.position.x, device.position.y, '', '', device.elevation, '', device.width, device.depth, '',
      device.flowRate, device.electricalLoad]),
    ...runs.map(run => ['Run', run.id, run.name, run.system, run.kind, run.levelId,
      run.start.x, run.start.y, run.end.x, run.end.y, run.elevation, mepRunLength(run),
      run.width, run.height, run.diameter, '', ''])
  ];
  return rows.map(row => row.map(csvCell).join(',')).join('\n');
}
