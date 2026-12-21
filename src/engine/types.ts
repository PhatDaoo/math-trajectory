export type ThemeMode = 'chalkboard' | 'paper';
export type GameMode = 'campaign' | 'versus' | 'sandbox';
export type SandboxTool = 'target' | 'armored' | 'wall' | 'eraser';

export interface TargetDef {
  id: string;
  x: number;
  y: number;
  radius?: number;
  hp: number;
  points?: number; // used in Versus mode (+1, +2, +3)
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

export type StopReason =
  | 'bounds'
  | 'arc-limit'
  | 'wall'
  | 'enemy-cannon'
  | 'discontinuity'
  | 'invalid-origin';

export interface TrajectoryOrigin {
  x: number;
  y: number;
  direction: 1 | -1; // 1 = shoot right (+x), -1 = shoot left (-x)
}

export interface CannonTarget {
  x: number;
  y: number;
  radius: number;
}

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
  enemyHit: { x: number; y: number; arcLength: number } | null;
}

// ================= VERSUS MODE TYPES =================

export type VersusOpponent = 'local' | 'bot-easy' | 'bot-medium' | 'bot-hard';
export type VersusRuleset = 'duel' | 'bounty';
export type VersusPlayerId = 1 | 2;
export type FunctionCardId = 'linear' | 'parabola' | 'sine' | 'abs';

export interface VersusPlayerState {
  id: VersusPlayerId;
  name: string;
  isBot: boolean;
  x: number;
  y: number;
  direction: 1 | -1;
  hp: number;
  maxHp: number;
  score: number;
  shotsTaken: number;
}

export interface VersusConfig {
  opponent: VersusOpponent;
  ruleset: VersusRuleset;
  turnSeconds: number; // 0 = unlimited, 15, 20
  arenaIndex: number;
}
