import { describe, expect, it } from 'vitest';
import { latexToExpression } from '../latexToExpr';
import { parseMathExpression } from '../mathParser';

describe('latexToExpression + mathParser', () => {
  it('converts nested fractions and powers from MathLive LaTeX', () => {
    const expr = latexToExpression('-\\frac{2}{9}x^{2} + \\frac{4}{3}x');
    const parsed = parseMathExpression(expr);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.evaluate(0)).toBeCloseTo(0);
    expect(parsed.evaluate(3)).toBeCloseTo(2);
    expect(parsed.evaluate(6)).toBeCloseTo(0);
  });

  it('converts square roots, cube roots, and pi trig functions', () => {
    const expr = latexToExpression('2\\sin\\left(\\frac{\\pi x}{3}\\right) + \\sqrt{x}');
    const parsed = parseMathExpression(expr);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.evaluate(1.5)).toBeCloseTo(2 + Math.sqrt(1.5));

    const cube = parseMathExpression(latexToExpression('\\sqrt[3]{x}'));
    expect(cube.ok).toBe(true);
    if (!cube.ok) return;
    expect(cube.evaluate(8)).toBeCloseTo(2);
  });

  it('converts absolute value bars \\left|...\\right|', () => {
    const expr = latexToExpression('0.75\\left|x - 4\\right| - 3');
    const parsed = parseMathExpression(expr);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.evaluate(0)).toBeCloseTo(0);
    expect(parsed.evaluate(4)).toBeCloseTo(-3);
    expect(parsed.evaluate(8)).toBeCloseTo(0);
  });

  it('converts e^{...} exponential expressions', () => {
    const expr = latexToExpression('3\\sin\\left(x\\right)\\cdot e^{-0.15x}');
    const parsed = parseMathExpression(expr);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.evaluate(1.57)).toBeCloseTo(3 * Math.sin(1.57) * Math.exp(-0.15 * 1.57), 4);
  });

  it('passes plain ASCII expressions through seamlessly', () => {
    const expr = latexToExpression('-0.2x^2 + 1.6x');
    const parsed = parseMathExpression(expr);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.evaluate(4)).toBeCloseTo(3.2);
  });
});
