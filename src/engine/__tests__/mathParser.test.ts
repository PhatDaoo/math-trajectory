import { describe, expect, it } from 'vitest';
import { parseMathExpression } from '../mathParser';

describe('mathParser', () => {
  it('handles operator precedence including unary minus before power (-x^2)', () => {
    const res = parseMathExpression('-x^2 + 4x');
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.evaluate(0)).toBeCloseTo(0);
    expect(res.evaluate(2)).toBeCloseTo(4);
    expect(res.evaluate(4)).toBeCloseTo(0);
  });

  it('supports implicit multiplication and unicode symbols', () => {
    const res = parseMathExpression('2sin(πx/3) + √(x)');
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.evaluate(0)).toBeCloseTo(0);
    expect(res.evaluate(1.5)).toBeCloseTo(2 + Math.sqrt(1.5));
  });

  it('strips leading y = or f(x) = prefix gracefully', () => {
    const res = parseMathExpression('y = (-2/9)x² + (4/3)x');
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.evaluate(3)).toBeCloseTo(2);
    expect(res.evaluate(6)).toBeCloseTo(0);
  });

  it('produces clean LaTeX for KaTeX rendering', () => {
    const res = parseMathExpression('(-2/9)x^2 + sqrt(x)');
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.latex).toContain('\\frac{2}{9}');
    expect(res.latex).toContain('\\sqrt{x}');
  });

  it('returns clear Vietnamese errors for invalid input', () => {
    const empty = parseMathExpression('   ');
    expect(empty.ok).toBe(false);

    const badFn = parseMathExpression('sinn(x)');
    expect(badFn.ok).toBe(false);

    const missingParen = parseMathExpression('sin(x + 1');
    expect(missingParen.ok).toBe(false);
  });
});
