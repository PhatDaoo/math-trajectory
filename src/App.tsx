import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Crosshair, RotateCcw, Star, Swords, Trophy, XCircle } from 'lucide-react';
import { CAMPAIGN_LEVELS, DEFAULT_TARGET_RADIUS } from './data/levels';
import { loadPersistedState, savePersistedState, type PersistedState } from './data/storage';
import { soundEngine } from './engine/audio';
import { parseMathExpression } from './engine/mathParser';
import { computeTrajectory } from './engine/trajectory';
import type {
  FunctionCardId,
  GameMode,
  LevelDef,
  SandboxTool,
  TargetDef,
  TargetState,
  TrajectoryResult,
  VersusConfig,
  VersusPlayerId,
  VersusPlayerState,
  WallDef,
} from './engine/types';
import { computeBotShot } from './engine/versusAI';
import { P1_CANNON, P2_CANNON, VERSUS_ARENAS, VERSUS_BOUNDS } from './engine/versusArena';
import { getCardById, getDefaultCardParams } from './engine/versusCards';
import { FormulaConsole } from './components/FormulaConsole';
import { GameCanvas, type ActiveShot } from './components/GameCanvas';
import { HeaderBar } from './components/HeaderBar';
import { HelpModal } from './components/HelpModal';
import { LevelDrawer } from './components/LevelDrawer';
import { SandboxToolbar } from './components/SandboxToolbar';
import { VersusConsole } from './components/VersusConsole';
import { VersusToolbar } from './components/VersusToolbar';

function createTargetStates(defs: TargetDef[]): TargetState[] {
  return defs.map((t) => ({
    ...t,
    radius: t.radius ?? DEFAULT_TARGET_RADIUS,
    maxHp: t.hp,
    hitFlash: 0,
  }));
}

function createVersusPlayers(config: VersusConfig): [VersusPlayerState, VersusPlayerState] {
  const isBot = config.opponent !== 'local';
  const botLabel =
    config.opponent === 'bot-easy'
      ? 'Bot (Dễ)'
      : config.opponent === 'bot-hard'
        ? 'Bot (Khó)'
        : 'Bot (Vừa)';

  return [
    {
      id: 1,
      name: 'Người chơi 1',
      isBot: false,
      x: P1_CANNON.x,
      y: P1_CANNON.y,
      direction: P1_CANNON.direction,
      hp: 3,
      maxHp: 3,
      score: 0,
      shotsTaken: 0,
    },
    {
      id: 2,
      name: isBot ? botLabel : 'Người chơi 2',
      isBot,
      x: P2_CANNON.x,
      y: P2_CANNON.y,
      direction: P2_CANNON.direction,
      hp: 3,
      maxHp: 3,
      score: 0,
      shotsTaken: 0,
    },
  ];
}

const DEFAULT_SANDBOX_TARGETS: TargetDef[] = [
  { id: 'sb-1', x: 3, y: 2, hp: 1 },
  { id: 'sb-2', x: 6, y: -1.5, hp: 1 },
  { id: 'sb-3', x: 8.5, y: 1.5, hp: 2 },
];

const DEFAULT_SANDBOX_WALLS: WallDef[] = [
  { id: 'sb-w1', x: 4.5, y: -0.5, width: 0.7, height: 2.2 },
];

