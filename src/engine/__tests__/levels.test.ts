import { describe, expect, it } from 'vitest';
import { CAMPAIGN_LEVELS, DEFAULT_TARGET_RADIUS } from '../../data/levels';
import { parseMathExpression } from '../mathParser';
import { computeTrajectory } from '../trajectory';
import type { TargetState } from '../types';

describe('Campaign levels mathematical solvability', () => {
  for (const level of CAMPAIGN_LEVELS) {
    it(`Level ${level.id} (${level.title}) is cleared by its reference solution(s)`, () => {
      const targets: TargetState[] = level.targets.map((t) => ({
        ...t,
        radius: t.radius ?? DEFAULT_TARGET_RADIUS,
        maxHp: t.hp,
        hitFlash: 0,
      }));

      expect(level.referenceSolutions.length).toBeLessThanOrEqual(level.parShots);
      expect(level.parShots).toBeLessThanOrEqual(level.maxShots);

      for (const expr of level.referenceSolutions) {
        const parsed = parseMathExpression(expr);
        expect(parsed.ok, `Failed to parse "${expr}" in level ${level.id}`).toBe(true);
        if (!parsed.ok) return;

        const traj = computeTrajectory(parsed.evaluate, targets, level.walls, level.maxArcLength);
        expect(traj.valid, `Invalid origin for "${expr}" in level ${level.id}: ${traj.originError}`).toBe(true);
        expect(traj.stopReason, `Hit wall unexpectedly on "${expr}" in level ${level.id}`).not.toBe('wall');

        for (const hit of traj.hits) {
          const target = targets.find((t) => t.id === hit.targetId);
          if (target && target.hp > 0) {
            target.hp -= 1;
          }
        }
      }

      const remaining = targets.filter((t) => t.hp > 0);
      expect(remaining, `Level ${level.id} still has unhit targets: ${JSON.stringify(remaining)}`).toHaveLength(0);
    });
  }
});
