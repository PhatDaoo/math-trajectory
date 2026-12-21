import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Crosshair, RotateCcw, Star, Trophy, XCircle } from 'lucide-react';
import { CAMPAIGN_LEVELS, DEFAULT_TARGET_RADIUS } from './data/levels';
import { loadPersistedState, savePersistedState, type PersistedState } from './data/storage';
import { soundEngine } from './engine/audio';
import { parseMathExpression } from './engine/mathParser';
import { computeTrajectory } from './engine/trajectory';
import type {
  GameMode,
  LevelDef,
  SandboxTool,
  TargetDef,
  TargetState,
  TrajectoryResult,
  WallDef,
} from './engine/types';
import { FormulaConsole } from './components/FormulaConsole';
import { GameCanvas, type ActiveShot } from './components/GameCanvas';
import { HeaderBar } from './components/HeaderBar';
import { HelpModal } from './components/HelpModal';
import { LevelDrawer } from './components/LevelDrawer';
import { SandboxToolbar } from './components/SandboxToolbar';

function createTargetStates(defs: TargetDef[]): TargetState[] {
  return defs.map((t) => ({
    ...t,
    radius: t.radius ?? DEFAULT_TARGET_RADIUS,
    maxHp: t.hp,
    hitFlash: 0,
  }));
}

const DEFAULT_SANDBOX_TARGETS: TargetDef[] = [
  { id: 'sb-1', x: 3, y: 2, hp: 1 },
  { id: 'sb-2', x: 6, y: -1.5, hp: 1 },
  { id: 'sb-3', x: 8.5, y: 1.5, hp: 2 },
];

const DEFAULT_SANDBOX_WALLS: WallDef[] = [
  { id: 'sb-w1', x: 4.5, y: -0.5, width: 0.7, height: 2.2 },
];

