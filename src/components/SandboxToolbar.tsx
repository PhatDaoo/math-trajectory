import React, { useState } from 'react';
import {
  Check,
  Copy,
  Eraser,
  Magnet,
  RotateCcw,
  Shield,
  Square,
  Target,
  Trash2,
  Upload,
} from 'lucide-react';
import type { SandboxTool } from '../engine/types';

interface SandboxToolbarProps {
  tool: SandboxTool;
  onToolChange: (tool: SandboxTool) => void;
  snapToGrid: boolean;
  onToggleSnap: () => void;
  maxArcLength: number;
  onChangeMaxArc: (val: number) => void;
  onRestoreTargets: () => void;
  onClearAll: () => void;
  onExportCode: () => string;
  onImportCode: (code: string) => { ok: boolean; error?: string };
}

export const SandboxToolbar: React.FC<SandboxToolbarProps> = ({
  tool,
  onToolChange,
  snapToGrid,
  onToggleSnap,
  maxArcLength,
  onChangeMaxArc,
  onRestoreTargets,
  onClearAll,
  onExportCode,
  onImportCode,
}) => {
  const [copied, setCopied] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importValue, setImportValue] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  const tools: { id: SandboxTool; label: string; icon: React.ReactNode }[] = [
    { id: 'target', label: 'Mục tiêu', icon: <Target className="h-4 w-4" /> },
    { id: 'armored', label: 'Giáp (×2)', icon: <Shield className="h-4 w-4" /> },
    { id: 'wall', label: 'Tường', icon: <Square className="h-4 w-4" /> },
    { id: 'eraser', label: 'Xóa', icon: <Eraser className="h-4 w-4" /> },
  ];

  const handleCopy = () => {
    const code = onExportCode();
    void navigator.clipboard?.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2 text-xs sm:px-5"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 font-semibold" style={{ color: 'var(--text-secondary)' }}>
          Công cụ (nhấp lên bảng):
        </span>
        {tools.map((t) => {
          const active = tool === t.id;
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={active}
              onClick={() => onToolChange(t.id)}
              className="flex h-9 items-center gap-1.5 rounded-lg border px-2.5 font-medium transition-colors"
              style={{
                backgroundColor: active ? 'var(--accent-primary)' : 'var(--bg-elevated)',
                borderColor: active ? 'var(--accent-primary)' : 'var(--border-subtle)',
                color: active ? 'var(--accent-on-primary)' : 'var(--text-primary)',
              }}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          aria-pressed={snapToGrid}
          onClick={onToggleSnap}
          title="Bám lưới 0.5 đơn vị"
          className="flex h-9 items-center gap-1.5 rounded-lg border px-2.5 font-medium transition-colors"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: snapToGrid ? 'var(--accent-cyan)' : 'var(--border-subtle)',
            color: snapToGrid ? 'var(--accent-cyan)' : 'var(--text-secondary)',
          }}
        >
          <Magnet className="h-4 w-4" />
          <span>Snap 0.5</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 font-mono-math" style={{ color: 'var(--text-secondary)' }}>
          <span>Tầm bay: {maxArcLength}</span>
          <input
            type="range"
            min={12}
            max={40}
            step={2}
            value={maxArcLength}
            onChange={(e) => onChangeMaxArc(Number(e.target.value))}
            className="w-20 accent-current"
          />
        </label>

        <button
          type="button"
          onClick={onRestoreTargets}
          title="Hồi sinh toàn bộ mục tiêu đã bắn"
          className="flex h-9 items-center gap-1.5 rounded-lg border px-2.5 font-medium"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Hồi mục tiêu</span>
        </button>

        <button
          type="button"
          onClick={onClearAll}
          title="Xóa sạch bảng"
          className="flex h-9 items-center gap-1.5 rounded-lg border px-2.5 font-medium"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--accent-danger)',
          }}
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Xóa sạch</span>
        </button>

        <button
          type="button"
          onClick={handleCopy}
          title="Sao chép mã màn chơi JSON để chia sẻ"
          className="flex h-9 items-center gap-1.5 rounded-lg border px-2.5 font-medium"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copied ? 'Đã chép' : 'Xuất mã'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setImportOpen((v) => !v);
            setImportError(null);
          }}
          className="flex h-9 items-center gap-1.5 rounded-lg border px-2.5 font-medium"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          <Upload className="h-3.5 w-3.5" />
          <span>Nhập mã</span>
        </button>
      </div>

      {importOpen && (
        <div className="mt-1 flex w-full flex-wrap items-center gap-2 pt-1">
          <input
            type="text"
            value={importValue}
            onChange={(e) => setImportValue(e.target.value)}
            placeholder="Dán mã JSON màn chơi đã xuất tại đây..."
            className="h-9 flex-1 rounded-lg border px-3 font-mono-math text-xs outline-none"
            style={{
              backgroundColor: 'var(--bg-chrome)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          />
          <button
            type="button"
            onClick={() => {
              const res = onImportCode(importValue);
              if (res.ok) {
                setImportOpen(false);
                setImportValue('');
                setImportError(null);
              } else {
                setImportError(res.error ?? 'Mã không hợp lệ');
              }
            }}
            className="h-9 rounded-lg px-3 text-xs font-bold"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-on-primary)',
            }}
          >
            Áp dụng
          </button>
          {importError && (
            <span className="text-xs font-medium" style={{ color: 'var(--accent-danger)' }}>
              {importError}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
