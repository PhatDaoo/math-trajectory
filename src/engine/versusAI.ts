import { parseMathExpression } from './mathParser';
import { computeTrajectory } from './trajectory';
import type {
  CannonTarget,
  FunctionCardId,
  TargetState,
  TrajectoryOrigin,
  VersusOpponent,
  VersusRuleset,
  WallDef,
} from './types';
import { VERSUS_BOUNDS } from './versusArena';
import { getCardById } from './versusCards';

export interface BotShotDecision {
  cardId: FunctionCardId;
  params: { a: number; b: number };
  expression: string;
  latex: string;
}

interface Candidate {
  cardId: FunctionCardId;
  a: number;
  b: number;
  score: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function roundToStep(v: number, step: number): number {
  return Math.round(v / step) * step;
}

/**
 * Fast, deterministic-budget AI solver (< 15ms) that searches candidate curves
 * across the 4 Versus cards and adds skill-appropriate parameter noise.
 */
export function computeBotShot(
  difficulty: Exclude<VersusOpponent, 'local'>,
  ruleset: VersusRuleset,
  origin: TrajectoryOrigin,
  enemyCannon: CannonTarget,
  targets: TargetState[],
  walls: WallDef[],
  maxArcLength: number,
): BotShotDecision {
  const activeTargets = targets.filter((t) => t.hp > 0);
  const candidates: Candidate[] = [];

  const evalCandidate = (cardId: FunctionCardId, a: number, b: number) => {
    const card = getCardById(cardId);
    const expr = card.buildExpression({ a, b });
    const parsed = parseMathExpression(expr);
    if (!parsed.ok) return;

    const traj = computeTrajectory(parsed.evaluate, activeTargets, walls, maxArcLength, {
      bounds: VERSUS_BOUNDS,
      origin,
      enemyCannon,
    });
    if (!traj.valid || traj.points.length < 2) return;

    let score = 0;

    // Reward enemy cannon hit heavily in duel, moderately in bounty
    if (traj.enemyHit) {
      score += ruleset === 'duel' ? 120 : 48;
    }

    // Reward collecting point targets
    for (const hit of traj.hits) {
      const t = activeTargets.find((item) => item.id === hit.targetId);
      const pts = t?.points ?? 1;
      score += ruleset === 'bounty' ? pts * 24 : pts * 10;
    }

    // Distance shaping toward enemy cannon when no direct hit
    if (!traj.enemyHit) {
      let minDist = Infinity;
      for (const pt of traj.points) {
        const d = Math.hypot(pt.x - enemyCannon.x, pt.y - enemyCannon.y);
        if (d < minDist) minDist = d;
      }
      score += Math.max(0, 12 - minDist * 2.2);
    }

    // Slight penalty for slamming into a wall early
    if (traj.stopReason === 'wall' && traj.totalArcLength < 5) {
      score -= 8;
    }

    candidates.push({ cardId, a, b, score });
  };

  // 1. Linear sweep (9 samples)
  for (let a = -0.4; a <= 0.41; a += 0.1) {
    evalCandidate('linear', Number(a.toFixed(2)), 0);
  }

  // 2. Parabola sweep (focused on enemy distance ~10.4 -> b ≈ -10.4*a)
  const aVals = [-0.18, -0.14, -0.11, -0.08, -0.05, 0.05, 0.08, 0.11, 0.14, 0.18];
  for (const a of aVals) {
    const idealB = -a * Math.abs(enemyCannon.x - origin.x);
    for (const offset of [-0.35, -0.15, 0, 0.15, 0.35]) {
      const b = clamp(Number((idealB + offset).toFixed(2)), -1.8, 1.8);
      evalCandidate('parabola', a, b);
    }
  }

  // 3. Sine wave sweep (for staggered walls)
  for (const A of [-2.4, -1.8, 1.8, 2.4]) {
    for (const b of [0.45, 0.6, 0.75, 0.9, 1.05]) {
      evalCandidate('sine', A, b);
    }
  }

  // 4. Abs V-shape sweep
  for (const a of [-0.6, -0.4, 0.4, 0.6]) {
    for (const h of [4.0, 5.2, 6.2]) {
      evalCandidate('abs', a, h);
    }
  }

  candidates.sort((x, y) => y.score - x.score);

  // Pick from top candidates depending on difficulty
  const poolSize = difficulty === 'bot-hard' ? 2 : difficulty === 'bot-medium' ? 5 : 10;
  const topPool = candidates.slice(0, Math.min(poolSize, candidates.length));
  const chosen =
    topPool[Math.floor(Math.random() * topPool.length)] ?? {
      cardId: 'parabola' as FunctionCardId,
      a: -0.1,
      b: 1.05,
      score: 0,
    };

  // Apply realistic human-like aiming noise based on difficulty
  const noiseScale =
    difficulty === 'bot-hard' ? 0.015 : difficulty === 'bot-medium' ? 0.07 : 0.18;
  const card = getCardById(chosen.cardId);

  const perturb = (val: number, paramKey: 'a' | 'b') => {
    const def = card.params.find((p) => p.key === paramKey);
    if (!def) return val;
    const span = def.max - def.min;
    const jitter = (Math.random() * 2 - 1) * span * noiseScale * 0.5;
    return clamp(roundToStep(val + jitter, def.step), def.min, def.max);
  };

  const finalA = perturb(chosen.a, 'a');
  const finalB = perturb(chosen.b, 'b');

  return {
    cardId: chosen.cardId,
    params: { a: finalA, b: finalB },
    expression: card.buildExpression({ a: finalA, b: finalB }),
    latex: card.buildLatex({ a: finalA, b: finalB }),
  };
}
