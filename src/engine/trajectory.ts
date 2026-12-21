import type {
  HitEvent,
  SamplePoint,
  StopReason,
  TargetState,
  TrajectoryResult,
  WallDef,
} from './types';

export interface SimulationBounds {
  xMax: number;
  yMin: number;
  yMax: number;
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
  bounds: SimulationBounds = { xMax: 10.2, yMin: -4.6, yMax: 4.6 },
): TrajectoryResult {
  // Check f(0) (fallback to tiny epsilon for functions like sqrt(x) or sin(x)/x)
  let originY = evaluate(0);
  if (!Number.isFinite(originY)) {
    originY = evaluate(1e-5);
  }

  if (!Number.isFinite(originY)) {
    return {
      valid: false,
      originY: null,
      originError: 'Hàm số không xác định tại gốc tọa độ x = 0',
      points: [],
      totalArcLength: 0,
      maxArcLength,
      stopReason: 'invalid-origin',
      wallHitPoint: null,
      hits: [],
    };
  }

  if (Math.abs(originY) > ORIGIN_TOLERANCE) {
    const rounded = Math.round(originY * 100) / 100;
    const suggestion = rounded > 0 ? `- ${rounded}` : `+ ${Math.abs(rounded)}`;
    return {
      valid: false,
      originY,
      originError: `Đồ thị phải đi qua gốc O(0, 0) (hiện tại f(0) = ${rounded}, thử thêm "${suggestion}")`,
      points: [],
      totalArcLength: 0,
      maxArcLength,
      stopReason: 'invalid-origin',
      wallHitPoint: null,
      hits: [],
    };
  }

  const points: SamplePoint[] = [{ x: 0, y: originY, arcLength: 0 }];
  const hits: HitEvent[] = [];
  const hitTargetIds = new Set<string>();
  const activeTargets = targets.filter((t) => t.hp > 0);

  let currX = 0;
  let currY = originY;
  let totalArc = 0;
  let stopReason: StopReason = 'bounds';
  let wallHitPoint: { x: number; y: number } | null = null;

  const baseDx = 0.025;
  const maxStepArc = 0.06;
  const maxIterations = 6000;

  for (let iter = 0; iter < maxIterations && currX < bounds.xMax; iter++) {
    let dx = Math.min(baseDx, bounds.xMax - currX);
    let nextX = currX + dx;
    let nextY = evaluate(nextX);

    if (!Number.isFinite(nextY)) {
      stopReason = 'discontinuity';
      break;
    }

    // Subdivide steep slopes so fast curves stay smooth and never tunnel through walls/targets
    let segLen = Math.hypot(dx, nextY - currY);
    if (segLen > maxStepArc && dx > 0.002) {
      const sub = Math.min(12, Math.ceil(segLen / maxStepArc));
      dx = dx / sub;
      nextX = currX + dx;
      nextY = evaluate(nextX);
      if (!Number.isFinite(nextY)) {
        stopReason = 'discontinuity';
        break;
      }
      segLen = Math.hypot(dx, nextY - currY);
    }

    if (Math.abs(nextY - currY) > DISCONTINUITY_JUMP) {
      stopReason = 'discontinuity';
      break;
    }

    // Clamp segment if it would exceed arc-length budget
    let reachedArcLimit = false;
    if (totalArc + segLen >= maxArcLength) {
      const ratio = (maxArcLength - totalArc) / Math.max(segLen, 1e-9);
      nextX = currX + dx * ratio;
      nextY = currY + (nextY - currY) * ratio;
      segLen = maxArcLength - totalArc;
      reachedArcLimit = true;
    }

    // Check wall collisions first — closest wall hit terminates trajectory
    let closestWall: { t: number; x: number; y: number } | null = null;
    for (const wall of walls) {
      const hit = segmentRectIntersection(currX, currY, nextX, nextY, wall);
      if (hit && (!closestWall || hit.t < closestWall.t)) {
        closestWall = hit;
      }
    }

    const endX = closestWall ? closestWall.x : nextX;
    const endY = closestWall ? closestWall.y : nextY;
    const actualSegLen = closestWall ? segLen * closestWall.t : segLen;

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
