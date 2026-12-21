import type { TargetDef, WallDef } from './types';

export interface VersusArenaDef {
  id: number;
  name: string;
  description: string;
  baseArcLength: number;
  walls: WallDef[];
  targets: TargetDef[];
}

export const VERSUS_BOUNDS = {
  xMin: -6.2,
  xMax: 6.2,
  yMin: -4.2,
  yMax: 4.2,
};

export const P1_CANNON = { x: -5.2, y: 0, direction: 1 as const, radius: 0.45 };
export const P2_CANNON = { x: 5.2, y: 0, direction: -1 as const, radius: 0.45 };

export const VERSUS_ARENAS: VersusArenaDef[] = [
  {
    id: 0,
    name: 'Tường Trung Tâm',
    description: 'Bức tường chắn giữa sân — lý tưởng cho cầu vồng Parabol hoặc chữ V.',
    baseArcLength: 17,
    walls: [{ id: 'vw-0-1', x: -0.45, y: -1.6, width: 0.9, height: 3.2 }],
    targets: [
      { id: 'vt-0-1', x: 0, y: 2.6, hp: 1, points: 3 },
      { id: 'vt-0-2', x: 0, y: -2.6, hp: 1, points: 3 },
      { id: 'vt-0-3', x: -2.5, y: 1.8, hp: 1, points: 1 },
      { id: 'vt-0-4', x: 2.5, y: 1.8, hp: 1, points: 1 },
      { id: 'vt-0-5', x: -2.5, y: -1.8, hp: 1, points: 1 },
      { id: 'vt-0-6', x: 2.5, y: -1.8, hp: 1, points: 1 },
      { id: 'vt-0-7', x: -1.8, y: 0, hp: 1, points: 2 },
      { id: 'vt-0-8', x: 1.8, y: 0, hp: 1, points: 2 },
    ],
  },
  {
    id: 1,
    name: 'Hẻm Núi So Le',
    description: 'Hai cột chắn so le trên/dưới — đất diễn của Sóng Sin và đường cong tinh tế.',
    baseArcLength: 19,
    walls: [
      { id: 'vw-1-1', x: -2.1, y: -4.2, width: 0.7, height: 5.0 },
      { id: 'vw-1-2', x: 1.4, y: -0.8, width: 0.7, height: 5.0 },
    ],
    targets: [
      { id: 'vt-1-1', x: -1.75, y: 2.2, hp: 1, points: 2 },
      { id: 'vt-1-2', x: 1.75, y: -2.2, hp: 1, points: 2 },
      { id: 'vt-1-3', x: 0, y: 0, hp: 1, points: 3 },
      { id: 'vt-1-4', x: 0, y: 2.8, hp: 1, points: 2 },
      { id: 'vt-1-5', x: 0, y: -2.8, hp: 1, points: 2 },
      { id: 'vt-1-6', x: -3.4, y: 1.4, hp: 1, points: 1 },
      { id: 'vt-1-7', x: 3.4, y: -1.4, hp: 1, points: 1 },
    ],
  },
  {
    id: 2,
    name: 'Pháo Đài Kép',
    description: 'Hai bức tường thấp bảo vệ đôi bên, để ngỏ khe giữa và tầng cao.',
    baseArcLength: 18,
    walls: [
      { id: 'vw-2-1', x: -2.8, y: -1.1, width: 0.65, height: 2.2 },
      { id: 'vw-2-2', x: 2.15, y: -1.1, width: 0.65, height: 2.2 },
    ],
    targets: [
      { id: 'vt-2-1', x: 0, y: 2.4, hp: 1, points: 3 },
      { id: 'vt-2-2', x: 0, y: -2.4, hp: 1, points: 3 },
      { id: 'vt-2-3', x: 0, y: 0, hp: 1, points: 2 },
      { id: 'vt-2-4', x: -2.5, y: 2.2, hp: 1, points: 2 },
      { id: 'vt-2-5', x: 2.5, y: 2.2, hp: 1, points: 2 },
      { id: 'vt-2-6', x: -2.5, y: -2.2, hp: 1, points: 1 },
      { id: 'vt-2-7', x: 2.5, y: -2.2, hp: 1, points: 1 },
    ],
  },
  {
    id: 3,
    name: 'Đấu Trường Mở',
    description: 'Không tường cản lớn, chỉ có 2 trụ nhỏ — tốc độ cao và combo ăn nhiều mục tiêu!',
    baseArcLength: 17,
    walls: [
      { id: 'vw-3-1', x: -0.35, y: 1.3, width: 0.7, height: 1.0 },
      { id: 'vw-3-2', x: -0.35, y: -2.3, width: 0.7, height: 1.0 },
    ],
    targets: [
      { id: 'vt-3-1', x: 0, y: 3.1, hp: 1, points: 3 },
      { id: 'vt-3-2', x: 0, y: -3.1, hp: 1, points: 3 },
      { id: 'vt-3-3', x: 0, y: 0, hp: 1, points: 2 },
      { id: 'vt-3-4', x: -2.6, y: 1.5, hp: 1, points: 1 },
      { id: 'vt-3-5', x: 2.6, y: 1.5, hp: 1, points: 1 },
      { id: 'vt-3-6', x: -2.6, y: -1.5, hp: 1, points: 1 },
      { id: 'vt-3-7', x: 2.6, y: -1.5, hp: 1, points: 1 },
    ],
  },
];
