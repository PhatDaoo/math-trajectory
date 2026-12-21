import type {
  CannonTarget,
  HitEvent,
  SamplePoint,
  StopReason,
  TargetState,
  TrajectoryOrigin,
  TrajectoryResult,
  WallDef,
} from './types';

export interface SimulationBounds {
  xMin?: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

export interface TrajectoryOptions {
  bounds?: SimulationBounds;
  origin?: TrajectoryOrigin;
  enemyCannon?: CannonTarget | null;
}

const ORIGIN_TOLERANCE = 0.35;
const DISCONTINUITY_JUMP = 3.0;

/**
 * Closest point parameter t in [0, 1] on segment AB to circle center C,
 * returning intersection point if distance <= radius.
 */
function segmentCircleIntersection(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  r: number,
): { t: number; x: number; y: number } | null {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-12) {
    const dSq = (ax - cx) ** 2 + (ay - cy) ** 2;
    return dSq <= r * r ? { t: 0, x: ax, y: ay } : null;
  }
  const t = Math.max(0, Math.min(1, ((cx - ax) * dx + (cy - ay) * dy) / lenSq));
  const px = ax + t * dx;
  const py = ay + t * dy;
  const distSq = (px - cx) ** 2 + (py - cy) ** 2;
  if (distSq <= r * r) {
    return { t, x: px, y: py };
  }
  return null;
}

/**
 * Liang-Barsky segment vs AABB intersection.
 * Returns smallest t in [0, 1] where segment AB enters wall rectangle.
 */
function segmentRectIntersection(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  wall: WallDef,
): { t: number; x: number; y: number } | null {
  const minX = wall.x;
  const maxX = wall.x + wall.width;
  const minY = wall.y;
  const maxY = wall.y + wall.height;

  const dx = bx - ax;
  const dy = by - ay;

  let t0 = 0;
  let t1 = 1;

  const checks: [number, number][] = [
    [-dx, ax - minX],
    [dx, maxX - ax],
    [-dy, ay - minY],
    [dy, maxY - ay],
  ];

  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-12) {
      if (q < 0) return null;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return null;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return null;
        if (r < t1) t1 = r;
      }
    }
  }

  return { t: t0, x: ax + t0 * dx, y: ay + t0 * dy };
}

