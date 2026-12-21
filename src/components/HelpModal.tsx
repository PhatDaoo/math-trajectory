import React, { useEffect } from 'react';
import { BookOpen, X } from 'lucide-react';

interface HelpModalProps {
  open: boolean;
  onClose: () => void;
}

const CHEAT_ROWS = [
  {
    name: 'Đường thẳng qua O(0,0)',
    formula: 'y = a*x',
    note: 'Đi qua điểm (x₀, y₀) khi a = y₀ / x₀ (VD: 0.5x)',
  },
  {
    name: 'Parabol qua O(0,0) & (x₁, 0)',
    formula: 'y = a*x*(x - x₁)',
    note: 'a < 0 cong lên (cầu vồng), a > 0 cong xuống (VD: -0.125x^2 + x)',
  },
  {
    name: 'Sóng Sin (Radian)',
    formula: 'y = A*sin(b*x)',
    note: 'A là biên độ (độ cao), b = π / (nửa chu kỳ). Dùng pi thay cho 3.14!',
  },
  {
    name: 'Hàm Cos qua O(0,0)',
    formula: 'y = A*(1 - cos(b*x))',
    note: 'Vì cos(0) = 1 nên trừ đi để xuất phát tại O(0,0)',
  },
  {
    name: 'Căn bậc hai',
    formula: 'y = a*sqrt(x)',
    note: 'Tăng nhanh lúc đầu rồi phẳng dần (đi qua (1,1), (4,2), (9,3))',
  },
  {
    name: 'Chữ V (Trị tuyệt đối)',
    formula: 'y = a*abs(x - h) - a*h',
    note: 'Đổi hướng gập khúc sắc nét ngay tại x = h',
  },
  {
    name: 'Sóng tắt dần (Hàm mũ)',
    formula: 'y = A*sin(x)*exp(-k*x)',
    note: 'Biên độ nhỏ dần theo trục Ox để luồn qua khe hẹp',
  },
];

export const HelpModal: React.FC<HelpModalProps> = ({ open, onClose }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sổ tay công thức hàm số"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between border-b px-5 py-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-5 w-5" style={{ color: 'var(--accent-primary)' }} />
            <h2 className="text-base font-bold">Sổ Tay Công Thức & Luật Chơi</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng sổ tay"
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

        <div className="space-y-4 overflow-y-auto p-5 text-sm">
          <div
            className="rounded-xl border p-3.5 text-xs leading-relaxed"
            style={{
              backgroundColor: 'var(--bg-chrome)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <strong style={{ color: 'var(--text-primary)' }}>Luật chơi:</strong> Pháo đặt tại gốc tọa độ{' '}
            <span className="font-mono-math">O(0, 0)</span>. Hàm số{' '}
            <span className="font-mono-math">y = f(x)</span> phải đi qua gần gốc{' '}
            <span className="font-mono-math">(|f(0)| ≤ 0.35)</span>. Đạn bay dọc theo đồ thị và bị chặn
            khi chạm tường hoặc hết <strong>quãng đường bay tối đa</strong>. Nhấn{' '}
            <span className="font-mono-math">Enter</span> để bắn, phím mũi tên{' '}
            <span className="font-mono-math">↑ / ↓</span> để gọi lại công thức cũ.
          </div>

          <div className="overflow-hidden rounded-xl border" style={{ borderColor: 'var(--border-subtle)' }}>
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr style={{ backgroundColor: 'var(--bg-chrome)', color: 'var(--text-secondary)' }}>
                  <th className="px-3 py-2.5 font-semibold">Dạng hàm</th>
                  <th className="px-3 py-2.5 font-semibold">Cú pháp</th>
                  <th className="px-3 py-2.5 font-semibold">Mẹo áp dụng</th>
                </tr>
              </thead>
              <tbody>
                {CHEAT_ROWS.map((row) => (
                  <tr
                    key={row.name}
                    className="border-t"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <td className="px-3 py-2.5 font-medium">{row.name}</td>
                    <td
                      className="px-3 py-2.5 font-mono-math font-semibold"
                      style={{ color: 'var(--accent-primary)' }}
                    >
                      {row.formula}
                    </td>
                    <td className="px-3 py-2.5" style={{ color: 'var(--text-secondary)' }}>
                      {row.note}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
