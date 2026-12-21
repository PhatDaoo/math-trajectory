import React from 'react';
import { Bot, Clock, Heart, Map as MapIcon, RotateCcw, Shield, Trophy, Users } from 'lucide-react';
import type {
  VersusConfig,
  VersusOpponent,
  VersusPlayerId,
  VersusPlayerState,
  VersusRuleset,
} from '../engine/types';
import { VERSUS_ARENAS } from '../engine/versusArena';

interface VersusToolbarProps {
  config: VersusConfig;
  onConfigChange: (next: VersusConfig) => void;
  players: [VersusPlayerState, VersusPlayerState];
  activePlayerId: VersusPlayerId;
  roundNumber: number;
  maxRounds: number;
  timeLeft: number;
  onRestart: () => void;
}

export const VersusToolbar: React.FC<VersusToolbarProps> = ({
  config,
  onConfigChange,
  players,
  activePlayerId,
  roundNumber,
  maxRounds,
  timeLeft,
  onRestart,
}) => {
  const [p1, p2] = players;

  return (
    <div
      className="flex flex-col gap-2 border-b px-3 py-2 text-xs sm:px-5"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Top scoreboard row: P1 vs Center Timer/Turn vs P2 */}
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2">
        {/* P1 Card */}
        <div
          className="flex items-center gap-2.5 rounded-xl border px-3 py-1.5 transition-all"
          style={{
            backgroundColor: activePlayerId === 1 ? 'var(--bg-elevated-hover)' : 'var(--bg-chrome)',
            borderColor: activePlayerId === 1 ? 'var(--accent-cyan)' : 'var(--border-subtle)',
          }}
        >
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: 'var(--accent-cyan)' }}
          />
          <span className="font-bold">{p1.name}</span>
          {config.ruleset === 'duel' && (
            <div className="flex items-center gap-0.5" aria-label={`Máu P1: ${p1.hp}/${p1.maxHp}`}>
              {Array.from({ length: p1.maxHp }).map((_, i) => (
                <Heart
                  key={i}
                  className="h-3.5 w-3.5"
                  style={{
                    color: i < p1.hp ? 'var(--accent-danger)' : 'var(--border-strong)',
                    fill: i < p1.hp ? 'var(--accent-danger)' : 'transparent',
                  }}
                />
              ))}
            </div>
          )}
          <span
            className="rounded-md px-1.5 py-0.5 font-mono-math text-[11px] font-bold"
            style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--accent-primary)' }}
          >
            {p1.score}đ
          </span>
        </div>

        {/* Center turn + timer */}
        <div className="flex items-center gap-2">
          <div
            className="flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-mono-math font-bold"
            style={{
              backgroundColor: 'var(--bg-chrome)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <Trophy className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
            <span>
              {config.ruleset === 'bounty'
                ? `Lượt ${Math.min(roundNumber, maxRounds)}/${maxRounds}`
                : `Hiệp ${roundNumber}`}
            </span>
          </div>

          {config.turnSeconds > 0 && (
            <div
              className="flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-mono-math font-bold"
              style={{
                backgroundColor: 'var(--bg-chrome)',
                borderColor: timeLeft <= 5 ? 'var(--accent-danger)' : 'var(--border-subtle)',
                color: timeLeft <= 5 ? 'var(--accent-danger)' : 'var(--text-primary)',
              }}
            >
              <Clock className="h-3.5 w-3.5" />
              <span>{timeLeft}s</span>
            </div>
          )}
        </div>

        {/* P2 Card */}
        <div
          className="flex items-center gap-2.5 rounded-xl border px-3 py-1.5 transition-all"
          style={{
            backgroundColor: activePlayerId === 2 ? 'var(--bg-elevated-hover)' : 'var(--bg-chrome)',
            borderColor: activePlayerId === 2 ? 'var(--accent-danger)' : 'var(--border-subtle)',
          }}
        >
          <span
            className="rounded-md px-1.5 py-0.5 font-mono-math text-[11px] font-bold"
            style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--accent-primary)' }}
          >
            {p2.score}đ
          </span>
          {config.ruleset === 'duel' && (
            <div className="flex items-center gap-0.5" aria-label={`Máu P2: ${p2.hp}/${p2.maxHp}`}>
              {Array.from({ length: p2.maxHp }).map((_, i) => (
                <Heart
                  key={i}
                  className="h-3.5 w-3.5"
                  style={{
                    color: i < p2.hp ? 'var(--accent-danger)' : 'var(--border-strong)',
                    fill: i < p2.hp ? 'var(--accent-danger)' : 'transparent',
                  }}
                />
              ))}
            </div>
          )}
          <span className="font-bold">{p2.name}</span>
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: 'var(--accent-danger)' }}
          />
        </div>
      </div>

      {/* Quick match config controls */}
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-1.5">
          <label className="flex items-center gap-1.5 rounded-lg border px-2 py-1" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
            {config.opponent === 'local' ? (
              <Users className="h-3.5 w-3.5" style={{ color: 'var(--accent-cyan)' }} />
            ) : (
              <Bot className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
            )}
            <select
              aria-label="Chọn đối thủ"
              value={config.opponent}
              onChange={(e) =>
                onConfigChange({ ...config, opponent: e.target.value as VersusOpponent })
              }
              className="bg-transparent font-semibold outline-none"
              style={{ color: 'var(--text-primary)' }}
            >
              <option value="bot-medium" style={{ color: '#000' }}>Đấu Bot (Vừa)</option>
              <option value="bot-easy" style={{ color: '#000' }}>Đấu Bot (Dễ)</option>
              <option value="bot-hard" style={{ color: '#000' }}>Đấu Bot (Khó)</option>
              <option value="local" style={{ color: '#000' }}>2 Người cùng máy</option>
            </select>
          </label>

          <label className="flex items-center gap-1.5 rounded-lg border px-2 py-1" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
            <Shield className="h-3.5 w-3.5" style={{ color: 'var(--accent-success)' }} />
            <select
              aria-label="Chọn thể thức"
              value={config.ruleset}
              onChange={(e) =>
                onConfigChange({ ...config, ruleset: e.target.value as VersusRuleset })
              }
              className="bg-transparent font-semibold outline-none"
              style={{ color: 'var(--text-primary)' }}
            >
              <option value="duel" style={{ color: '#000' }}>Sinh tồn 3 HP</option>
              <option value="bounty" style={{ color: '#000' }}>Cướp điểm (6 lượt)</option>
            </select>
          </label>

          <label className="flex items-center gap-1.5 rounded-lg border px-2 py-1" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
            <MapIcon className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
            <select
              aria-label="Chọn bản đồ đấu trường"
              value={config.arenaIndex}
              onChange={(e) =>
                onConfigChange({ ...config, arenaIndex: Number(e.target.value) })
              }
              className="bg-transparent font-semibold outline-none"
              style={{ color: 'var(--text-primary)' }}
            >
              {VERSUS_ARENAS.map((a) => (
                <option key={a.id} value={a.id} style={{ color: '#000' }}>
                  Sân: {a.name}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-1.5 rounded-lg border px-2 py-1" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
            <Clock className="h-3.5 w-3.5" style={{ color: 'var(--text-secondary)' }} />
            <select
              aria-label="Thời gian mỗi lượt"
              value={config.turnSeconds}
              onChange={(e) =>
                onConfigChange({ ...config, turnSeconds: Number(e.target.value) })
              }
              className="bg-transparent font-semibold outline-none"
              style={{ color: 'var(--text-primary)' }}
            >
              <option value={20} style={{ color: '#000' }}>20 giây / lượt</option>
              <option value={15} style={{ color: '#000' }}>15 giây / lượt</option>
              <option value={0} style={{ color: '#000' }}>Không giới hạn</option>
            </select>
          </label>
        </div>

        <button
          type="button"
          onClick={onRestart}
          className="flex h-7 items-center gap-1 rounded-lg border px-2.5 font-semibold transition-colors hover:brightness-110"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Ván mới</span>
        </button>
      </div>
    </div>
  );
};
