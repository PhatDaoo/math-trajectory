export type ThemeMode = 'chalkboard' | 'paper';
export type GameMode = 'campaign' | 'sandbox';
export type SandboxTool = 'target' | 'armored' | 'wall' | 'eraser';

export interface TargetDef {
  id: string;
  x: number;
  y: number;
  radius?: number;
  hp: number;
}

export interface TargetState extends TargetDef {
  radius: number;
  maxHp: number;
  hitFlash: number;
}

export interface WallDef {
  id: string;
  x: number; // left edge in world units
  y: number; // bottom edge in world units
  width: number;
  height: number;
}

export interface LevelDef {
  id: number;
  chapter: number;
  chapterTitle: string;
  title: string;
  subtitle: string;
  maxShots: number;
  parShots: number;
  maxArcLength: number;
  xMin?: number;
  xMax?: number;
  yMin?: number;
  yMax?: number;
  targets: TargetDef[];
  walls: WallDef[];
  hint: string;
  referenceSolutions: string[];
}

export interface SamplePoint {
  x: number;
  y: number;
  arcLength: number;
}

export interface HitEvent {
  targetId: string;
  x: number;
  y: number;
  arcLength: number;
}

export type StopReason = 'bounds' | 'arc-limit' | 'wall' | 'discontinuity' | 'invalid-origin';

export interface TrajectoryResult {
  valid: boolean;
  originY: number | null;
  originError: string | null;
  points: SamplePoint[];
  totalArcLength: number;
  maxArcLength: number;
  stopReason: StopReason;
  wallHitPoint: { x: number; y: number } | null;
  hits: HitEvent[];
}
