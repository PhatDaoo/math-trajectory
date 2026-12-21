import { describe, expect, it } from 'vitest';
import { DEFAULT_TARGET_RADIUS } from '../../data/levels';
import { parseMathExpression } from '../mathParser';
import { computeTrajectory } from '../trajectory';
import type { TargetState } from '../types';
import { computeBotShot } from '../versusAI';
import { P1_CANNON, P2_CANNON, VERSUS_ARENAS, VERSUS_BOUNDS } from '../versusArena';
import { getDefaultCardParams, VERSUS_CARDS } from '../versusCards';

describe('Versus mode engine', () => {
  it('supports two-way trajectories from P1 (left->right) and P2 (right->left)', () => {
    const parsed = parseMathExpression('-0.1*x^2 + 1.04*x');
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    // P1 at (-5.2, 0) shooting right (+1) should hit P2 at (+5.2, 0) (distance = 10.4)
    const p1Shot = computeTrajectory(parsed.evaluate, [], [], 18, {
      bounds: VERSUS_BOUNDS,
      origin: P1_CANNON,
      enemyCannon: P2_CANNON,
    });
    expect(p1Shot.valid).toBe(true);
    expect(p1Shot.enemyHit).not.toBeNull();
    expect(p1Shot.stopReason).toBe('enemy-cannon');

    // P2 at (+5.2, 0) shooting left (-1) with the EXACT same intuitive formula hits P1!
    const p2Shot = computeTrajectory(parsed.evaluate, [], [], 18, {
      bounds: VERSUS_BOUNDS,
      origin: P2_CANNON,
      enemyCannon: P1_CANNON,
    });
    expect(p2Shot.valid).toBe(true);
    expect(p2Shot.enemyHit).not.toBeNull();
    expect(p2Shot.stopReason).toBe('enemy-cannon');
  });

  it('generates valid parseable expressions and LaTeX for all 4 Versus cards', () => {
    for (const card of VERSUS_CARDS) {
      const defaults = getDefaultCardParams(card.id);
      const expr = card.buildExpression(defaults);
      const latex = card.buildLatex(defaults);
      const parsedExpr = parseMathExpression(expr);
      const parsedLatex = parseMathExpression(latex);
      expect(parsedExpr.ok, `Card ${card.id} expr failed: ${expr}`).toBe(true);
      expect(parsedLatex.ok, `Card ${card.id} latex failed: ${latex}`).toBe(true);
      if (parsedExpr.ok && parsedLatex.ok) {
        expect(parsedExpr.evaluate(3)).toBeCloseTo(parsedLatex.evaluate(3), 4);
      }
    }
  });

  it('Bot AI finds valid shots quickly across all 4 arenas and 3 difficulties', () => {
    const difficulties = ['bot-easy', 'bot-medium', 'bot-hard'] as const;
    for (const arena of VERSUS_ARENAS) {
      const targets: TargetState[] = arena.targets.map((t) => ({
        ...t,
        radius: DEFAULT_TARGET_RADIUS,
        maxHp: t.hp,
        hitFlash: 0,
      }));
      for (const diff of difficulties) {
        const start = performance.now();
        const decision = computeBotShot(
          diff,
          'duel',
          P2_CANNON,
          P1_CANNON,
          targets,
          arena.walls,
          arena.baseArcLength,
        );
        const elapsed = performance.now() - start;
        expect(elapsed).toBeLessThan(200);
        const parsed = parseMathExpression(decision.expression);
        expect(parsed.ok).toBe(true);
      }
    }
  });
});
