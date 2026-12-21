import React, { useMemo, useRef } from 'react';
import katex from 'katex';
import {
  AlertCircle,
  CheckCircle2,
  CornerDownLeft,
  Delete,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { MathParseOutput } from '../engine/mathParser';
import type { TrajectoryResult } from '../engine/types';

interface FormulaConsoleProps {
  expression: string;
  onChange: (value: string) => void;
  onFire: () => void;
  onReset: () => void;
  onHistoryPrev: () => void;
  onHistoryNext: () => void;
  parsed: MathParseOutput;
  trajectory: TrajectoryResult | null;
  isFiring: boolean;
  canFire: boolean;
  hint?: string;
  showHint: boolean;
  onToggleHint?: () => void;
  maxArcLength: number;
}

interface KeypadItem {
  label: string;
  insert: string;
  cursorOffset?: number;
  title?: string;
}

const KEYPAD_ITEMS: KeypadItem[] = [
  { label: 'x', insert: 'x' },
  { label: 'x²', insert: 'x^2' },
  { label: '^', insert: '^' },
  { label: '√', insert: 'sqrt()', cursorOffset: -1, title: 'Căn bậc hai' },
  { label: 'π', insert: 'pi', title: 'Hằng số Pi (3.14159...)' },
  { label: '/', insert: '/' },
  { label: '( )', insert: '()', cursorOffset: -1 },
  { label: 'sin', insert: 'sin()', cursorOffset: -1 },
  { label: 'cos', insert: 'cos()', cursorOffset: -1 },
  { label: 'abs', insert: 'abs()', cursorOffset: -1, title: 'Giá trị tuyệt đối |...|' },
  { label: 'eˣ', insert: 'exp()', cursorOffset: -1, title: 'Hàm mũ e^x' },
];

const QUICK_TEMPLATES: { label: string; expr: string }[] = [
  { label: 'Đường thẳng', expr: '0.5x' },
  { label: 'Parabol', expr: '-0.125x^2 + x' },
  { label: 'Sóng sin', expr: '2sin(pi*x/3)' },
];

export const FormulaConsole: React.FC<FormulaConsoleProps> = ({
  expression,
  onChange,
  onFire,
  onReset,
  onHistoryPrev,
  onHistoryNext,
  parsed,
  trajectory,
  isFiring,
  canFire,
  hint,
  showHint,
  onToggleHint,
  maxArcLength,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const katexHtml = useMemo(() => {
    if (!parsed.ok) return null;
    try {
      return katex.renderToString(`y = ${parsed.latex}`, {
        throwOnError: false,
        displayMode: false,
      });
    } catch {
      return null;
    }
  }, [parsed]);

  const insertAtCursor = (snippet: string, cursorOffset = 0) => {
    const el = inputRef.current;
    if (!el) {
      onChange(expression + snippet);
      return;
    }
    const start = el.selectionStart ?? expression.length;
    const end = el.selectionEnd ?? expression.length;
    const next = expression.slice(0, start) + snippet + expression.slice(end);
    onChange(next);
    const nextPos = start + snippet.length + cursorOffset;
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(nextPos, nextPos);
    });
  };

  const handleBackspace = () => {
    const el = inputRef.current;
    if (!el) {
      onChange(expression.slice(0, -1));
      return;
    }
    const start = el.selectionStart ?? expression.length;
    const end = el.selectionEnd ?? expression.length;
    if (start !== end) {
      onChange(expression.slice(0, start) + expression.slice(end));
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start, start);
      });
    } else if (start > 0) {
      onChange(expression.slice(0, start - 1) + expression.slice(start));
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start - 1, start - 1);
      });
    }
  };

  const isEmpty = expression.trim().length === 0;
  const hasRealError = !isEmpty && (!parsed.ok || Boolean(trajectory && !trajectory.valid));
  const arcUsed = trajectory?.valid ? trajectory.totalArcLength : 0;
  const arcPct = Math.min(100, (arcUsed / Math.max(1, maxArcLength)) * 100);
  const hitArcLimit = trajectory?.stopReason === 'arc-limit';

  return (
    <section
      aria-label="Bảng nhập hàm số"
      className="border-t px-3 py-2.5 sm:px-5 sm:py-3"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-2.5">
        {/* Top row: KaTeX rendered formula + Status badge + Arc-Length Budget */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex min-h-[28px] flex-wrap items-center gap-2.5">
            {katexHtml ? (
              <div
                className="rounded-md border px-2.5 py-1"
                style={{
                  backgroundColor: 'var(--bg-chrome)',
                  borderColor: 'var(--border-subtle)',
                }}
                dangerouslySetInnerHTML={{ __html: katexHtml }}
              />
            ) : isEmpty ? (
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Nhập công thức theo biến <span className="font-mono-math">x</span> (VD: <span className="font-mono-math">0.5x</span>, <span className="font-mono-math">-0.2x^2 + 1.6x</span>, <span className="font-mono-math">2sin(pi*x/3)</span>)
              </span>
            ) : (
              <span
                className="flex items-center gap-1.5 font-medium"
                style={{ color: 'var(--accent-danger)' }}
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {!parsed.ok ? parsed.error : 'Nhập công thức'}
              </span>
            )}

            {parsed.ok && trajectory && !trajectory.valid && trajectory.originError && (
              <span
                className="flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-medium"
                style={{
                  borderColor: 'var(--accent-danger)',
                  color: 'var(--accent-danger)',
                }}
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {trajectory.originError}
              </span>
            )}

            {parsed.ok && trajectory?.valid && (
              <span
                className="flex items-center gap-1 font-mono-math"
                style={{ color: 'var(--accent-success)' }}
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                f(0) = {Number((trajectory.originY ?? 0).toFixed(2))}
                {trajectory.hits.length > 0 && (
                  <span className="ml-1 font-sans font-semibold">
                    • Dự kiến trúng {trajectory.hits.length} mục tiêu
                  </span>
                )}
              </span>
            )}
          </div>

          {/* Arc-length energy meter */}
          <div className="flex items-center gap-2">
            <span
              className="font-mono-math text-[11px]"
              style={{ color: hitArcLimit ? 'var(--accent-danger)' : 'var(--text-secondary)' }}
              title="Giới hạn tổng độ dài đường cong đạn bay được (tránh spam sóng sin quá dày)"
            >
              Quãng đường: {arcUsed.toFixed(1)} / {maxArcLength}
              {hitArcLimit ? ' (Hết tầm!)' : ''}
            </span>
            <div
              className="h-2 w-24 overflow-hidden rounded-full"
              style={{ backgroundColor: 'var(--bg-chrome)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-150"
                style={{
                  width: `${arcPct}%`,
                  backgroundColor: hitArcLimit
                    ? 'var(--accent-danger)'
                    : 'var(--accent-primary)',
                }}
              />
            </div>
          </div>
        </div>

        {/* Middle row: Input + Fire CTA */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div
            className="flex flex-1 items-center rounded-xl border px-3 transition-colors"
            style={{
              backgroundColor: 'var(--bg-chrome)',
              borderColor: hasRealError
                ? 'var(--accent-danger)'
                : 'var(--border-strong)',
            }}
          >
            <label
              htmlFor="math-formula-input"
              className="mr-2 select-none font-mono-math text-base font-bold"
              style={{ color: 'var(--accent-primary)' }}
            >
              y =
            </label>
            <input
              ref={inputRef}
              id="math-formula-input"
              type="text"
              value={expression}
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (canFire && !isFiring) onFire();
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  onHistoryPrev();
                } else if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  onHistoryNext();
                }
              }}
              placeholder="Ví dụ: -0.2x^2 + 1.6x hoặc 2sin(pi*x/3)"
              autoComplete="off"
              spellCheck={false}
              className="h-11 flex-1 bg-transparent font-mono-math text-base outline-none"
              style={{ color: 'var(--text-primary)' }}
            />
            {expression && (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  inputRef.current?.focus();
                }}
                aria-label="Xóa công thức"
                className="flex h-8 w-8 items-center justify-center rounded-md transition-colors hover:opacity-80"
                style={{ color: 'var(--text-muted)' }}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {hint && onToggleHint && (
              <button
                type="button"
                onClick={onToggleHint}
                aria-pressed={showHint}
                className="flex h-11 items-center gap-1.5 rounded-xl border px-3.5 text-sm font-medium transition-colors"
                style={{
                  backgroundColor: showHint ? 'var(--bg-elevated-hover)' : 'var(--bg-elevated)',
                  borderColor: showHint ? 'var(--accent-primary)' : 'var(--border-subtle)',
                  color: showHint ? 'var(--accent-primary)' : 'var(--text-primary)',
                }}
              >
                <Lightbulb className="h-4 w-4" />
                <span>Gợi ý</span>
              </button>
            )}

            <button
              type="button"
              onClick={onReset}
              aria-label="Chơi lại màn"
              title="Chơi lại màn hiện tại"
              className="flex h-11 w-11 items-center justify-center rounded-xl border transition-colors"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onFire}
              disabled={!canFire || isFiring}
              className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl px-6 text-sm font-bold tracking-wide transition-all disabled:opacity-45 sm:flex-initial"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-on-primary)',
              }}
            >
              <span>{isFiring ? 'Đang bắn...' : 'BẮN'}</span>
              <CornerDownLeft className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Hint box (when toggled) */}
        {showHint && hint && (
          <div
            className="flex items-start gap-2 rounded-lg border px-3 py-2 text-xs leading-relaxed"
            style={{
              backgroundColor: 'var(--bg-chrome)',
              borderColor: 'var(--accent-primary)',
              color: 'var(--text-primary)',
            }}
          >
            <Sparkles
              className="mt-0.5 h-4 w-4 shrink-0"
              style={{ color: 'var(--accent-primary)' }}
            />
            <span>{hint}</span>
          </div>
        )}

        {/* Bottom row: Quick Math Keypad + Templates */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {KEYPAD_ITEMS.map((item) => (
              <button
                key={item.label}
                type="button"
                title={item.title}
                onClick={() => insertAtCursor(item.insert, item.cursorOffset ?? 0)}
                className="flex h-9 min-w-[38px] items-center justify-center rounded-lg border px-2.5 font-mono-math text-xs font-semibold transition-colors hover:brightness-110"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={handleBackspace}
              aria-label="Xóa lùi một ký tự"
              className="flex h-9 min-w-[38px] items-center justify-center rounded-lg border px-2.5 transition-colors hover:brightness-110"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <Delete className="h-4 w-4" />
            </button>
          </div>

          <div className="hidden items-center gap-1.5 lg:flex">
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Mẫu nhanh:
            </span>
            {QUICK_TEMPLATES.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => {
                  onChange(tpl.expr);
                  inputRef.current?.focus();
                }}
                className="h-8 rounded-lg border px-2.5 text-xs transition-colors hover:brightness-110"
                style={{
                  backgroundColor: 'var(--bg-chrome)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                {tpl.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