const MAX_BOUNTY_ROUNDS = 6;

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

  // Versus state
  const [versusConfig, setVersusConfig] = useState<VersusConfig>({
    opponent: 'bot-medium',
    ruleset: 'duel',
    turnSeconds: 20,
    arenaIndex: 0,
  });
  const versusArena = VERSUS_ARENAS[versusConfig.arenaIndex] ?? VERSUS_ARENAS[0];
  const [versusPlayers, setVersusPlayers] = useState<[VersusPlayerState, VersusPlayerState]>(() =>
    createVersusPlayers({
      opponent: 'bot-medium',
      ruleset: 'duel',
      turnSeconds: 20,
      arenaIndex: 0,
    }),
  );
  const [versusTargets, setVersusTargets] = useState<TargetState[]>(() =>
    createTargetStates(VERSUS_ARENAS[0].targets),
  );
  const [activeVersusPlayerId, setActiveVersusPlayerId] = useState<VersusPlayerId>(1);
  const [versusRound, setVersusRound] = useState(1);
  const [timeLeft, setTimeLeft] = useState(20);
  const [selectedCard, setSelectedCard] = useState<FunctionCardId>('parabola');
  const [cardParams, setCardParams] = useState<{ a: number; b: number }>(() =>
    getDefaultCardParams('parabola'),
  );
  const [proMode, setProMode] = useState(false);
  const [proExpression, setProExpression] = useState('');
  const [botThinking, setBotThinking] = useState(false);
  const [lastBotLatex, setLastBotLatex] = useState<string | null>(null);
  const [versusBanner, setVersusBanner] = useState<string | null>(null);

  // Formula & History state (Campaign & Sandbox)
  const [expression, setExpression] = useState('0');
  const [history, setHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState<number>(-1);

  // Shot animation state
  const [activeShot, setActiveShot] = useState<ActiveShot | null>(null);
  const [lastTrail, setLastTrail] = useState<TrajectoryResult | null>(null);
  const shotCounterRef = useRef(0);

  // Track MathLive virtual keyboard height so the formula console lifts cleanly above it on mobile/iPad
  const [vkHeight, setVkHeight] = useState(0);

  useEffect(() => {
    const kbd = window.mathVirtualKeyboard;
    if (!kbd) return;

    const updateHeight = () => {
      const h = kbd.visible ? Math.ceil(kbd.boundingRect?.height ?? 0) : 0;
      setVkHeight(h);
    };

    updateHeight();
    kbd.addEventListener('geometrychange', updateHeight);
    kbd.addEventListener('virtual-keyboard-toggle', updateHeight);
    window.addEventListener('resize', updateHeight);
    return () => {
      kbd.removeEventListener('geometrychange', updateHeight);
      kbd.removeEventListener('virtual-keyboard-toggle', updateHeight);
      window.removeEventListener('resize', updateHeight);
    };
  }, []);

  // Sync theme to DOM and sound to engine, persist settings
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', persisted.theme);
    soundEngine.enabled = persisted.soundEnabled;
    savePersistedState(persisted);
  }, [persisted]);

  const resetCampaignLevel = useCallback((lvl: LevelDef) => {
    setCampaignTargets(createTargetStates(lvl.targets));
    setShotsUsed(0);
    setActiveShot(null);
    setLastTrail(null);
    setShowHint(false);
    setExpression(lvl.id === 1 ? '0' : '');
  }, []);

  const resetVersusMatch = useCallback((cfg: VersusConfig) => {
    const arena = VERSUS_ARENAS[cfg.arenaIndex] ?? VERSUS_ARENAS[0];
    setVersusPlayers(createVersusPlayers(cfg));
    setVersusTargets(createTargetStates(arena.targets));
    setActiveVersusPlayerId(1);
    setVersusRound(1);
    setTimeLeft(cfg.turnSeconds);
    setSelectedCard('parabola');
    setCardParams(getDefaultCardParams('parabola'));
    setProMode(false);
    setProExpression('');
    setBotThinking(false);
    setLastBotLatex(null);
    setVersusBanner(null);
    setActiveShot(null);
    setLastTrail(null);
  }, []);

  const handleVersusConfigChange = useCallback(
    (next: VersusConfig) => {
      setVersusConfig(next);
      resetVersusMatch(next);
    },
    [resetVersusMatch],
  );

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
  const activeVersusPlayer = versusPlayers[activeVersusPlayerId - 1];
  const enemyVersusPlayer = versusPlayers[activeVersusPlayerId === 1 ? 1 : 0];

  const activeTargets =
    mode === 'campaign'
      ? campaignTargets
      : mode === 'versus'
        ? versusTargets
        : sandboxTargets;
  const activeWalls =
    mode === 'campaign'
      ? currentLevel.walls
      : mode === 'versus'
        ? versusArena.walls
        : sandboxWalls;
  const activeMaxArc =
    mode === 'campaign'
      ? currentLevel.maxArcLength
      : mode === 'versus'
        ? Math.round(versusArena.baseArcLength * (proMode && !activeVersusPlayer.isBot ? 1.25 : 1))
        : sandboxMaxArc;

  const remainingTargets = useMemo(
    () => activeTargets.filter((t) => t.hp > 0).length,
    [activeTargets],
  );

  // Win / Loss conditions
  const levelWon = mode === 'campaign' && remainingTargets === 0 && !activeShot;
  const levelLost =
    mode === 'campaign' &&
    remainingTargets > 0 &&
    shotsUsed >= currentLevel.maxShots &&
    !activeShot;

  const versusWinner = useMemo<{ winner: VersusPlayerState | null; isDraw: boolean; reason: string } | null>(() => {
    if (mode !== 'versus' || activeShot) return null;
    const [p1, p2] = versusPlayers;

    if (versusConfig.ruleset === 'duel') {
      if (p1.hp <= 0 && p2.hp <= 0) {
        return { winner: null, isDraw: true, reason: 'Cả hai cùng bị hạ!' };
      }
      if (p2.hp <= 0) {
        return { winner: p1, isDraw: false, reason: `${p1.name} đã hạ gục pháo đối thủ!` };
      }
      if (p1.hp <= 0) {
        return { winner: p2, isDraw: false, reason: `${p2.name} đã hạ gục pháo đối thủ!` };
      }
      return null;
    }

    // Bounty mode: ends when both players have taken MAX_BOUNTY_ROUNDS shots or all targets cleared
    const allShotsDone = p1.shotsTaken >= MAX_BOUNTY_ROUNDS && p2.shotsTaken >= MAX_BOUNTY_ROUNDS;
    const allTargetsCleared = versusTargets.every((t) => t.hp <= 0);
    if (!allShotsDone && !allTargetsCleared) return null;

    if (p1.score > p2.score) {
      return { winner: p1, isDraw: false, reason: `Kết thúc với tỷ số ${p1.score} – ${p2.score}!` };
    }
    if (p2.score > p1.score) {
      return { winner: p2, isDraw: false, reason: `Kết thúc với tỷ số ${p2.score} – ${p1.score}!` };
    }
    return { winner: null, isDraw: true, reason: `Hòa điểm kịch tính ${p1.score} – ${p2.score}!` };
  }, [mode, activeShot, versusPlayers, versusConfig.ruleset, versusTargets]);

  // Effective expression for active mode
  const effectiveExpression = useMemo(() => {
    if (mode !== 'versus') return expression;
    if (proMode) return proExpression;
    return getCardById(selectedCard).buildExpression(cardParams);
  }, [mode, expression, proMode, proExpression, selectedCard, cardParams]);

  // Live math parsing & trajectory preview
  const parsed = useMemo(() => parseMathExpression(effectiveExpression), [effectiveExpression]);
  const preview = useMemo(() => {
    if (!parsed.ok) return null;
    if (mode === 'versus') {
      return computeTrajectory(parsed.evaluate, activeTargets, activeWalls, activeMaxArc, {
        bounds: VERSUS_BOUNDS,
        origin: {
          x: activeVersusPlayer.x,
          y: activeVersusPlayer.y,
          direction: activeVersusPlayer.direction,
        },
        enemyCannon: {
          x: enemyVersusPlayer.x,
          y: enemyVersusPlayer.y,
          radius: P1_CANNON.radius,
        },
      });
    }
    return computeTrajectory(parsed.evaluate, activeTargets, activeWalls, activeMaxArc);
  }, [parsed, mode, activeTargets, activeWalls, activeMaxArc, activeVersusPlayer, enemyVersusPlayer]);

  const canFire =
    parsed.ok &&
    Boolean(preview?.valid) &&
    !activeShot &&
    !levelWon &&
    !levelLost &&
    !versusWinner &&
    !(mode === 'versus' && activeVersusPlayer.isBot);

  // Record campaign completion & stars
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

  // Play victory sound when Versus match ends
  useEffect(() => {
    if (versusWinner) {
      soundEngine.playVictory();
    }
  }, [versusWinner]);

  const launchTrajectory = useCallback(
    (traj: TrajectoryResult, shooterId?: VersusPlayerId) => {
      soundEngine.playFire();
      shotCounterRef.current += 1;
      setActiveShot({
        id: shotCounterRef.current,
        trajectory: traj,
        currentArc: 0,
        speed: 14,
        triggeredHitIds: new Set<string>(),
        wallImpactPlayed: false,
        enemyHitPlayed: false,
        shooterId,
      });
    },
    [],
  );

  const handleFire = useCallback(() => {
    if (!canFire || !preview || !preview.valid) return;

    if (mode !== 'versus') {
      const trimmed = expression.trim();
      if (trimmed) {
        setHistory((prev) =>
          prev[prev.length - 1] === trimmed ? prev : [...prev.slice(-24), trimmed],
        );
        setHistoryIdx(-1);
      }
      if (mode === 'campaign') {
        setShotsUsed((s) => s + 1);
      }
      launchTrajectory(preview);
      return;
    }

    // Versus human shot
    setVersusBanner(null);
    launchTrajectory(preview, activeVersusPlayerId);
  }, [canFire, preview, mode, expression, activeVersusPlayerId, launchTrajectory]);

  // Versus turn timer countdown (auto-fires when reaching 0)
  useEffect(() => {
    if (
      mode !== 'versus' ||
      versusConfig.turnSeconds <= 0 ||
      activeShot ||
      versusWinner ||
      activeVersusPlayer.isBot
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          // Auto-fire current card/formula on timeout
          const fallbackExpr =
            parsed.ok && preview?.valid
              ? effectiveExpression
              : getCardById(selectedCard).buildExpression(cardParams);
          const p = parseMathExpression(fallbackExpr);
          if (p.ok) {
            const t = computeTrajectory(p.evaluate, versusTargets, versusArena.walls, activeMaxArc, {
              bounds: VERSUS_BOUNDS,
              origin: {
                x: activeVersusPlayer.x,
                y: activeVersusPlayer.y,
                direction: activeVersusPlayer.direction,
              },
              enemyCannon: {
                x: enemyVersusPlayer.x,
                y: enemyVersusPlayer.y,
                radius: P1_CANNON.radius,
              },
            });
            if (t.valid) {
              setVersusBanner('Hết giờ! Tự động khai hỏa!');
              launchTrajectory(t, activeVersusPlayerId);
            }
          }
          return versusConfig.turnSeconds;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [
    mode,
    versusConfig.turnSeconds,
    activeShot,
    versusWinner,
    activeVersusPlayer,
    enemyVersusPlayer,
    parsed,
    preview,
    effectiveExpression,
    selectedCard,
    cardParams,
    versusTargets,
    versusArena.walls,
    activeMaxArc,
    activeVersusPlayerId,
    launchTrajectory,
  ]);

  // Versus Bot AI turn automation
  useEffect(() => {
    if (mode !== 'versus' || activeShot || versusWinner || !activeVersusPlayer.isBot) {
      return;
    }
    if (versusConfig.opponent === 'local') return;

    setBotThinking(true);
    setLastBotLatex(null);

    const thinkTimer = window.setTimeout(() => {
      const decision = computeBotShot(
        versusConfig.opponent as Exclude<typeof versusConfig.opponent, 'local'>,
        versusConfig.ruleset,
        {
          x: activeVersusPlayer.x,
          y: activeVersusPlayer.y,
          direction: activeVersusPlayer.direction,
        },
        {
          x: enemyVersusPlayer.x,
          y: enemyVersusPlayer.y,
          radius: P1_CANNON.radius,
        },
        versusTargets,
        versusArena.walls,
        versusArena.baseArcLength,
      );

      setLastBotLatex(decision.latex);
      setBotThinking(false);

      const p = parseMathExpression(decision.expression);
      if (p.ok) {
        const traj = computeTrajectory(
          p.evaluate,
          versusTargets,
          versusArena.walls,
          versusArena.baseArcLength,
          {
            bounds: VERSUS_BOUNDS,
            origin: {
              x: activeVersusPlayer.x,
              y: activeVersusPlayer.y,
              direction: activeVersusPlayer.direction,
            },
            enemyCannon: {
              x: enemyVersusPlayer.x,
              y: enemyVersusPlayer.y,
              radius: P1_CANNON.radius,
            },
          },
        );
        if (traj.valid) {
          launchTrajectory(traj, activeVersusPlayerId);
        }
      }
    }, 950);

    return () => window.clearTimeout(thinkTimer);
  }, [
    mode,
    activeShot,
    versusWinner,
    activeVersusPlayer,
    enemyVersusPlayer,
    versusConfig.opponent,
    versusConfig.ruleset,
    versusTargets,
    versusArena,
    activeVersusPlayerId,
    launchTrajectory,
  ]);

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
          if (mode === 'versus') {
            let gainedPoints = 0;
            setVersusTargets((targets) =>
              targets.map((t) => {
                if (!newlyHit.includes(t.id) || t.hp <= 0) return t;
                gainedPoints += t.points ?? 1;
                soundEngine.playHit(true);
                return { ...t, hp: 0, hitFlash: 1 };
              }),
            );
            if (gainedPoints > 0 && prev.shooterId) {
              const sid = prev.shooterId;
              setVersusPlayers((ps) => {
                const next: [VersusPlayerState, VersusPlayerState] = [
                  { ...ps[0] },
                  { ...ps[1] },
                ];
                next[sid - 1].score += gainedPoints;
                return next;
              });
            }
          } else {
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
        }

        // Check enemy cannon impact in Versus mode
        if (
          mode === 'versus' &&
          prev.trajectory.enemyHit &&
          prev.trajectory.enemyHit.arcLength <= nextArc &&
          !prev.enemyHitPlayed &&
          prev.shooterId
        ) {
          prev.enemyHitPlayed = true;
          soundEngine.playHit(true);
          const sid = prev.shooterId;
          const enemyIdx = sid === 1 ? 1 : 0;
          const shooterIdx = sid - 1;

          setVersusPlayers((ps) => {
            const next: [VersusPlayerState, VersusPlayerState] = [
              { ...ps[0] },
              { ...ps[1] },
            ];
            if (versusConfig.ruleset === 'duel') {
              next[enemyIdx].hp = Math.max(0, next[enemyIdx].hp - 1);
              next[shooterIdx].score += 2;
            } else {
              // Bounty mode: steal 2 points (minimum 0 for victim)
              const stolen = Math.min(2, next[enemyIdx].score);
              next[enemyIdx].score -= stolen;
              next[shooterIdx].score += 2;
            }
            return next;
          });

          setVersusBanner(
            versusConfig.ruleset === 'duel'
              ? 'TRÚNG PHÁO ĐỐI THỦ! (-1 HP)'
              : 'TRÚNG PHÁO ĐỐI THỦ! (+2 điểm)',
          );
        }

        // Finish shot
        if (nextArc >= prev.trajectory.totalArcLength) {
          if (prev.trajectory.stopReason === 'wall' && !prev.wallImpactPlayed) {
            soundEngine.playWallHit();
          }
          setLastTrail(prev.trajectory);

          if (mode === 'versus' && prev.shooterId) {
            const sid = prev.shooterId;
            setVersusPlayers((ps) => {
              const next: [VersusPlayerState, VersusPlayerState] = [
                { ...ps[0] },
                { ...ps[1] },
              ];
              next[sid - 1].shotsTaken += 1;
              return next;
            });

            // Advance turn
            const nextPlayer: VersusPlayerId = sid === 1 ? 2 : 1;
            setActiveVersusPlayerId(nextPlayer);
            if (sid === 2) {
              setVersusRound((r) => r + 1);
            }
            setTimeLeft(versusConfig.turnSeconds);
          }

          return null;
        }

        return { ...prev, currentArc: nextArc };
      });
    },
    [mode, versusConfig.ruleset, versusConfig.turnSeconds],
  );

  // Sandbox canvas click handler
  const handleSandboxClick = useCallback(
    (wx: number, wy: number) => {
      if (wx < 0.6 && Math.hypot(wx, wy) < 0.7) return;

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
    <div
      className="flex h-full flex-col overflow-hidden"
      style={{ paddingBottom: vkHeight > 0 ? `${vkHeight}px` : undefined }}
    >
      <HeaderBar
        mode={mode}
        onModeChange={(nextMode) => {
          setMode(nextMode);
          setActiveShot(null);
          setLastTrail(null);
          if (nextMode === 'versus') {
            setTimeLeft(versusConfig.turnSeconds);
          }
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

      {mode === 'versus' && (
        <VersusToolbar
          config={versusConfig}
          onConfigChange={handleVersusConfigChange}
          players={versusPlayers}
          activePlayerId={activeVersusPlayerId}
          roundNumber={versusRound}
          maxRounds={MAX_BOUNTY_ROUNDS}
          timeLeft={timeLeft}
          onRestart={() => resetVersusMatch(versusConfig)}
        />
      )}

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

      {/* Main Coordinate Stage */}
      <main className="relative flex flex-1 flex-col overflow-hidden">
        {/* Versus status toast */}
        {mode === 'versus' && versusBanner && !versusWinner && (
          <div className="pointer-events-none absolute left-1/2 top-3 z-10 -translate-x-1/2">
            <div
              className="rounded-xl border px-3.5 py-1.5 text-xs font-bold shadow-md"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--accent-primary)',
                color: 'var(--accent-primary)',
              }}
            >
              {versusBanner}
            </div>
          </div>
        )}

        {/* Top-right Shot & Target HUD chips (Campaign & Sandbox) */}
        {mode !== 'versus' && (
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
        )}

        <GameCanvas
          theme={persisted.theme}
          mode={mode}
          targets={activeTargets}
          walls={activeWalls}
          preview={mode === 'versus' && activeVersusPlayer.isBot ? null : preview}
          previewEnabled={mode === 'versus' ? true : persisted.previewEnabled}
          previewArcFraction={mode === 'versus' ? 0.25 : 1}
          activeShot={activeShot}
          lastTrail={lastTrail}
          versusPlayers={versusPlayers}
          activeVersusPlayerId={activeVersusPlayerId}
          sandboxTool={sandboxTool}
          snapToGrid={snapToGrid}
          onCanvasAction={handleSandboxClick}
          onShotProgress={handleShotProgress}
        />

        {/* Campaign Victory / Defeat Overlay */}
        {(levelWon || levelLost) && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]">
            <div
              className="w-full max-w-sm rounded-2xl border p-6 text-center shadow-2xl"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: levelWon ? 'var(--accent-success)' : 'var(--accent-danger)',
              }}
            >
              <div
                className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl"
                style={{ backgroundColor: 'var(--bg-chrome)' }}
              >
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

        {/* Versus Match End Overlay */}
        {versusWinner && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]">
            <div
              className="w-full max-w-sm rounded-2xl border p-6 text-center shadow-2xl"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--accent-primary)',
              }}
            >
              <div
                className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl"
                style={{ backgroundColor: 'var(--bg-chrome)' }}
              >
                {versusWinner.isDraw ? (
                  <Swords className="h-6 w-6" style={{ color: 'var(--accent-cyan)' }} />
                ) : (
                  <Trophy className="h-6 w-6" style={{ color: 'var(--accent-primary)' }} />
                )}
              </div>
              <h2 className="text-lg font-bold">
                {versusWinner.isDraw
                  ? 'Hòa Bất Phân Thắng Bại!'
                  : `${versusWinner.winner?.name} Chiến Thắng!`}
              </h2>
              <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                {versusWinner.reason}
              </p>

              <div className="mt-5 flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => resetVersusMatch(versusConfig)}
                  className="flex h-10 items-center gap-1.5 rounded-xl px-5 text-xs font-bold"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-on-primary)',
                  }}
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Tái đấu</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextIdx = (versusConfig.arenaIndex + 1) % VERSUS_ARENAS.length;
                    handleVersusConfigChange({ ...versusConfig, arenaIndex: nextIdx });
                  }}
                  className="flex h-10 items-center gap-1.5 rounded-xl border px-4 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <span>Đổi sân mới</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {mode === 'versus' ? (
        <VersusConsole
          activePlayer={activeVersusPlayer}
          selectedCard={selectedCard}
          onSelectCard={(id) => {
            setSelectedCard(id);
            setCardParams(getDefaultCardParams(id));
          }}
          cardParams={cardParams}
          onChangeParams={setCardParams}
          proMode={proMode}
          onToggleProMode={() => setProMode((v) => !v)}
          proExpression={proExpression}
          onChangeProExpression={setProExpression}
          parsed={parsed}
          trajectory={preview}
          isFiring={Boolean(activeShot)}
          canFire={canFire}
          onFire={handleFire}
          botThinking={botThinking}
          lastBotLatex={lastBotLatex}
          maxArcLength={activeMaxArc}
          virtualKeyboardOpen={vkHeight > 0}
        />
      ) : (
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
          hasHistory={history.length > 0}
          parsed={parsed}
          trajectory={preview}
          isFiring={Boolean(activeShot)}
          canFire={canFire}
          hint={mode === 'campaign' ? currentLevel.hint : undefined}
          showHint={showHint}
          onToggleHint={mode === 'campaign' ? () => setShowHint((v) => !v) : undefined}
          maxArcLength={activeMaxArc}
          virtualKeyboardOpen={vkHeight > 0}
        />
      )}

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
