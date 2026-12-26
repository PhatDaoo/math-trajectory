import React, { useRef } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CornerDownLeft,
  Delete,
  History,
  Keyboard,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { MathParseOutput } from '../engine/mathParser';
import type { TrajectoryResult } from '../engine/types';
import { MathInput, type MathInputHandle } from './MathInput';

interface FormulaConsoleProps {
  expression: string;
  onChange: (value: string) => void;
  onFire: () => void;
  onReset: () => void;
  onHistoryPrev: () => void;
  onHistoryNext: () => void;
  hasHistory?: boolean;
  parsed: MathParseOutput;
  trajectory: TrajectoryResult | null;
  isFiring: boolean;
  canFire: boolean;
  hint?: string;
  showHint: boolean;
  onToggleHint?: () => void;
  maxArcLength: number;
  virtualKeyboardOpen?: boolean;
}

interface KeypadItem {
  label: string;
  latex: string;
  title?: string;
}

const KEYPAD_ITEMS: KeypadItem[] = [
  { label: 'x', latex: 'x' },
  { label: 'a/b', latex: '\\frac{#@}{#?}', title: 'Phân số xếp dọc (hoặc gõ /)' },
  { label: 'x²', latex: 'x^{2}', title: 'Bình phương' },
  { label: 'xⁿ', latex: '^{#0}', title: 'Số mũ (hoặc gõ ^)' },
  { label: '√□', latex: '\\sqrt{#0}', title: 'Căn bậc hai (hoặc gõ sqrt)' },
  { label: 'π', latex: '\\pi', title: 'Hằng số Pi (hoặc gõ pi)' },
  { label: '|□|', latex: '\\left|#0\\right|', title: 'Giá trị tuyệt đối' },
  { label: '( )', latex: '\\left(#0\\right)' },
  { label: 'sin', latex: '\\sin\\left(#0\\right)' },
  { label: 'cos', latex: '\\cos\\left(#0\\right)' },
  { label: 'eˣ', latex: 'e^{#0}', title: 'Hàm mũ cơ số e' },
];

const QUICK_TEMPLATES: { label: string; latex: string }[] = [
  { label: 'Đường thẳng', latex: '\\frac{1}{2}x' },
  { label: 'Parabol', latex: '-\\frac{1}{8}x^{2}+x' },
  { label: 'Sóng sin', latex: '2\\sin\\left(\\frac{\\pi x}{3}\\right)' },
];

export const FormulaConsole: React.FC<FormulaConsoleProps> = ({
  expression,
  onChange,
  onFire,
  onReset,
  onHistoryPrev,
  onHistoryNext,
  hasHistory = false,
  parsed,
  trajectory,
  isFiring,
  canFire,
  hint,
  showHint,
  onToggleHint,
  maxArcLength,
  virtualKeyboardOpen = false,
}) => {
  const mathInputRef = useRef<MathInputHandle | null>(null);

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
        {/* Top row: Status badge + Arc-Length Budget */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex min-h-[24px] flex-wrap items-center gap-2.5">
            {isEmpty ? (
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Gõ <span className="font-mono-math">/</span> tạo phân số,{' '}
                <span className="font-mono-math">sqrt</span> tạo dấu căn,{' '}
                <span className="font-mono-math">^</span> tạo số mũ,{' '}
                <span className="font-mono-math">pi</span> thành π
              </span>
            ) : !parsed.ok ? (
              <span
                className="flex items-center gap-1.5 font-medium"
                style={{ color: 'var(--accent-danger)' }}
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {parsed.error}
              </span>
            ) : trajectory && !trajectory.valid && trajectory.originError ? (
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
            ) : (
              <span
                className="flex items-center gap-1 font-mono-math"
                style={{ color: 'var(--accent-success)' }}
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                f(0) = {Number((trajectory?.originY ?? 0).toFixed(2))}
                {trajectory && trajectory.hits.length > 0 && (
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

        {/* Middle row: Textbook MathField Input + Fire CTA */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div
            className="flex min-h-[52px] flex-1 items-center rounded-xl border px-3 py-1 transition-colors"
            style={{
              backgroundColor: 'var(--bg-chrome)',
              borderColor: hasRealError ? 'var(--accent-danger)' : 'var(--border-strong)',
            }}
          >
            <span
              className="mr-2 select-none font-serif text-lg italic font-semibold"
              style={{ color: 'var(--accent-primary)' }}
            >
              y =
            </span>
            <div className="flex-1 overflow-x-auto">
              <MathInput
                ref={mathInputRef}
                value={expression}
                onChange={onChange}
                onEnter={() => {
                  if (canFire && !isFiring) onFire();
                }}
                onHistoryPrev={onHistoryPrev}
                onHistoryNext={onHistoryNext}
              />
            </div>

            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => mathInputRef.current?.toggleKeyboard()}
              aria-label="Mở hoặc đóng bàn phím toán học đầy đủ"
              title="Bật / Tắt bàn phím toán học (số 0-9, phân số, căn, hàm...)"
              className="flex h-8 w-8 items-center justify-center rounded-md transition-colors hover:opacity-80"
              style={{ color: 'var(--accent-primary)' }}
            >
              <Keyboard className="h-4 w-4" />
            </button>

            {hasHistory && (
              <button
                type="button"
                onClick={onHistoryPrev}
                aria-label="Gọi lại công thức vừa bắn"
                title="Gọi lại công thức vừa bắn (Ctrl + ↑)"
                className="flex h-8 w-8 items-center justify-center rounded-md transition-colors hover:opacity-80"
                style={{ color: 'var(--text-muted)' }}
              >
                <History className="h-4 w-4" />
              </button>
            )}

            {expression && (
              <button
                type="button"
                onClick={() => mathInputRef.current?.clear()}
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
                className="flex h-12 items-center gap-1.5 rounded-xl border px-3.5 text-sm font-medium transition-colors"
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
              className="flex h-12 w-12 items-center justify-center rounded-xl border transition-colors"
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
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl px-6 text-sm font-bold tracking-wide transition-all disabled:opacity-45 sm:flex-initial"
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

        {/* Bottom row: Textbook Math Keypad + Templates (auto-hidden when MathLive full touch keyboard is open to maximize canvas space) */}
        {!virtualKeyboardOpen && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {KEYPAD_ITEMS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  title={item.title}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => mathInputRef.current?.insertLatex(item.latex)}
                  className="flex h-9 min-w-[40px] items-center justify-center rounded-lg border px-2.5 font-mono-math text-xs font-semibold transition-colors hover:brightness-110"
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
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => mathInputRef.current?.backspace()}
                aria-label="Xóa lùi một ký tự"
                className="flex h-9 min-w-[40px] items-center justify-center rounded-lg border px-2.5 transition-colors hover:brightness-110"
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
                    onChange(tpl.latex);
                    mathInputRef.current?.focus();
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
        )}
      </div>
    </section>
  );
};
