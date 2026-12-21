import React from 'react';
import {
  BookOpen,
  Compass,
  Eye,
  EyeOff,
  Grid2x2,
  ListOrdered,
  Palette,
  Swords,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import type { GameMode, ThemeMode } from '../engine/types';

interface HeaderBarProps {
  mode: GameMode;
  onModeChange: (mode: GameMode) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  previewEnabled: boolean;
  onTogglePreview: () => void;
  onOpenLevels: () => void;
  onOpenHelp: () => void;
  levelLabel?: string;
  totalStars: number;
  maxStars: number;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  mode,
  onModeChange,
  theme,
  onToggleTheme,
  soundEnabled,
  onToggleSound,
  previewEnabled,
  onTogglePreview,
  onOpenLevels,
  onOpenHelp,
  levelLabel,
  totalStars,
  maxStars,
}) => {
  return (
    <header
      className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2 sm:px-5"
      style={{
        backgroundColor: 'var(--bg-chrome)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Brand + Mode Switcher */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <div
            className="flex h-9 w-9 items-center justify-center rounded-xl border"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-strong)',
              color: 'var(--accent-primary)',
            }}
          >
            <Compass className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <h1 className="text-sm font-bold tracking-tight sm:text-base">
              Hàm Số Pháo Kích
            </h1>
            <p className="hidden text-[11px] sm:block" style={{ color: 'var(--text-muted)' }}>
              Graph Artillery • Oxy
            </p>
          </div>
        </div>

        <nav
          aria-label="Chế độ chơi"
          className="flex items-center rounded-xl border p-0.5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <button
            type="button"
            aria-pressed={mode === 'campaign'}
            onClick={() => onModeChange('campaign')}
            className="flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors"
            style={{
              backgroundColor:
                mode === 'campaign' ? 'var(--accent-primary)' : 'transparent',
              color:
                mode === 'campaign'
                  ? 'var(--accent-on-primary)'
                  : 'var(--text-secondary)',
            }}
          >
            <Grid2x2 className="h-3.5 w-3.5" />
            <span>Chiến dịch</span>
          </button>
          <button
            type="button"
            aria-pressed={mode === 'versus'}
            onClick={() => onModeChange('versus')}
            className="flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors"
            style={{
              backgroundColor:
                mode === 'versus' ? 'var(--accent-primary)' : 'transparent',
              color:
                mode === 'versus'
                  ? 'var(--accent-on-primary)'
                  : 'var(--text-secondary)',
            }}
          >
            <Swords className="h-3.5 w-3.5" />
            <span>Đối kháng</span>
          </button>
          <button
            type="button"
            aria-pressed={mode === 'sandbox'}
            onClick={() => onModeChange('sandbox')}
            className="flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors"
            style={{
              backgroundColor:
                mode === 'sandbox' ? 'var(--accent-primary)' : 'transparent',
              color:
                mode === 'sandbox'
                  ? 'var(--accent-on-primary)'
                  : 'var(--text-secondary)',
            }}
          >
            <Wrench className="h-3.5 w-3.5" />
            <span>Sandbox</span>
          </button>
        </nav>
      </div>

      {/* Right controls */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        {mode === 'campaign' && (
          <button
            type="button"
            onClick={onOpenLevels}
            className="flex h-9 items-center gap-2 rounded-xl border px-3 text-xs font-semibold transition-colors hover:brightness-110"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          >
            <ListOrdered className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
            <span className="max-w-[140px] truncate sm:max-w-none">{levelLabel}</span>
            <span
              className="hidden rounded-md px-1.5 py-0.5 font-mono-math text-[11px] sm:inline"
              style={{
                backgroundColor: 'var(--bg-chrome)',
                color: 'var(--accent-primary)',
              }}
            >
              {totalStars}/{maxStars} ★
            </span>
          </button>
        )}

        {mode !== 'versus' && (
          <button
            type="button"
            onClick={onTogglePreview}
            aria-pressed={previewEnabled}
            aria-label={previewEnabled ? 'Tắt đường dự đoán' : 'Bật đường dự đoán'}
            title={previewEnabled ? 'Đang bật đường dự đoán (nhấp để tắt — chế độ thử thách)' : 'Đang tắt đường dự đoán (nhấp để bật)'}
            className="flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium transition-colors"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: previewEnabled ? 'var(--accent-primary)' : 'var(--border-subtle)',
              color: previewEnabled ? 'var(--accent-primary)' : 'var(--text-secondary)',
            }}
          >
            {previewEnabled ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            <span className="hidden md:inline">Dự đoán</span>
          </button>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'chalkboard' ? 'Chuyển sang Giấy kẻ ô ly' : 'Chuyển sang Bảng đen phấn trắng'}
          title={theme === 'chalkboard' ? 'Đang dùng Bảng đen — nhấp để đổi sang Giấy ô ly' : 'Đang dùng Giấy ô ly — nhấp để đổi sang Bảng đen'}
          className="flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium transition-colors"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          <Palette className="h-4 w-4" style={{ color: 'var(--accent-cyan)' }} />
          <span className="hidden md:inline">
            {theme === 'chalkboard' ? 'Bảng đen' : 'Giấy ô ly'}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleSound}
          aria-pressed={soundEnabled}
          aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
          className="flex h-9 w-9 items-center justify-center rounded-xl border transition-colors"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: soundEnabled ? 'var(--text-primary)' : 'var(--text-muted)',
          }}
        >
          {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={onOpenHelp}
          aria-label="Sổ tay hàm số"
          title="Sổ tay hàm số & hướng dẫn"
          className="flex h-9 w-9 items-center justify-center rounded-xl border transition-colors"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          <BookOpen className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
};
