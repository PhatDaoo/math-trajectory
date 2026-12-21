import React, { useEffect, useRef, useState } from 'react';
import { sampleAtArcLength } from '../engine/trajectory';
import type {
  GameMode,
  SandboxTool,
  TargetState,
  ThemeMode,
  TrajectoryResult,
  WallDef,
} from '../engine/types';

export interface ActiveShot {
  id: number;
  trajectory: TrajectoryResult;
  currentArc: number;
  speed: number; // world units per second
  triggeredHitIds: Set<string>;
  wallImpactPlayed: boolean;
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
  activeShot: ActiveShot | null;
  lastTrail: TrajectoryResult | null;
  sandboxTool: SandboxTool;
  snapToGrid: boolean;
  onCanvasAction?: (worldX: number, worldY: number) => void;
  onShotProgress?: (dt: number) => void;
}

const WORLD_X_MIN = -0.8;
const WORLD_X_MAX = 10.2;
const WORLD_Y_MIN = -4.2;
const WORLD_Y_MAX = 4.2;

const PALETTES = {
  chalkboard: {
    bg: '#14241E',
    gridMinor: 'rgba(241, 245, 242, 0.06)',
    gridMajor: 'rgba(241, 245, 242, 0.14)',
    axis: 'rgba(241, 245, 242, 0.72)',
    axisLabel: '#A6BEB3',
    preview: '#FACC15',
    previewMuted: 'rgba(250, 204, 21, 0.45)',
    beam: '#38BDF8',
    beamGlow: 'rgba(56, 189, 248, 0.45)',
    lastTrail: 'rgba(56, 189, 248, 0.22)',
    cannon: '#38BDF8',
    cannonFill: '#0D1915',
    target: '#F87171',
    targetFill: 'rgba(248, 113, 113, 0.22)',
    armor: '#C084FC',
    armorFill: 'rgba(192, 132, 252, 0.24)',
    hitRing: '#34D399',
    wallFill: 'rgba(100, 116, 139, 0.28)',
    wallStroke: '#94A3B8',
    wallHatch: 'rgba(148, 163, 184, 0.35)',
    badgeBg: 'rgba(13, 25, 21, 0.86)',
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
    previewMuted: 'rgba(29, 78, 216, 0.45)',
    beam: '#EA580C',
    beamGlow: 'rgba(234, 88, 12, 0.35)',
    lastTrail: 'rgba(234, 88, 12, 0.20)',
    cannon: '#1D4ED8',
    cannonFill: '#FFFFFF',
    target: '#DC2626',
    targetFill: 'rgba(220, 38, 38, 0.14)',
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
  activeShot,
  lastTrail,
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

  // Keep latest props in ref for smooth 60fps loop without recreating rAF
  const stateRef = useRef({
    theme,
    mode,
    targets,
    walls,
    preview,
    previewEnabled,
    activeShot,
    lastTrail,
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
    activeShot,
    lastTrail,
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
        const color = t.hp === 0 ? pal.hitRing : pal.armor;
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

  // Compute uniform pixel-per-unit transform keeping 1:1 aspect ratio so circles stay round
  const getTransform = (width: number, height: number) => {
    const padX = 36;
    const padY = 28;
    const availW = Math.max(100, width - padX * 2);
    const availH = Math.max(100, height - padY * 2);
    const worldW = WORLD_X_MAX - WORLD_X_MIN;
    const worldH = WORLD_Y_MAX - WORLD_Y_MIN;
    const scale = Math.min(availW / worldW, availH / worldH);

    const usedW = worldW * scale;
    const usedH = worldH * scale;
    const offsetX = (width - usedW) / 2 - WORLD_X_MIN * scale;
    const offsetY = (height - usedH) / 2 + WORLD_Y_MAX * scale;

    return {
      scale,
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
          const tr = getTransform(W, H);

          // 1. Background fill
          ctx.fillStyle = pal.bg;
          ctx.fillRect(0, 0, W, H);

          // 2. Grid lines (0.5 minor, 1.0 major)
          const minGX = Math.floor(tr.toWorldX(0));
          const maxGX = Math.ceil(tr.toWorldX(W));
          const minGY = Math.floor(tr.toWorldY(H));
          const maxGY = Math.ceil(tr.toWorldY(0));

          // Minor 0.5 grid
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

          // Major 1.0 grid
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
          for (let gx = Math.max(-1, minGX); gx <= Math.min(10, maxGX); gx++) {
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

          // 4. Walls (hatched blueprint rectangles)
          for (const w of s.walls) {
            const x1 = tr.toScreenX(w.x);
            const y1 = tr.toScreenY(w.y + w.height);
            const pw = w.width * tr.scale;
            const ph = w.height * tr.scale;

            ctx.save();
            ctx.fillStyle = pal.wallFill;
            ctx.fillRect(x1, y1, pw, ph);

            // Diagonal hatching clipped to wall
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

          // 6. Live Preview Trajectory (dashed curve)
          const predictedHitIds = new Set<string>();
          if (s.previewEnabled && s.preview && s.preview.valid && s.preview.points.length > 1) {
            for (const h of s.preview.hits) predictedHitIds.add(h.targetId);

            ctx.save();
            ctx.strokeStyle = pal.preview;
            ctx.lineWidth = 2.4;
            ctx.setLineDash([7, 6]);
            ctx.lineCap = 'round';
            ctx.beginPath();
            s.preview.points.forEach((pt, idx) => {
              const sx = tr.toScreenX(pt.x);
              const sy = tr.toScreenY(pt.y);
              if (idx === 0) ctx.moveTo(sx, sy);
              else ctx.lineTo(sx, sy);
            });
            ctx.stroke();
            ctx.setLineDash([]);

            // Mark stop point if hit wall or arc-limit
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
            ctx.restore();
          }

          // 7. Targets
          for (const t of s.targets) {
            if (t.hp <= 0) continue;
            const sx = tr.toScreenX(t.x);
            const sy = tr.toScreenY(t.y);
            const sr = t.radius * tr.scale;
            const isArmored = t.hp > 1;
            const strokeColor = isArmored ? pal.armor : pal.target;
            const fillColor = isArmored ? pal.armorFill : pal.targetFill;

            // Predicted hit halo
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

            // Target body (geometric bullseye / diamond-circle)
            ctx.save();
            ctx.fillStyle = fillColor;
            ctx.strokeStyle = strokeColor;
            ctx.lineWidth = isArmored ? 3 : 2.2;
            ctx.beginPath();
            ctx.arc(sx, sy, sr, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Inner reticle
            ctx.beginPath();
            ctx.arc(sx, sy, sr * 0.42, 0, Math.PI * 2);
            ctx.stroke();

            // Outer hexagon ring for armored targets (HP = 2)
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

            // Coordinate label pill beneath target
            const label = `(${Number(t.x.toFixed(2))}, ${Number(t.y.toFixed(2))})${isArmored ? ' ×2' : ''}`;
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
            ctx.restore();
          }

          // 8. Active Fired Projectile & Glowing Trail
          if (s.activeShot && s.activeShot.trajectory.points.length > 1) {
            const pts = s.activeShot.trajectory.points;
            const curArc = s.activeShot.currentArc;
            const head = sampleAtArcLength(pts, curArc);

            ctx.save();
            ctx.strokeStyle = pal.beam;
            ctx.lineWidth = 3.2;
            ctx.lineCap = 'round';
            ctx.shadowColor = pal.beamGlow;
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

            // Projectile orb
            const hx = tr.toScreenX(head.x);
            const hy = tr.toScreenY(head.y);
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(hx, hy, 5.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = pal.beam;
            ctx.lineWidth = 2.5;
            ctx.stroke();
            ctx.restore();
          }

          // 9. Origin Launcher O(0, 0)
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
    const tr = getTransform(rect.width, rect.height);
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

      {/* Live cursor coordinate readout */}
      {hoverCoord && (
        <div
          className="pointer-events-none absolute bottom-3 right-3 rounded-lg border px-2.5 py-1 text-xs font-mono-math shadow-sm"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          ({hoverCoord.x.toFixed(2)}, {hoverCoord.y.toFixed(2)})
        </div>
      )}
    </div>
  );
};
