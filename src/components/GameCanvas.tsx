import React, { useEffect, useRef, useState } from 'react';
import { sampleAtArcLength } from '../engine/trajectory';
import type {
  GameMode,
  SandboxTool,
  TargetState,
  ThemeMode,
  TrajectoryResult,
  VersusPlayerId,
  VersusPlayerState,
  WallDef,
} from '../engine/types';

export interface ActiveShot {
  id: number;
  trajectory: TrajectoryResult;
  currentArc: number;
  speed: number; // world units per second
  triggeredHitIds: Set<string>;
  wallImpactPlayed: boolean;
  enemyHitPlayed?: boolean;
  shooterId?: VersusPlayerId;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface GameCanvasProps {
  theme: ThemeMode;
  mode: GameMode;
  targets: TargetState[];
  walls: WallDef[];
  preview: TrajectoryResult | null;
  previewEnabled: boolean;
  previewArcFraction?: number; // 1.0 = full curve, 0.25 = partial fading preview for Versus
  activeShot: ActiveShot | null;
  lastTrail: TrajectoryResult | null;
  versusPlayers?: [VersusPlayerState, VersusPlayerState];
  activeVersusPlayerId?: VersusPlayerId;
  sandboxTool: SandboxTool;
  snapToGrid: boolean;
  onCanvasAction?: (worldX: number, worldY: number) => void;
  onShotProgress?: (dt: number) => void;
}

const DEFAULT_WORLD = { xMin: -0.8, xMax: 10.2, yMin: -4.2, yMax: 4.2 };
const VERSUS_WORLD = { xMin: -6.2, xMax: 6.2, yMin: -4.2, yMax: 4.2 };

const PALETTES = {
  chalkboard: {
    bg: '#14241E',
    gridMinor: 'rgba(241, 245, 242, 0.06)',
    gridMajor: 'rgba(241, 245, 242, 0.14)',
    axis: 'rgba(241, 245, 242, 0.72)',
    axisLabel: '#A6BEB3',
    preview: '#FACC15',
    beam: '#38BDF8',
    beamP2: '#FB7185',
    beamGlow: 'rgba(56, 189, 248, 0.45)',
    beamGlowP2: 'rgba(251, 113, 133, 0.45)',
    lastTrail: 'rgba(56, 189, 248, 0.22)',
    cannon: '#38BDF8',
    cannonP2: '#FB7185',
    cannonFill: '#0D1915',
    target: '#F87171',
    targetFill: 'rgba(248, 113, 113, 0.22)',
    gold: '#FACC15',
    goldFill: 'rgba(250, 204, 21, 0.24)',
    armor: '#C084FC',
    armorFill: 'rgba(192, 132, 252, 0.24)',
    hitRing: '#34D399',
    wallFill: 'rgba(100, 116, 139, 0.28)',
    wallStroke: '#94A3B8',
    wallHatch: 'rgba(148, 163, 184, 0.35)',
    badgeBg: 'rgba(13, 25, 21, 0.88)',
    badgeText: '#F1F5F2',
    crosshair: 'rgba(241, 245, 242, 0.3)',
  },
  paper: {
    bg: '#F9F7F1',
    gridMinor: 'rgba(37, 99, 235, 0.08)',
    gridMajor: 'rgba(37, 99, 235, 0.18)',
    axis: '#1E293B',
    axisLabel: '#475569',
    preview: '#1D4ED8',
    beam: '#0284C7',
    beamP2: '#DC2626',
    beamGlow: 'rgba(2, 132, 199, 0.35)',
    beamGlowP2: 'rgba(220, 38, 38, 0.35)',
    lastTrail: 'rgba(234, 88, 12, 0.20)',
    cannon: '#1D4ED8',
    cannonP2: '#DC2626',
    cannonFill: '#FFFFFF',
    target: '#DC2626',
    targetFill: 'rgba(220, 38, 38, 0.14)',
    gold: '#D97706',
    goldFill: 'rgba(217, 119, 6, 0.18)',
    armor: '#7C3AED',
    armorFill: 'rgba(124, 58, 237, 0.16)',
    hitRing: '#059669',
    wallFill: 'rgba(71, 85, 105, 0.16)',
    wallStroke: '#475569',
    wallHatch: 'rgba(71, 85, 105, 0.28)',
    badgeBg: 'rgba(255, 255, 255, 0.92)',
    badgeText: '#16202A',
    crosshair: 'rgba(29, 78, 216, 0.28)',
  },
};

export const GameCanvas: React.FC<GameCanvasProps> = ({
  theme,
  mode,
  targets,
  walls,
  preview,
  previewEnabled,
  previewArcFraction = 1,
  activeShot,
  lastTrail,
  versusPlayers,
  activeVersusPlayerId = 1,
  sandboxTool,
  snapToGrid,
  onCanvasAction,
  onShotProgress,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const prevHpMapRef = useRef<Map<string, number>>(new Map());
  const [hoverCoord, setHoverCoord] = useState<{ x: number; y: number } | null>(null);

  const stateRef = useRef({
    theme,
    mode,
    targets,
    walls,
    preview,
    previewEnabled,
    previewArcFraction,
    activeShot,
    lastTrail,
    versusPlayers,
    activeVersusPlayerId,
    hoverCoord,
    sandboxTool,
    snapToGrid,
    onShotProgress,
  });

  stateRef.current = {
    theme,
    mode,
    targets,
    walls,
    preview,
    previewEnabled,
    previewArcFraction,
    activeShot,
    lastTrail,
    versusPlayers,
    activeVersusPlayerId,
    hoverCoord,
    sandboxTool,
    snapToGrid,
    onShotProgress,
  };

  // Spawn chalk/ink burst particles when target HP drops
  useEffect(() => {
    const prevMap = prevHpMapRef.current;
    const pal = PALETTES[theme];
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    for (const t of targets) {
      const prevHp = prevMap.get(t.id);
      if (prevHp !== undefined && t.hp < prevHp && !reducedMotion) {
        const count = t.hp === 0 ? 18 : 10;
        const color =
          (t.points ?? 0) >= 3 ? pal.gold : t.hp === 0 ? pal.hitRing : pal.armor;
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
          const speed = 1.2 + Math.random() * 2.6;
          particlesRef.current.push({
            x: t.x,
            y: t.y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 0.45 + Math.random() * 0.25,
            maxLife: 0.7,
            color,
            size: 2.5 + Math.random() * 2.5,
          });
        }
      }
      prevMap.set(t.id, t.hp);
    }
  }, [targets, theme]);

  const getTransform = (width: number, height: number, currentMode: GameMode) => {
    const wb = currentMode === 'versus' ? VERSUS_WORLD : DEFAULT_WORLD;
    const padX = 32;
    const padY = 26;
    const availW = Math.max(100, width - padX * 2);
    const availH = Math.max(100, height - padY * 2);
    const worldW = wb.xMax - wb.xMin;
    const worldH = wb.yMax - wb.yMin;
    const scale = Math.min(availW / worldW, availH / worldH);

    const usedW = worldW * scale;
    const usedH = worldH * scale;
    const offsetX = (width - usedW) / 2 - wb.xMin * scale;
    const offsetY = (height - usedH) / 2 + wb.yMax * scale;

    return {
      scale,
      wb,
      toScreenX: (wx: number) => offsetX + wx * scale,
      toScreenY: (wy: number) => offsetY - wy * scale,
      toWorldX: (sx: number) => (sx - offsetX) / scale,
      toWorldY: (sy: number) => (offsetY - sy) / scale,
    };
  };

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const s = stateRef.current;
      if (s.activeShot && s.onShotProgress) {
        s.onShotProgress(dt);
      }

      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (canvas && container) {
        const rect = container.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        const targetW = Math.max(1, Math.floor(rect.width * dpr));
        const targetH = Math.max(1, Math.floor(rect.height * dpr));

        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          const W = rect.width;
          const H = rect.height;
          const pal = PALETTES[s.theme];
          const tr = getTransform(W, H, s.mode);

          // 1. Background
          ctx.fillStyle = pal.bg;
          ctx.fillRect(0, 0, W, H);

          // 2. Grid lines
          const minGX = Math.floor(tr.toWorldX(0));
          const maxGX = Math.ceil(tr.toWorldX(W));
          const minGY = Math.floor(tr.toWorldY(H));
          const maxGY = Math.ceil(tr.toWorldY(0));

          ctx.beginPath();
          ctx.strokeStyle = pal.gridMinor;
          ctx.lineWidth = 1;
          for (let gx = minGX; gx <= maxGX; gx += 0.5) {
            if (Math.abs(gx % 1) < 0.01) continue;
            const sx = tr.toScreenX(gx);
            ctx.moveTo(sx, 0);
            ctx.lineTo(sx, H);
          }
          for (let gy = minGY; gy <= maxGY; gy += 0.5) {
            if (Math.abs(gy % 1) < 0.01) continue;
            const sy = tr.toScreenY(gy);
            ctx.moveTo(0, sy);
            ctx.lineTo(W, sy);
          }
          ctx.stroke();

          ctx.beginPath();
          ctx.strokeStyle = pal.gridMajor;
          ctx.lineWidth = 1;
          for (let gx = minGX; gx <= maxGX; gx += 1) {
            const sx = tr.toScreenX(gx);
            ctx.moveTo(sx, 0);
            ctx.lineTo(sx, H);
          }
          for (let gy = minGY; gy <= maxGY; gy += 1) {
            const sy = tr.toScreenY(gy);
            ctx.moveTo(0, sy);
            ctx.lineTo(W, sy);
          }
          ctx.stroke();

          // 3. Axes Ox & Oy
          const ox = tr.toScreenX(0);
          const oy = tr.toScreenY(0);
          ctx.strokeStyle = pal.axis;
          ctx.lineWidth = 1.75;
          ctx.beginPath();
          ctx.moveTo(0, oy);
          ctx.lineTo(W, oy);
          ctx.moveTo(ox, 0);
          ctx.lineTo(ox, H);
          ctx.stroke();

          // Axis arrows
          ctx.fillStyle = pal.axis;
          ctx.beginPath();
          ctx.moveTo(W - 8, oy);
          ctx.lineTo(W - 18, oy - 5);
          ctx.lineTo(W - 18, oy + 5);
          ctx.closePath();
          ctx.fill();

          ctx.beginPath();
          ctx.moveTo(ox, 8);
          ctx.lineTo(ox - 5, 18);
          ctx.lineTo(ox + 5, 18);
          ctx.closePath();
          ctx.fill();

          // Axis labels
          ctx.font = '600 11px "JetBrains Mono", monospace';
          ctx.fillStyle = pal.axisLabel;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          const xTickMin = s.mode === 'versus' ? -6 : -1;
          const xTickMax = s.mode === 'versus' ? 6 : 10;
          for (let gx = Math.max(xTickMin, minGX); gx <= Math.min(xTickMax, maxGX); gx++) {
            if (gx === 0) continue;
            const sx = tr.toScreenX(gx);
            if (sx > 18 && sx < W - 26) {
              ctx.fillText(String(gx), sx, oy + 6);
            }
          }
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          for (let gy = Math.max(-4, minGY); gy <= Math.min(4, maxGY); gy++) {
            if (gy === 0) continue;
            const sy = tr.toScreenY(gy);
            if (sy > 20 && sy < H - 18) {
              ctx.fillText(String(gy), ox - 8, sy);
            }
          }
          ctx.textAlign = 'right';
          ctx.textBaseline = 'top';
          ctx.fillText('O', ox - 7, oy + 6);

          ctx.textAlign = 'right';
          ctx.textBaseline = 'bottom';
          ctx.font = '700 12px "JetBrains Mono", monospace';
          ctx.fillText('x', W - 12, oy - 8);
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText('y', ox + 9, 10);

          // 4. Walls
          for (const w of s.walls) {
            const x1 = tr.toScreenX(w.x);
            const y1 = tr.toScreenY(w.y + w.height);
            const pw = w.width * tr.scale;
            const ph = w.height * tr.scale;

            ctx.save();
            ctx.fillStyle = pal.wallFill;
            ctx.fillRect(x1, y1, pw, ph);

            ctx.beginPath();
            ctx.rect(x1, y1, pw, ph);
            ctx.clip();
            ctx.strokeStyle = pal.wallHatch;
            ctx.lineWidth = 1;
            const step = 10;
            for (let d = -ph; d < pw + ph; d += step) {
              ctx.moveTo(x1 + d, y1);
              ctx.lineTo(x1 + d + ph, y1 + ph);
            }
            ctx.stroke();
            ctx.restore();

            ctx.strokeStyle = pal.wallStroke;
            ctx.lineWidth = 1.75;
            ctx.strokeRect(x1, y1, pw, ph);
          }

          // 5. Previous fired trajectory ghost trail
          if (s.lastTrail && s.lastTrail.points.length > 1) {
            ctx.save();
            ctx.strokeStyle = pal.lastTrail;
            ctx.lineWidth = 2;
            ctx.beginPath();
            s.lastTrail.points.forEach((pt, idx) => {
              const sx = tr.toScreenX(pt.x);
              const sy = tr.toScreenY(pt.y);
              if (idx === 0) ctx.moveTo(sx, sy);
              else ctx.lineTo(sx, sy);
            });
            ctx.stroke();
            ctx.restore();
          }

          // 6. Live Preview Trajectory (full in Campaign/Sandbox, 25% fading in Versus)
          const predictedHitIds = new Set<string>();
          const isPartialPreview = s.previewArcFraction < 0.99;

          if (s.previewEnabled && s.preview && s.preview.valid && s.preview.points.length > 1) {
            const previewArcCap = isPartialPreview
              ? Math.min(s.preview.totalArcLength, s.preview.maxArcLength * s.previewArcFraction)
              : s.preview.totalArcLength;

            if (!isPartialPreview) {
              for (const h of s.preview.hits) predictedHitIds.add(h.targetId);
            }

            ctx.save();
            ctx.lineCap = 'round';
            if (isPartialPreview) {
              // Draw segmented fading dashed curve for 25% Gunny-style preview
              const pts = s.preview.points;
              ctx.lineWidth = 2.6;
              for (let i = 1; i < pts.length; i++) {
                const a = pts[i - 1];
                const b = pts[i];
                if (a.arcLength > previewArcCap) break;
                const progress = a.arcLength / Math.max(previewArcCap, 0.001);
                const alpha = Math.max(0.06, 1 - progress * 0.92);
                ctx.globalAlpha = alpha;
                ctx.strokeStyle =
                  s.mode === 'versus' && s.activeVersusPlayerId === 2
                    ? pal.cannonP2
                    : pal.preview;
                ctx.setLineDash([6, 5]);
                ctx.beginPath();
                ctx.moveTo(tr.toScreenX(a.x), tr.toScreenY(a.y));
                ctx.lineTo(tr.toScreenX(b.x), tr.toScreenY(b.y));
                ctx.stroke();
              }
              ctx.setLineDash([]);
              ctx.globalAlpha = 1;
            } else {
              ctx.strokeStyle = pal.preview;
              ctx.lineWidth = 2.4;
              ctx.setLineDash([7, 6]);
              ctx.beginPath();
              s.preview.points.forEach((pt, idx) => {
                const sx = tr.toScreenX(pt.x);
                const sy = tr.toScreenY(pt.y);
                if (idx === 0) ctx.moveTo(sx, sy);
                else ctx.lineTo(sx, sy);
              });
              ctx.stroke();
              ctx.setLineDash([]);

              const endPt = s.preview.points[s.preview.points.length - 1];
              if (s.preview.stopReason === 'wall' || s.preview.stopReason === 'arc-limit') {
                const ex = tr.toScreenX(endPt.x);
                const ey = tr.toScreenY(endPt.y);
                ctx.strokeStyle =
                  s.preview.stopReason === 'wall' ? pal.target : pal.preview;
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(ex - 5, ey - 5);
                ctx.lineTo(ex + 5, ey + 5);
                ctx.moveTo(ex + 5, ey - 5);
                ctx.lineTo(ex - 5, ey + 5);
                ctx.stroke();
              }
            }
            ctx.restore();
          }

          // 7. Targets
          for (const t of s.targets) {
            if (t.hp <= 0) continue;
            const sx = tr.toScreenX(t.x);
            const sy = tr.toScreenY(t.y);
            const sr = t.radius * tr.scale;
            const isArmored = t.hp > 1;
            const isGold = s.mode === 'versus' && (t.points ?? 1) >= 3;
            const strokeColor = isGold ? pal.gold : isArmored ? pal.armor : pal.target;
            const fillColor = isGold ? pal.goldFill : isArmored ? pal.armorFill : pal.targetFill;

            if (predictedHitIds.has(t.id)) {
              ctx.save();
              ctx.strokeStyle = pal.hitRing;
              ctx.lineWidth = 2;
              ctx.setLineDash([4, 3]);
              ctx.beginPath();
              ctx.arc(sx, sy, sr + 6, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }

            ctx.save();
            ctx.fillStyle = fillColor;
            ctx.strokeStyle = strokeColor;
            ctx.lineWidth = isArmored || isGold ? 2.8 : 2.2;
            ctx.beginPath();
            ctx.arc(sx, sy, sr, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            if (s.mode === 'versus' && t.points) {
              ctx.fillStyle = strokeColor;
              ctx.font = '700 12px "JetBrains Mono", monospace';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(`+${t.points}`, sx, sy + 0.5);
            } else {
              ctx.beginPath();
              ctx.arc(sx, sy, sr * 0.42, 0, Math.PI * 2);
              ctx.stroke();

              if (isArmored) {
                ctx.beginPath();
                for (let i = 0; i < 6; i++) {
                  const a = (Math.PI / 3) * i - Math.PI / 6;
                  const px = sx + Math.cos(a) * (sr + 3);
                  const py = sy + Math.sin(a) * (sr + 3);
                  if (i === 0) ctx.moveTo(px, py);
                  else ctx.lineTo(px, py);
                }
                ctx.closePath();
                ctx.stroke();
              }

              const label = `(${Number(t.x.toFixed(2))}, ${Number(t.y.toFixed(2))})${isArmored ? ` ×${t.hp}` : ''}`;
              ctx.font = '600 11px "JetBrains Mono", monospace';
              const textW = ctx.measureText(label).width;
              const pillW = textW + 10;
              const pillH = 18;
              const pillX = sx - pillW / 2;
              const pillY = sy + sr + 7;

              ctx.fillStyle = pal.badgeBg;
              ctx.beginPath();
              ctx.roundRect(pillX, pillY, pillW, pillH, 5);
              ctx.fill();
              ctx.strokeStyle = strokeColor;
              ctx.lineWidth = 1;
              ctx.stroke();

              ctx.fillStyle = pal.badgeText;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(label, sx, pillY + pillH / 2 + 0.5);
            }
            ctx.restore();
          }

          // 8. Active Fired Projectile & Glowing Trail
          if (s.activeShot && s.activeShot.trajectory.points.length > 1) {
            const pts = s.activeShot.trajectory.points;
            const curArc = s.activeShot.currentArc;
            const head = sampleAtArcLength(pts, curArc);
            const isP2 = s.activeShot.shooterId === 2;
            const beamCol = isP2 ? pal.beamP2 : pal.beam;
            const glowCol = isP2 ? pal.beamGlowP2 : pal.beamGlow;

            ctx.save();
            ctx.strokeStyle = beamCol;
            ctx.lineWidth = 3.2;
            ctx.lineCap = 'round';
            ctx.shadowColor = glowCol;
            ctx.shadowBlur = 10;
            ctx.beginPath();
            let started = false;
            for (const pt of pts) {
              if (pt.arcLength > curArc) break;
              const sx = tr.toScreenX(pt.x);
              const sy = tr.toScreenY(pt.y);
              if (!started) {
                ctx.moveTo(sx, sy);
                started = true;
              } else {
                ctx.lineTo(sx, sy);
              }
            }
            ctx.lineTo(tr.toScreenX(head.x), tr.toScreenY(head.y));
            ctx.stroke();

            const hx = tr.toScreenX(head.x);
            const hy = tr.toScreenY(head.y);
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(hx, hy, 5.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = beamCol;
            ctx.lineWidth = 2.5;
            ctx.stroke();
            ctx.restore();
          }

          // 9. Cannons (Single Origin in Campaign/Sandbox OR Dual Opposing Cannons in Versus)
          if (s.mode === 'versus' && s.versusPlayers) {
            for (const p of s.versusPlayers) {
              const cx = tr.toScreenX(p.x);
              const cy = tr.toScreenY(p.y);
              const col = p.id === 1 ? pal.cannon : pal.cannonP2;
              const isActive = p.id === s.activeVersusPlayerId;

              ctx.save();
              if (isActive) {
                ctx.strokeStyle = col;
                ctx.globalAlpha = 0.4;
                ctx.lineWidth = 2;
                ctx.setLineDash([4, 4]);
                ctx.beginPath();
                ctx.arc(cx, cy, 20, 0, Math.PI * 2);
                ctx.stroke();
                ctx.setLineDash([]);
                ctx.globalAlpha = 1;
              }

              // Cannon body
              ctx.fillStyle = pal.cannonFill;
              ctx.strokeStyle = col;
              ctx.lineWidth = 2.8;
              ctx.beginPath();
              ctx.arc(cx, cy, 13, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();

              // Barrel pointer
              ctx.strokeStyle = col;
              ctx.lineWidth = 3.5;
              ctx.beginPath();
              ctx.moveTo(cx, cy);
              ctx.lineTo(cx + p.direction * 16, cy);
              ctx.stroke();

              ctx.fillStyle = col;
              ctx.beginPath();
              ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
              ctx.fill();

              // Name pill above cannon
              ctx.font = '700 11px "JetBrains Mono", monospace';
              ctx.fillStyle = pal.badgeBg;
              const tag = p.id === 1 ? 'P1' : p.isBot ? 'BOT' : 'P2';
              const tw = ctx.measureText(tag).width + 10;
              ctx.beginPath();
              ctx.roundRect(cx - tw / 2, cy - 34, tw, 17, 4);
              ctx.fill();
              ctx.strokeStyle = col;
              ctx.lineWidth = 1;
              ctx.stroke();
              ctx.fillStyle = col;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(tag, cx, cy - 25.5);
              ctx.restore();
            }
          } else {
            ctx.save();
            ctx.fillStyle = pal.cannonFill;
            ctx.strokeStyle = pal.cannon;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(ox, oy, 11, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = pal.cannon;
            ctx.beginPath();
            ctx.arc(ox, oy, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // 10. Chalk Particles
          const parts = particlesRef.current;
          for (let i = parts.length - 1; i >= 0; i--) {
            const p = parts[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.life -= dt;
            if (p.life <= 0) {
              parts.splice(i, 1);
              continue;
            }
            const alpha = Math.max(0, p.life / p.maxLife);
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(tr.toScreenX(p.x), tr.toScreenY(p.y), p.size, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // 11. Hover Crosshair & Sandbox Ghost Preview
          if (s.hoverCoord) {
            const hx = tr.toScreenX(s.hoverCoord.x);
            const hy = tr.toScreenY(s.hoverCoord.y);
            ctx.save();
            ctx.strokeStyle = pal.crosshair;
            ctx.lineWidth = 1;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(hx, 0);
            ctx.lineTo(hx, H);
            ctx.moveTo(0, hy);
            ctx.lineTo(W, hy);
            ctx.stroke();
            ctx.setLineDash([]);

            if (s.mode === 'sandbox') {
              if (s.sandboxTool === 'target' || s.sandboxTool === 'armored') {
                ctx.strokeStyle = s.sandboxTool === 'armored' ? pal.armor : pal.target;
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.arc(hx, hy, 0.42 * tr.scale, 0, Math.PI * 2);
                ctx.stroke();
              } else if (s.sandboxTool === 'wall') {
                const pw = 0.8 * tr.scale;
                const ph = 2.0 * tr.scale;
                ctx.strokeStyle = pal.wallStroke;
                ctx.lineWidth = 1.5;
                ctx.strokeRect(hx - pw / 2, hy - ph / 2, pw, ph);
              }
            }
            ctx.restore();
          }

          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const mapPointerToWorld = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const tr = getTransform(rect.width, rect.height, mode);
    let wx = tr.toWorldX(e.clientX - rect.left);
    let wy = tr.toWorldY(e.clientY - rect.top);
    if (mode === 'sandbox' && snapToGrid) {
      wx = Math.round(wx * 2) / 2;
      wy = Math.round(wy * 2) / 2;
    } else {
      wx = Math.round(wx * 20) / 20;
      wy = Math.round(wy * 20) / 20;
    }
    return { x: wx, y: wy };
  };

  const activeVersusCannon = versusPlayers?.find((p) => p.id === activeVersusPlayerId);
  const localForwardDist =
    mode === 'versus' && hoverCoord && activeVersusCannon
      ? (hoverCoord.x - activeVersusCannon.x) * activeVersusCannon.direction
      : null;

  return (
    <div
      ref={containerRef}
      className="relative flex-1 w-full h-full overflow-hidden select-none"
    >
      <canvas
        ref={canvasRef}
        onMouseMove={(e) => setHoverCoord(mapPointerToWorld(e))}
        onMouseLeave={() => setHoverCoord(null)}
        onClick={(e) => {
          if (mode !== 'sandbox' || !onCanvasAction) return;
          const pt = mapPointerToWorld(e);
          if (pt) onCanvasAction(pt.x, pt.y);
        }}
        className={`block w-full h-full ${mode === 'sandbox' ? 'cursor-crosshair' : 'cursor-default'}`}
        aria-label="Bảng tọa độ Oxy hiển thị mục tiêu và đồ thị hàm số"
      />

      {hoverCoord && (
        <div
          className="pointer-events-none absolute bottom-3 right-3 rounded-lg border px-2.5 py-1 text-xs font-mono-math shadow-sm"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          {localForwardDist !== null
            ? `d = ${localForwardDist.toFixed(1)}, y = ${hoverCoord.y.toFixed(1)}`
            : `(${hoverCoord.x.toFixed(2)}, ${hoverCoord.y.toFixed(2)})`}
        </div>
      )}
    </div>
  );
};