export default function App() {
  const [persisted, setPersisted] = useState<PersistedState>(() => loadPersistedState());
  const [mode, setMode] = useState<GameMode>('campaign');
  const [levelsOpen, setLevelsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  // Campaign state
  const currentLevel: LevelDef = useMemo(
    () => CAMPAIGN_LEVELS.find((l) => l.id === persisted.currentLevelId) ?? CAMPAIGN_LEVELS[0],
    [persisted.currentLevelId],
  );
  const [campaignTargets, setCampaignTargets] = useState<TargetState[]>(() =>
    createTargetStates(currentLevel.targets),
  );
  const [shotsUsed, setShotsUsed] = useState(0);
  const [showHint, setShowHint] = useState(false);

  // Sandbox state
  const [sandboxTool, setSandboxTool] = useState<SandboxTool>('target');
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [sandboxMaxArc, setSandboxMaxArc] = useState(24);
  const [sandboxTargetDefs, setSandboxTargetDefs] = useState<TargetDef[]>(DEFAULT_SANDBOX_TARGETS);
  const [sandboxTargets, setSandboxTargets] = useState<TargetState[]>(() =>
    createTargetStates(DEFAULT_SANDBOX_TARGETS),
  );
  const [sandboxWalls, setSandboxWalls] = useState<WallDef[]>(DEFAULT_SANDBOX_WALLS);

  // Formula & History state
  const [expression, setExpression] = useState('0');
  const [history, setHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState<number>(-1);

  // Shot animation state
  const [activeShot, setActiveShot] = useState<ActiveShot | null>(null);
  const [lastTrail, setLastTrail] = useState<TrajectoryResult | null>(null);
  const shotCounterRef = useRef(0);

  // Sync theme to DOM and sound to engine, persist settings
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', persisted.theme);
    soundEngine.enabled = persisted.soundEnabled;
    savePersistedState(persisted);
  }, [persisted]);

  // Reset campaign board whenever level changes
  const resetCampaignLevel = useCallback((lvl: LevelDef) => {
    setCampaignTargets(createTargetStates(lvl.targets));
    setShotsUsed(0);
    setActiveShot(null);
    setLastTrail(null);
    setShowHint(false);
    setExpression(lvl.id === 1 ? '0' : '');
  }, []);

  const handleSelectLevel = useCallback(
    (levelId: number) => {
      const targetLvl = CAMPAIGN_LEVELS.find((l) => l.id === levelId) ?? CAMPAIGN_LEVELS[0];
      setPersisted((prev) => ({ ...prev, currentLevelId: targetLvl.id }));
      setMode('campaign');
      resetCampaignLevel(targetLvl);
    },
    [resetCampaignLevel],
  );

  // Active world data depending on mode
  const activeTargets = mode === 'campaign' ? campaignTargets : sandboxTargets;
  const activeWalls = mode === 'campaign' ? currentLevel.walls : sandboxWalls;
  const activeMaxArc = mode === 'campaign' ? currentLevel.maxArcLength : sandboxMaxArc;

  const remainingTargets = useMemo(
    () => activeTargets.filter((t) => t.hp > 0).length,
    [activeTargets],
  );

  const levelWon = mode === 'campaign' && remainingTargets === 0 && !activeShot;
  const levelLost =
    mode === 'campaign' &&
    remainingTargets > 0 &&
    shotsUsed >= currentLevel.maxShots &&
    !activeShot;

  // Live math parsing & trajectory preview
  const parsed = useMemo(() => parseMathExpression(expression), [expression]);
  const preview = useMemo(() => {
    if (!parsed.ok) return null;
    return computeTrajectory(parsed.evaluate, activeTargets, activeWalls, activeMaxArc);
  }, [parsed, activeTargets, activeWalls, activeMaxArc]);

  const canFire =
    parsed.ok &&
    Boolean(preview?.valid) &&
    !activeShot &&
    !levelWon &&
    !levelLost;

  // Record completion & stars when campaign level is won
  useEffect(() => {
    if (!levelWon) return;
    soundEngine.playVictory();
    const earnedStars =
      shotsUsed <= currentLevel.parShots
        ? 3
        : shotsUsed <= currentLevel.parShots + 1
          ? 2
          : 1;

    setPersisted((prev) => {
      const existing = prev.progress[currentLevel.id];
      const bestStars = Math.max(existing?.stars ?? 0, earnedStars);
      const bestShots = existing
        ? Math.min(existing.bestShots, shotsUsed)
        : shotsUsed;
      return {
        ...prev,
        progress: {
          ...prev.progress,
          [currentLevel.id]: {
            completed: true,
            stars: bestStars,
            bestShots,
          },
        },
      };
    });
  }, [levelWon, currentLevel.id, currentLevel.parShots, shotsUsed]);

  const handleFire = useCallback(() => {
    if (!canFire || !preview || !preview.valid) return;
    soundEngine.playFire();

    // Push into formula history
    const trimmed = expression.trim();
    if (trimmed) {
      setHistory((prev) => (prev[prev.length - 1] === trimmed ? prev : [...prev.slice(-24), trimmed]));
      setHistoryIdx(-1);
    }

    if (mode === 'campaign') {
      setShotsUsed((s) => s + 1);
    }

    shotCounterRef.current += 1;
    setActiveShot({
      id: shotCounterRef.current,
      trajectory: preview,
      currentArc: 0,
      speed: 14, // smooth constant speed along curve
      triggeredHitIds: new Set<string>(),
      wallImpactPlayed: false,
    });
  }, [canFire, preview, expression, mode]);

  const handleShotProgress = useCallback(
    (dt: number) => {
      setActiveShot((prev) => {
        if (!prev) return null;
        const nextArc = prev.currentArc + prev.speed * dt;
        const newlyHit: string[] = [];

        for (const hit of prev.trajectory.hits) {
          if (hit.arcLength <= nextArc && !prev.triggeredHitIds.has(hit.targetId)) {
            prev.triggeredHitIds.add(hit.targetId);
            newlyHit.push(hit.targetId);
          }
        }

        if (newlyHit.length > 0) {
          const setter = mode === 'campaign' ? setCampaignTargets : setSandboxTargets;
          setter((targets) =>
            targets.map((t) => {
              if (!newlyHit.includes(t.id) || t.hp <= 0) return t;
              const nextHp = t.hp - 1;
              soundEngine.playHit(nextHp === 0);
              return { ...t, hp: nextHp, hitFlash: 1 };
            }),
          );
        }

        if (nextArc >= prev.trajectory.totalArcLength) {
          if (prev.trajectory.stopReason === 'wall' && !prev.wallImpactPlayed) {
            soundEngine.playWallHit();
          }
          setLastTrail(prev.trajectory);
          return null;
        }

        return { ...prev, currentArc: nextArc };
      });
    },
    [mode],
  );

  // Sandbox canvas click handler
  const handleSandboxClick = useCallback(
    (wx: number, wy: number) => {
      if (wx < 0.6 && Math.hypot(wx, wy) < 0.7) return; // keep origin clear

      if (sandboxTool === 'eraser') {
        setSandboxTargetDefs((defs) =>
          defs.filter((t) => Math.hypot(t.x - wx, t.y - wy) > 0.65),
        );
        setSandboxTargets((ts) =>
          ts.filter((t) => Math.hypot(t.x - wx, t.y - wy) > 0.65),
        );
        setSandboxWalls((ws) =>
          ws.filter(
            (w) => !(wx >= w.x && wx <= w.x + w.width && wy >= w.y && wy <= w.y + w.height),
          ),
        );
        return;
      }

      if (sandboxTool === 'target' || sandboxTool === 'armored') {
        const id = `sb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const def: TargetDef = {
          id,
          x: wx,
          y: wy,
          hp: sandboxTool === 'armored' ? 2 : 1,
        };
        setSandboxTargetDefs((prev) => [...prev, def]);
        setSandboxTargets((prev) => [...prev, ...createTargetStates([def])]);
        return;
      }

      if (sandboxTool === 'wall') {
        const id = `sbw-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const wall: WallDef = {
          id,
          x: Number((wx - 0.4).toFixed(2)),
          y: Number((wy - 1.0).toFixed(2)),
          width: 0.8,
          height: 2.0,
        };
        setSandboxWalls((prev) => [...prev, wall]);
      }
    },
    [sandboxTool],
  );

  const totalStars = useMemo(
    () => Object.values(persisted.progress).reduce((acc, p) => acc + (p.stars ?? 0), 0),
    [persisted.progress],
  );

  const earnedThisRun =
    shotsUsed <= currentLevel.parShots
      ? 3
      : shotsUsed <= currentLevel.parShots + 1
        ? 2
        : 1;

  const nextLevel = CAMPAIGN_LEVELS.find((l) => l.id === currentLevel.id + 1);

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <HeaderBar
        mode={mode}
        onModeChange={(nextMode) => {
          setMode(nextMode);
          setActiveShot(null);
          setLastTrail(null);
        }}
        theme={persisted.theme}
        onToggleTheme={() =>
          setPersisted((p) => ({
            ...p,
            theme: p.theme === 'chalkboard' ? 'paper' : 'chalkboard',
          }))
        }
        soundEnabled={persisted.soundEnabled}
        onToggleSound={() =>
          setPersisted((p) => ({ ...p, soundEnabled: !p.soundEnabled }))
        }
        previewEnabled={persisted.previewEnabled}
        onTogglePreview={() =>
          setPersisted((p) => ({ ...p, previewEnabled: !p.previewEnabled }))
        }
        onOpenLevels={() => setLevelsOpen(true)}
        onOpenHelp={() => setHelpOpen(true)}
        levelLabel={`Màn ${currentLevel.id}/${CAMPAIGN_LEVELS.length}: ${currentLevel.title}`}
        totalStars={totalStars}
        maxStars={CAMPAIGN_LEVELS.length * 3}
      />

      {mode === 'sandbox' && (
        <SandboxToolbar
          tool={sandboxTool}
          onToolChange={setSandboxTool}
          snapToGrid={snapToGrid}
          onToggleSnap={() => setSnapToGrid((v) => !v)}
          maxArcLength={sandboxMaxArc}
          onChangeMaxArc={setSandboxMaxArc}
          onRestoreTargets={() => {
            setSandboxTargets(createTargetStates(sandboxTargetDefs));
            setLastTrail(null);
          }}
          onClearAll={() => {
            setSandboxTargetDefs([]);
            setSandboxTargets([]);
            setSandboxWalls([]);
            setLastTrail(null);
          }}
          onExportCode={() =>
            JSON.stringify({
              maxArcLength: sandboxMaxArc,
              targets: sandboxTargetDefs,
              walls: sandboxWalls,
            })
          }
          onImportCode={(code) => {
            try {
              const data = JSON.parse(code) as {
                maxArcLength?: number;
                targets?: TargetDef[];
                walls?: WallDef[];
              };
              if (!Array.isArray(data.targets) || !Array.isArray(data.walls)) {
                return { ok: false, error: 'Thiếu danh sách targets hoặc walls' };
              }
              setSandboxMaxArc(data.maxArcLength ?? 24);
              setSandboxTargetDefs(data.targets);
              setSandboxTargets(createTargetStates(data.targets));
              setSandboxWalls(data.walls);
              setLastTrail(null);
              return { ok: true };
            } catch {
              return { ok: false, error: 'Chuỗi JSON không hợp lệ' };
            }
          }}
        />
      )}

      {mode === 'campaign' && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-1.5 text-xs sm:px-5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="rounded-md px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider"
              style={{
                backgroundColor: 'var(--bg-chrome)',
                color: 'var(--accent-primary)',
              }}
            >
              {currentLevel.chapterTitle}
            </span>
            <span style={{ color: 'var(--text-secondary)' }}>{currentLevel.subtitle}</span>
          </div>
          <span
            className="hidden font-mono-math text-[11px] md:inline"
            style={{ color: 'var(--text-muted)' }}
          >
            Chuẩn 3★: ≤ {currentLevel.parShots} phát
          </span>
        </div>
      )}

      {/* Main Coordinate Stage */}
      <main className="relative flex flex-1 flex-col overflow-hidden">
        {/* Top-right Shot & Target HUD chips */}
        <div className="pointer-events-none absolute right-3 top-3 z-10 flex items-center gap-2">
          <div
            className="flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-mono-math text-xs font-semibold shadow-sm"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <Crosshair className="h-3.5 w-3.5" style={{ color: 'var(--accent-danger)' }} />
            <span>Mục tiêu: {remainingTargets}</span>
          </div>

          {mode === 'campaign' && (
            <div
              className="flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-mono-math text-xs font-semibold shadow-sm"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor:
                  currentLevel.maxShots - shotsUsed <= 1
                    ? 'var(--accent-danger)'
                    : 'var(--border-subtle)',
                color:
                  currentLevel.maxShots - shotsUsed <= 1
                    ? 'var(--accent-danger)'
                    : 'var(--text-primary)',
              }}
            >
              <span>
                Đạn: {Math.max(0, currentLevel.maxShots - shotsUsed)} / {currentLevel.maxShots}
              </span>
            </div>
          )}
        </div>

        <GameCanvas
          theme={persisted.theme}
          mode={mode}
          targets={activeTargets}
          walls={activeWalls}
          preview={preview}
          previewEnabled={persisted.previewEnabled}
          activeShot={activeShot}
          lastTrail={lastTrail}
          sandboxTool={sandboxTool}
          snapToGrid={snapToGrid}
          onCanvasAction={handleSandboxClick}
          onShotProgress={handleShotProgress}
        />

        {/* Victory / Defeat Overlay Card */}
        {(levelWon || levelLost) && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]">
            <div
              className="w-full max-w-sm rounded-2xl border p-6 text-center shadow-2xl"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: levelWon ? 'var(--accent-success)' : 'var(--accent-danger)',
              }}
            >
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl" style={{ backgroundColor: 'var(--bg-chrome)' }}>
                {levelWon ? (
                  <Trophy className="h-6 w-6" style={{ color: 'var(--accent-primary)' }} />
                ) : (
                  <XCircle className="h-6 w-6" style={{ color: 'var(--accent-danger)' }} />
                )}
              </div>

              <h2 className="text-lg font-bold">
                {levelWon ? 'Chính xác tuyệt đối!' : 'Hết lượt bắn!'}
              </h2>
              <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                {levelWon
                  ? `Hoàn thành Màn ${currentLevel.id} trong ${shotsUsed} phát bắn (chuẩn ${currentLevel.parShots} phát).`
                  : 'Đừng lo, thử điều chỉnh lại hệ số hoặc xem gợi ý nhé!'}
              </p>

              {levelWon && (
                <div className="my-4 flex items-center justify-center gap-1.5">
                  {[1, 2, 3].map((s) => (
                    <Star
                      key={s}
                      className="h-7 w-7"
                      style={{
                        color:
                          earnedThisRun >= s
                            ? 'var(--accent-primary)'
                            : 'var(--border-strong)',
                        fill:
                          earnedThisRun >= s ? 'var(--accent-primary)' : 'transparent',
                      }}
                    />
                  ))}
                </div>
              )}

              <div className="mt-5 flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => resetCampaignLevel(currentLevel)}
                  className="flex h-10 items-center gap-1.5 rounded-xl border px-4 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Chơi lại</span>
                </button>

                {levelWon && nextLevel && (
                  <button
                    type="button"
                    onClick={() => handleSelectLevel(nextLevel.id)}
                    className="flex h-10 items-center gap-1.5 rounded-xl px-5 text-xs font-bold"
                    style={{
                      backgroundColor: 'var(--accent-primary)',
                      color: 'var(--accent-on-primary)',
                    }}
                  >
                    <span>Màn tiếp theo</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      <FormulaConsole
        expression={expression}
        onChange={setExpression}
        onFire={handleFire}
        onReset={() => {
          if (mode === 'campaign') {
            resetCampaignLevel(currentLevel);
          } else {
            setSandboxTargets(createTargetStates(sandboxTargetDefs));
            setLastTrail(null);
          }
        }}
        onHistoryPrev={() => {
          if (history.length === 0) return;
          const nextIdx = historyIdx === -1 ? history.length - 1 : Math.max(0, historyIdx - 1);
          setHistoryIdx(nextIdx);
          setExpression(history[nextIdx]);
        }}
        onHistoryNext={() => {
          if (history.length === 0 || historyIdx === -1) return;
          const nextIdx = historyIdx + 1;
          if (nextIdx >= history.length) {
            setHistoryIdx(-1);
            setExpression('');
          } else {
            setHistoryIdx(nextIdx);
            setExpression(history[nextIdx]);
          }
        }}
        parsed={parsed}
        trajectory={preview}
        isFiring={Boolean(activeShot)}
        canFire={canFire}
        hint={mode === 'campaign' ? currentLevel.hint : undefined}
        showHint={showHint}
        onToggleHint={mode === 'campaign' ? () => setShowHint((v) => !v) : undefined}
        maxArcLength={activeMaxArc}
      />

      <LevelDrawer
        open={levelsOpen}
        onClose={() => setLevelsOpen(false)}
        levels={CAMPAIGN_LEVELS}
        currentLevelId={currentLevel.id}
        progress={persisted.progress}
        onSelectLevel={handleSelectLevel}
      />

      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
}
