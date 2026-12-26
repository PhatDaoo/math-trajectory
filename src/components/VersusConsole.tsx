import React, { useMemo, useRef } from 'react';
import katex from 'katex';
import {
  AlertCircle,
  Bot,
  CornerDownLeft,
  Delete,
  Keyboard,
  Minus,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { MathParseOutput } from '../engine/mathParser';
import type { FunctionCardId, TrajectoryResult, VersusPlayerState } from '../engine/types';
import { getCardById, VERSUS_CARDS } from '../engine/versusCards';
import { MathInput, type MathInputHandle } from './MathInput';

interface VersusConsoleProps {
  activePlayer: VersusPlayerState;
  selectedCard: FunctionCardId;
  onSelectCard: (id: FunctionCardId) => void;
  cardParams: { a: number; b: number };
  onChangeParams: (next: { a: number; b: number }) => void;
  proMode: boolean;
  onToggleProMode: () => void;
  proExpression: string;
  onChangeProExpression: (val: string) => void;
  parsed: MathParseOutput;
  trajectory: TrajectoryResult | null;
  isFiring: boolean;
  canFire: boolean;
  onFire: () => void;
  botThinking: boolean;
  lastBotLatex: string | null;
  maxArcLength: number;
  virtualKeyboardOpen?: boolean;
}

const PRO_KEYPAD = [
  { label: 'x', latex: 'x' },
  { label: 'a/b', latex: '\\frac{#@}{#?}' },
  { label: 'x²', latex: 'x^{2}' },
  { label: '√□', latex: '\\sqrt{#0}' },
  { label: 'π', latex: '\\pi' },
  { label: '|□|', latex: '\\left|#0\\right|' },
  { label: 'sin', latex: '\\sin\\left(#0\\right)' },
  { label: 'cos', latex: '\\cos\\left(#0\\right)' },
];

export const VersusConsole: React.FC<VersusConsoleProps> = ({
  activePlayer,
  selectedCard,
  onSelectCard,
  cardParams,
  onChangeParams,
  proMode,
  onToggleProMode,
  proExpression,
  onChangeProExpression,
  parsed,
  trajectory,
  isFiring,
  canFire,
  onFire,
  botThinking,
  lastBotLatex,
  maxArcLength,
  virtualKeyboardOpen = false,
}) => {
  const mathInputRef = useRef<MathInputHandle | null>(null);
  const currentCard = getCardById(selectedCard);
  const cardLatex = currentCard.buildLatex(cardParams);

  const renderedCardFormula = useMemo(() => {
    try {
      return katex.renderToString(`y = ${cardLatex}`, { throwOnError: false });
    } catch {
      return '';
    }
  }, [cardLatex]);

  const renderedBotFormula = useMemo(() => {
    if (!lastBotLatex) return null;
    try {
      return katex.renderToString(`y = ${lastBotLatex}`, { throwOnError: false });
    } catch {
      return null;
    }
  }, [lastBotLatex]);

  const playerAccent = activePlayer.id === 1 ? 'var(--accent-cyan)' : 'var(--accent-danger)';

  return (
    <section
      aria-label="Bảng điều khiển lượt Đối kháng"
      className="border-t px-3 py-2.5 sm:px-5 sm:py-3"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-2.5">
        {/* Top bar: Turn indicator + Card/Pro toggle + Max Range badge */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-bold"
              style={{
                backgroundColor: 'var(--bg-chrome)',
                color: playerAccent,
              }}
            >
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: playerAccent }} />
              Lượt của {activePlayer.name} ({activePlayer.direction === 1 ? 'Trái → Phải' : 'Phải → Trái'})
            </span>

            <span className="font-mono-math text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Tầm bay: {maxArcLength} {proMode ? '(+25% Pro!)' : ''} • Preview 25%
            </span>
          </div>

          {!activePlayer.isBot && (
            <button
              type="button"
              onClick={onToggleProMode}
              aria-pressed={proMode}
              className="flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors"
              style={{
                backgroundColor: proMode ? 'var(--bg-elevated-hover)' : 'var(--bg-elevated)',
                borderColor: proMode ? 'var(--accent-primary)' : 'var(--border-subtle)',
                color: proMode ? 'var(--accent-primary)' : 'var(--text-primary)',
              }}
            >
              {proMode ? (
                <>
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>Về Thẻ Hàm + Thanh Trượt</span>
                </>
              ) : (
                <>
                  <Keyboard className="h-3.5 w-3.5" />
                  <span>Gõ tay Pro (+25% tầm)</span>
                </>
              )}
            </button>
          )}
        </div>

        {/* Bot Turn State */}
        {activePlayer.isBot ? (
          <div
            className="flex min-h-[84px] flex-col items-center justify-center gap-2 rounded-xl border px-4 py-3 text-center"
            style={{
              backgroundColor: 'var(--bg-chrome)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--accent-primary)' }}>
              <Bot className="h-4 w-4 animate-pulse" />
              <span>{botThinking ? 'Bot đang tính toán đường cong hàm số...' : 'Bot đang khai hỏa!'}</span>
            </div>
            {renderedBotFormula && (
              <div
                className="rounded-lg border px-3 py-1"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                dangerouslySetInnerHTML={{ __html: renderedBotFormula }}
              />
            )}
          </div>
        ) : !proMode ? (
          /* CARD + SLIDER FAST MODE */
          <div className="flex flex-col gap-2.5">
            {/* 4 Function Cards */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {VERSUS_CARDS.map((card) => {
                const active = card.id === selectedCard;
                const previewHtml = katex.renderToString(card.formulaPreview, {
                  throwOnError: false,
                });
                return (
                  <button
                    key={card.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelectCard(card.id)}
                    className="flex flex-col items-start gap-0.5 rounded-xl border px-3 py-2 text-left transition-all hover:brightness-110"
                    style={{
                      backgroundColor: active ? 'var(--bg-elevated-hover)' : 'var(--bg-elevated)',
                      borderColor: active ? 'var(--accent-primary)' : 'var(--border-subtle)',
                    }}
                  >
                    <span className="text-xs font-bold" style={{ color: active ? 'var(--accent-primary)' : 'var(--text-primary)' }}>
                      {card.name}
                    </span>
                    <span
                      className="text-xs opacity-90"
                      dangerouslySetInnerHTML={{ __html: previewHtml }}
                    />
                  </button>
                );
              })}
            </div>

            {/* Sliders + Live Textbook Formula + Fire CTA */}
            <div className="flex flex-col gap-2.5 md:flex-row md:items-center">
              <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
                {currentCard.params.map((param) => {
                  const val = cardParams[param.key];
                  const nudge = (delta: number) => {
                    const nextVal = Math.max(
                      param.min,
                      Math.min(param.max, Math.round((val + delta) * 100) / 100),
                    );
                    onChangeParams({ ...cardParams, [param.key]: nextVal });
                  };
                  return (
                    <div
                      key={param.key}
                      className="flex flex-col gap-1 rounded-xl border px-3 py-2"
                      style={{
                        backgroundColor: 'var(--bg-chrome)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span style={{ color: 'var(--text-secondary)' }}>
                          {param.label} (<span className="font-mono-math font-bold">{param.symbol}</span>)
                        </span>
                        <span className="font-mono-math font-bold" style={{ color: 'var(--accent-primary)' }}>
                          {val.toFixed(param.step < 0.05 ? 2 : 2)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-label={`Giảm ${param.label}`}
                          onClick={() => nudge(-param.step)}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border"
                          style={{
                            backgroundColor: 'var(--bg-elevated)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="range"
                          min={param.min}
                          max={param.max}
                          step={param.step}
                          value={val}
                          onChange={(e) =>
                            onChangeParams({
                              ...cardParams,
                              [param.key]: Number(e.target.value),
                            })
                          }
                          className="h-2 flex-1 cursor-pointer accent-current"
                          style={{ color: 'var(--accent-primary)' }}
                        />
                        <button
                          type="button"
                          aria-label={`Tăng ${param.label}`}
                          onClick={() => nudge(param.step)}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border"
                          style={{
                            backgroundColor: 'var(--bg-elevated)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <div
                  className="hidden min-w-[165px] items-center justify-center rounded-xl border px-3 py-2.5 lg:flex"
                  style={{
                    backgroundColor: 'var(--bg-chrome)',
                    borderColor: 'var(--border-strong)',
                  }}
                  dangerouslySetInnerHTML={{ __html: renderedCardFormula }}
                />

                <button
                  type="button"
                  onClick={onFire}
                  disabled={!canFire || isFiring}
                  className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl px-7 text-sm font-bold tracking-wide transition-all disabled:opacity-45 md:flex-initial"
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
          </div>
        ) : (
          /* PRO MODE: TEXTBOOK MATH INPUT (+25% RANGE) */
          <div className="flex flex-col gap-2">
            {proExpression.trim() && (!parsed.ok || (trajectory && !trajectory.valid)) && (
              <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--accent-danger)' }}>
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{!parsed.ok ? parsed.error : trajectory?.originError}</span>
              </div>
            )}

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div
                className="flex min-h-[50px] flex-1 items-center rounded-xl border px-3 py-1"
                style={{
                  backgroundColor: 'var(--bg-chrome)',
                  borderColor: 'var(--accent-primary)',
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
                    value={proExpression}
                    onChange={onChangeProExpression}
                    onEnter={() => {
                      if (canFire && !isFiring) onFire();
                    }}
                    placeholder="Gõ hàm Pro (+25% tầm bay)..."
                  />
                </div>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => mathInputRef.current?.toggleKeyboard()}
                  aria-label="Mở hoặc đóng bàn phím toán học"
                  title="Bật / Tắt bàn phím toán học"
                  className="flex h-8 w-8 items-center justify-center rounded-md"
                  style={{ color: 'var(--accent-primary)' }}
                >
                  <Keyboard className="h-4 w-4" />
                </button>
                {proExpression && (
                  <button
                    type="button"
                    onClick={() => mathInputRef.current?.clear()}
                    aria-label="Xóa công thức"
                    className="flex h-8 w-8 items-center justify-center rounded-md"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={onFire}
                disabled={!canFire || isFiring}
                className="flex h-12 items-center justify-center gap-2 rounded-xl px-6 text-sm font-bold tracking-wide disabled:opacity-45"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-on-primary)',
                }}
              >
                <Sparkles className="h-4 w-4" />
                <span>{isFiring ? 'Đang bắn...' : 'BẮN PRO'}</span>
              </button>
            </div>

            {!virtualKeyboardOpen && (
              <div className="flex flex-wrap items-center gap-1.5">
                {PRO_KEYPAD.map((k) => (
                  <button
                    key={k.label}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => mathInputRef.current?.insertLatex(k.latex)}
                    className="flex h-8 min-w-[38px] items-center justify-center rounded-lg border px-2 font-mono-math text-xs font-semibold"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {k.label}
                  </button>
                ))}
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => mathInputRef.current?.backspace()}
                  aria-label="Xóa lùi"
                  className="flex h-8 min-w-[38px] items-center justify-center rounded-lg border px-2"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <Delete className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