export function computeTrajectory(
  evaluate: (x: number) => number,
  targets: TargetState[],
  walls: WallDef[],
  maxArcLength: number,
  boundsOrOptions: SimulationBounds | TrajectoryOptions = { xMax: 10.2, yMin: -4.6, yMax: 4.6 },
): TrajectoryResult {
  const isOptions =
    'origin' in boundsOrOptions || 'bounds' in boundsOrOptions || 'enemyCannon' in boundsOrOptions;
  const bounds: SimulationBounds = isOptions
    ? (boundsOrOptions as TrajectoryOptions).bounds ?? { xMin: -6.4, xMax: 10.2, yMin: -4.6, yMax: 4.6 }
    : (boundsOrOptions as SimulationBounds);
  const origin: TrajectoryOrigin = isOptions
    ? (boundsOrOptions as TrajectoryOptions).origin ?? { x: 0, y: 0, direction: 1 }
    : { x: 0, y: 0, direction: 1 };
  const enemyCannon: CannonTarget | null = isOptions
    ? (boundsOrOptions as TrajectoryOptions).enemyCannon ?? null
    : null;

  const xMinBound = bounds.xMin ?? -1.2;

  // Check f(0) in local forward distance u = 0
  let originY = evaluate(0);
  if (!Number.isFinite(originY)) {
    originY = evaluate(1e-5);
  }

  if (!Number.isFinite(originY)) {
    return {
      valid: false,
      originY: null,
      originError: 'Hàm số không xác định tại vị trí pháo (x = 0)',
      points: [],
      totalArcLength: 0,
      maxArcLength,
      stopReason: 'invalid-origin',
      wallHitPoint: null,
      hits: [],
      enemyHit: null,
    };
  }

  if (Math.abs(originY) > ORIGIN_TOLERANCE) {
    const rounded = Math.round(originY * 100) / 100;
    const suggestion = rounded > 0 ? `- ${rounded}` : `+ ${Math.abs(rounded)}`;
    return {
      valid: false,
      originY,
      originError: `Đồ thị phải đi qua gốc pháo (hiện tại f(0) = ${rounded}, thử thêm "${suggestion}")`,
      points: [],
      totalArcLength: 0,
      maxArcLength,
      stopReason: 'invalid-origin',
      wallHitPoint: null,
      hits: [],
      enemyHit: null,
    };
  }

  const startWorldX = origin.x;
  const startWorldY = origin.y + originY;

  const points: SamplePoint[] = [{ x: startWorldX, y: startWorldY, arcLength: 0 }];
  const hits: HitEvent[] = [];
  const hitTargetIds = new Set<string>();
  const activeTargets = targets.filter((t) => t.hp > 0);

  let currU = 0; // local forward distance from cannon (>= 0)
  let currX = startWorldX;
  let currY = startWorldY;
  let totalArc = 0;
  let stopReason: StopReason = 'bounds';
  let wallHitPoint: { x: number; y: number } | null = null;
  let enemyHit: { x: number; y: number; arcLength: number } | null = null;

  const maxU =
    origin.direction === 1
      ? Math.max(0, bounds.xMax - origin.x)
      : Math.max(0, origin.x - xMinBound);

  const baseDu = 0.025;
  const maxStepArc = 0.06;
  const maxIterations = 6000;

  for (let iter = 0; iter < maxIterations && currU < maxU; iter++) {
    let du = Math.min(baseDu, maxU - currU);
    let nextU = currU + du;
    let nextLocalY = evaluate(nextU);

    if (!Number.isFinite(nextLocalY)) {
      stopReason = 'discontinuity';
      break;
    }

    let nextX = origin.x + origin.direction * nextU;
    let nextY = origin.y + nextLocalY;

    // Subdivide steep slopes so fast curves stay smooth and never tunnel through walls/targets
    let segLen = Math.hypot(nextX - currX, nextY - currY);
    if (segLen > maxStepArc && du > 0.002) {
      const sub = Math.min(12, Math.ceil(segLen / maxStepArc));
      du = du / sub;
      nextU = currU + du;
      nextLocalY = evaluate(nextU);
      if (!Number.isFinite(nextLocalY)) {
        stopReason = 'discontinuity';
        break;
      }
      nextX = origin.x + origin.direction * nextU;
      nextY = origin.y + nextLocalY;
      segLen = Math.hypot(nextX - currX, nextY - currY);
    }

    if (Math.abs(nextY - currY) > DISCONTINUITY_JUMP) {
      stopReason = 'discontinuity';
      break;
    }

    // Clamp segment if it would exceed arc-length budget
    let reachedArcLimit = false;
    if (totalArc + segLen >= maxArcLength) {
      const ratio = (maxArcLength - totalArc) / Math.max(segLen, 1e-9);
      nextU = currU + du * ratio;
      nextX = currX + (nextX - currX) * ratio;
      nextY = currY + (nextY - currY) * ratio;
      segLen = maxArcLength - totalArc;
      reachedArcLimit = true;
    }

    // Check wall collisions first
    let closestWall: { t: number; x: number; y: number } | null = null;
    for (const wall of walls) {
      const hit = segmentRectIntersection(currX, currY, nextX, nextY, wall);
      if (hit && (!closestWall || hit.t < closestWall.t)) {
        closestWall = hit;
      }
    }

    // Check enemy cannon hit (if closer than wall)
    let enemyHitSeg: { t: number; x: number; y: number } | null = null;
    if (enemyCannon) {
      const hit = segmentCircleIntersection(
        currX,
        currY,
        nextX,
        nextY,
        enemyCannon.x,
        enemyCannon.y,
        enemyCannon.radius,
      );
      if (hit && (!closestWall || hit.t <= closestWall.t)) {
        enemyHitSeg = hit;
      }
    }

    let endX = nextX;
    let endY = nextY;
    let actualSegLen = segLen;

    if (enemyHitSeg) {
      endX = enemyHitSeg.x;
      endY = enemyHitSeg.y;
      actualSegLen = segLen * enemyHitSeg.t;
    } else if (closestWall) {
      endX = closestWall.x;
      endY = closestWall.y;
      actualSegLen = segLen * closestWall.t;
    }

    // Check target hits along the surviving segment [curr -> end]
    for (const target of activeTargets) {
      if (hitTargetIds.has(target.id)) continue;
      const hit = segmentCircleIntersection(
        currX,
        currY,
        endX,
        endY,
        target.x,
        target.y,
        target.radius,
      );
      if (hit) {
        hitTargetIds.add(target.id);
        hits.push({
          targetId: target.id,
          x: hit.x,
          y: hit.y,
          arcLength: totalArc + actualSegLen * hit.t,
        });
      }
    }

    totalArc += actualSegLen;
    points.push({ x: endX, y: endY, arcLength: totalArc });

    if (enemyHitSeg) {
      stopReason = 'enemy-cannon';
      enemyHit = { x: endX, y: endY, arcLength: totalArc };
      break;
    }

    if (closestWall) {
      stopReason = 'wall';
      wallHitPoint = { x: endX, y: endY };
      break;
    }

    if (reachedArcLimit) {
      stopReason = 'arc-limit';
      break;
    }

    if (endY < bounds.yMin || endY > bounds.yMax) {
      stopReason = 'bounds';
      break;
    }

    currU = nextU;
    currX = endX;
    currY = endY;
  }

  return {
    valid: true,
    originY,
    originError: null,
    points,
    totalArcLength: totalArc,
    maxArcLength,
    stopReason,
    wallHitPoint,
    hits,
    enemyHit,
  };
}

/**
 * Sample a point along the trajectory polyline at a given arcLength `s`.
 */
export function sampleAtArcLength(points: SamplePoint[], s: number): SamplePoint {
  if (points.length === 0) return { x: 0, y: 0, arcLength: 0 };
  if (s <= 0) return points[0];
  const last = points[points.length - 1];
  if (s >= last.arcLength) return last;

  let lo = 0;
  let hi = points.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (points[mid].arcLength <= s) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const a = points[lo];
  const b = points[hi];
  const span = Math.max(b.arcLength - a.arcLength, 1e-9);
  const t = (s - a.arcLength) / span;
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    arcLength: s,
  };
}
