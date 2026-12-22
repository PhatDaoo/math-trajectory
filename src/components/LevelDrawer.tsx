import React, { useEffect } from 'react';
import { CheckCircle2, Star, X } from 'lucide-react';
import type { LevelDef } from '../engine/types';
import type { LevelProgress } from '../data/storage';

interface LevelDrawerProps {
  open: boolean;
  onClose: () => void;
  levels: LevelDef[];
  currentLevelId: number;
  progress: Record<number, LevelProgress>;
  onSelectLevel: (levelId: number) => void;
}

export const LevelDrawer: React.FC<LevelDrawerProps> = ({
  open,
  onClose,
  levels,
  currentLevelId,
  progress,
  onSelectLevel,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const chapters = Array.from(new Set(levels.map((l) => l.chapter))).map((ch) => ({
    chapter: ch,
    title: levels.find((l) => l.chapter === ch)?.chapterTitle ?? `Chương ${ch}`,
    items: levels.filter((l) => l.chapter === ch),
  }));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Danh sách ${levels.length} màn chơi Chiến dịch`}
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col border-l shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between border-b px-5 py-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <h2 className="text-base font-bold">Chiến Dịch ({levels.length} Màn)</h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Chọn bất kỳ màn nào để luyện tập hoặc phá kỷ lục sao
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng danh sách màn chơi"
            className="flex h-9 w-9 items-center justify-center rounded-lg border"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {chapters.map((group) => (
            <div key={group.chapter} className="space-y-2">
              <h3
                className="text-xs font-bold uppercase tracking-wider"
                style={{ color: 'var(--accent-primary)' }}
              >
                {group.title}
              </h3>
              <div className="grid grid-cols-1 gap-2">
                {group.items.map((lvl) => {
                  const prog = progress[lvl.id];
                  const isCurrent = lvl.id === currentLevelId;
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => {
                        onSelectLevel(lvl.id);
                        onClose();
                      }}
                      className="flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-colors hover:brightness-110"
                      style={{
                        backgroundColor: isCurrent
                          ? 'var(--bg-elevated-hover)'
                          : 'var(--bg-elevated)',
                        borderColor: isCurrent
                          ? 'var(--accent-primary)'
                          : 'var(--border-subtle)',
                      }}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono-math text-xs font-bold"
                          style={{
                            backgroundColor: 'var(--bg-chrome)',
                            color: prog?.completed
                              ? 'var(--accent-success)'
                              : 'var(--text-primary)',
                          }}
                        >
                          {lvl.id}
                        </span>
                        <div>
                          <div className="flex items-center gap-1.5 text-sm font-semibold">
                            <span>{lvl.title}</span>
                            {prog?.completed && (
                              <CheckCircle2
                                className="h-3.5 w-3.5"
                                style={{ color: 'var(--accent-success)' }}
                              />
                            )}
                          </div>
                          <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                            {lvl.targets.length} mục tiêu • Tối đa {lvl.maxShots} phát
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3].map((s) => (
                          <Star
                            key={s}
                            className="h-3.5 w-3.5"
                            style={{
                              color:
                                (prog?.stars ?? 0) >= s
                                  ? 'var(--accent-primary)'
                                  : 'var(--border-strong)',
                              fill:
                                (prog?.stars ?? 0) >= s
                                  ? 'var(--accent-primary)'
                                  : 'transparent',
                            }}
                          />
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
