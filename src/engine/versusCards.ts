import type { FunctionCardId } from './types';

export interface CardParamDef {
  key: 'a' | 'b';
  label: string;
  symbol: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
}

export interface FunctionCardDef {
  id: FunctionCardId;
  name: string;
  formulaPreview: string;
  description: string;
  params: CardParamDef[];
  buildExpression: (p: { a: number; b: number }) => string;
  buildLatex: (p: { a: number; b: number }) => string;
}

function fmt(n: number): string {
  const r = Math.round(n * 100) / 100;
  return Object.is(r, -0) ? '0' : String(r);
}

export const VERSUS_CARDS: FunctionCardDef[] = [
  {
    id: 'linear',
    name: 'Đường Thẳng',
    formulaPreview: 'a x',
    description: 'Bắn thẳng nhanh, ít tốn tầm bay',
    params: [
      {
        key: 'a',
        label: 'Độ dốc',
        symbol: 'a',
        min: -0.8,
        max: 0.8,
        step: 0.05,
        defaultValue: 0,
      },
    ],
    buildExpression: ({ a }) => `${fmt(a)}*x`,
    buildLatex: ({ a }) => `${fmt(a)}x`,
  },
  {
    id: 'parabola',
    name: 'Parabol',
    formulaPreview: 'a x^{2} + b x',
    description: 'Bắn cầu vồng vượt tường cản',
    params: [
      {
        key: 'a',
        label: 'Độ cong',
        symbol: 'a',
        min: -0.25,
        max: 0.25,
        step: 0.01,
        defaultValue: -0.1,
      },
      {
        key: 'b',
        label: 'Góc phóng',
        symbol: 'b',
        min: -1.8,
        max: 1.8,
        step: 0.05,
        defaultValue: 1.05,
      },
    ],
    buildExpression: ({ a, b }) => `${fmt(a)}*x^2 + (${fmt(b)})*x`,
    buildLatex: ({ a, b }) => {
      const bVal = Math.round(b * 100) / 100;
      const bPart = bVal >= 0 ? `+ ${fmt(bVal)}x` : `- ${fmt(Math.abs(bVal))}x`;
      return `${fmt(a)}x^{2} ${bPart}`;
    },
  },
  {
    id: 'sine',
    name: 'Sóng Sin',
    formulaPreview: 'A \\sin(b x)',
    description: 'Uốn lượn luồn lách nhiều tường',
    params: [
      {
        key: 'a',
        label: 'Biên độ',
        symbol: 'A',
        min: -3.0,
        max: 3.0,
        step: 0.1,
        defaultValue: 2.0,
      },
      {
        key: 'b',
        label: 'Tần số',
        symbol: 'b',
        min: 0.3,
        max: 1.5,
        step: 0.05,
        defaultValue: 0.6,
      },
    ],
    buildExpression: ({ a, b }) => `${fmt(a)}*sin(${fmt(b)}*x)`,
    buildLatex: ({ a, b }) => `${fmt(a)}\\sin\\left(${fmt(b)}x\\right)`,
  },
  {
    id: 'abs',
    name: 'Chữ V',
    formulaPreview: 'a |x - h| - a h',
    description: 'Bẻ lái sắc nét đánh úp sau tường',
    params: [
      {
        key: 'a',
        label: 'Độ dốc',
        symbol: 'a',
        min: -1.0,
        max: 1.0,
        step: 0.05,
        defaultValue: 0.5,
      },
      {
        key: 'b',
        label: 'Điểm bẻ',
        symbol: 'h',
        min: 2.0,
        max: 8.5,
        step: 0.25,
        defaultValue: 5.25,
      },
    ],
    buildExpression: ({ a, b }) => `${fmt(a)}*abs(x - ${fmt(b)}) - (${fmt(a * b)})`,
    buildLatex: ({ a, b }) => {
      const shift = Math.round(a * b * 100) / 100;
      const tail = shift >= 0 ? `- ${fmt(shift)}` : `+ ${fmt(Math.abs(shift))}`;
      return `${fmt(a)}\\left|x - ${fmt(b)}\\right| ${tail}`;
    },
  },
];

export function getCardById(id: FunctionCardId): FunctionCardDef {
  return VERSUS_CARDS.find((c) => c.id === id) ?? VERSUS_CARDS[1];
}

export function getDefaultCardParams(id: FunctionCardId): { a: number; b: number } {
  const card = getCardById(id);
  const aParam = card.params.find((p) => p.key === 'a');
  const bParam = card.params.find((p) => p.key === 'b');
  return {
    a: aParam?.defaultValue ?? 0,
    b: bParam?.defaultValue ?? 0,
  };
}
