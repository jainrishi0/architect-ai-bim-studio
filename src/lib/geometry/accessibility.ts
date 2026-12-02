import type { Opening, Project, Ramp, Stair, Point2D } from '../model/types';
import type { CirculationRouteResult, CirculationObstacle } from './circulation';
import { routeCirculation } from './circulation';

export interface AccessibilityRuleSet {
  /** All length values use the project's canonical metre units. Supply rules for the jurisdiction and project use. */
  minimumDoorClearWidth: number;
  minimumRouteClearWidth: number;
  minimumTreadDepth: number;
  maximumRiserHeight: number;
  maximumRampSlope: number;
  maximumRampRiseBetweenLandings: number;
  turningCircleDiameter: number;
}
export interface AccessibilityIssue {
  code: string;
  elementId?: string;
  severity: 'warning' | 'error';
  message: string;
}
export interface TurningSpaceResult { fits: boolean; requiredRadius: number; nearestBoundaryClearance: number; nearestObstacleClearance: number; }

function validateRules(rules: AccessibilityRuleSet): void {
  const values = Object.values(rules);
  if (!values.every(Number.isFinite) || values.some((value) => value <= 0)) {
    throw new Error('Accessibility rule values must be positive finite numbers in metres, except maximumRampSlope which is a positive ratio.');
  }
}
function pointSegmentDistance(p: Point2D, a: Point2D, b: Point2D): number {
  const dx = b.x - a.x, dy = b.y - a.y, length2 = dx * dx + dy * dy;
  if (length2 < 1e-12) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}
function inside(point: Point2D, polygon: Point2D[]): boolean {
  let result = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i], b = polygon[j];
    if ((a.y > point.y) !== (b.y > point.y) && point.x < (b.x - a.x) * (point.y - a.y) / (b.y - a.y) + a.x) result = !result;
  }
  return result;
}
function edgeDistance(point: Point2D, polygon: Point2D[]): number {
  let minimum = Infinity;
  for (let i = 0; i < polygon.length; i++) minimum = Math.min(minimum,
    pointSegmentDistance(point, polygon[i], polygon[(i + 1) % polygon.length]));
  return minimum;
}

/** Tests a circular turning envelope against the room boundary and fixed obstacles. */
export function checkTurningSpace(center: Point2D, boundary: Point2D[], obstacles: CirculationObstacle[],
  diameter: number): TurningSpaceResult {
  if (![center.x, center.y, diameter].every(Number.isFinite) || diameter <= 0 || boundary.length < 3) {
    throw new Error('Turning space needs a finite centre, positive diameter and a closed room boundary.');
  }
  const radius = diameter / 2;
  const nearestBoundaryClearance = edgeDistance(center, boundary);
  let nearestObstacleClearance = Infinity;
  for (const obstacle of obstacles) {
    if (obstacle.polygon.length < 3) continue;
    const distance = edgeDistance(center, obstacle.polygon);
    nearestObstacleClearance = Math.min(nearestObstacleClearance, inside(center, obstacle.polygon) ? 0 : distance);
  }
  const fits = inside(center, boundary) && nearestBoundaryClearance + 1e-7 >= radius &&
    nearestObstacleClearance + 1e-7 >= radius;
  return { fits, requiredRadius: radius, nearestBoundaryClearance, nearestObstacleClearance };
}

/** Checks a routed path against the project-specific minimum clear width. */
export function checkAccessibleRoute(route: CirculationRouteResult, rules: AccessibilityRuleSet): AccessibilityIssue[] {
  validateRules(rules);
  if (route.status !== 'routed') return [{ code: 'ACCESS_ROUTE_BLOCKED', severity: 'error', message: 'No continuous route was found for the required clear width.' }];
  if (route.clearWidth + 1e-7 < rules.minimumRouteClearWidth) return [{
    code: 'ACCESS_ROUTE_TOO_NARROW', severity: 'warning',
    message: 'Route clear width is below the configured accessibility profile.'
  }];
  return [];
}

/**
 * Configurable model-level screening. This does not select legal defaults: callers
 * must supply the applicable authority, occupancy and project criteria.
 */
export function evaluateProjectAccessibility(project: Project, rules: AccessibilityRuleSet): AccessibilityIssue[] {
  validateRules(rules);
  const issues: AccessibilityIssue[] = [];
  const doors: Opening[] = project.openings.filter((opening) => opening.kind === 'door');
  for (const door of doors) if (door.width + 1e-7 < rules.minimumDoorClearWidth) issues.push({
    code: 'ACCESS_DOOR_CLEAR_WIDTH', severity: 'warning', elementId: door.id,
    message: 'Door nominal width is below the configured minimum clear width; verify leaf, frame and hardware deductions.'
  });
  const stairs: Stair[] = project.stairs ?? [];
  for (const stair of stairs) {
    const riser = stair.rise / Math.max(1, stair.risers);
    const tread = stair.run / Math.max(1, stair.risers);
    if (riser > rules.maximumRiserHeight + 1e-7) issues.push({
      code: 'ACCESS_STAIR_RISER', severity: 'warning', elementId: stair.id,
      message: 'Calculated stair riser exceeds the configured maximum.'
    });
    if (tread + 1e-7 < rules.minimumTreadDepth) issues.push({
      code: 'ACCESS_STAIR_TREAD', severity: 'warning', elementId: stair.id,
      message: 'Calculated stair going is below the configured minimum.'
    });
  }
  const ramps: Ramp[] = project.ramps ?? [];
  for (const ramp of ramps) {
    const slope = ramp.run > 0 ? ramp.rise / ramp.run : Infinity;
    if (slope > rules.maximumRampSlope + 1e-7) issues.push({
      code: 'ACCESS_RAMP_SLOPE', severity: 'warning', elementId: ramp.id,
      message: 'Ramp slope exceeds the configured maximum ratio.'
    });
    if (ramp.rise > rules.maximumRampRiseBetweenLandings + 1e-7) issues.push({
      code: 'ACCESS_RAMP_LANDING_INTERVAL', severity: 'warning', elementId: ramp.id,
      message: 'Ramp rise exceeds the configured maximum rise between landings; add and verify an intermediate landing.'
    });
  }
  return issues;
}

export function planAccessibleRoute(options: Parameters<typeof routeCirculation>[0], rules: AccessibilityRuleSet): {
  route: CirculationRouteResult; issues: AccessibilityIssue[];
} {
  validateRules(rules);
  const route = routeCirculation({ ...options, clearWidth: Math.max(options.clearWidth, rules.minimumRouteClearWidth) });
  return { route, issues: checkAccessibleRoute(route, rules) };
}
