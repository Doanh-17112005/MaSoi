import React, { useEffect, useState } from 'react';
import type {
  BattleStyle,
  DifficultyMode,
  GameMode,
  GraphicsQuality,
  LanguageMode,
  PublicRoomSummary,
  RaceResultEntry,
  RoomPublicState,
} from '@shared/types';
import { GAME_MODES, POWERUPS, QUICK_CHAT_PRESETS, RACING_MAPS } from '@shared/catalog';
import { wsClient } from '../lib/wsClient';
import { RacingTrack } from '../components/RacingTrack';
import { TypingArea } from '../components/TypingArea';
import { soundEngine } from '../lib/audio';
import { Crown, LogOut, Play, RefreshCw, Send, Trophy, Users } from 'lucide-react';

interface Props {
  userId: string;
  bestWpm: number;
  room: RoomPublicState | null;
  publicRooms: PublicRoomSummary[];
  raceResults: RaceResultEntry[] | null;
  graphicsQuality: GraphicsQuality;
  onRefreshUser: () => void;
}

export const MultiplayerRoomScreen: React.FC<Props> = ({
  userId,
  bestWpm,
  room,
  publicRooms,
  raceResults,
  graphicsQuality,
  onRefreshUser,
}) => {
  const [roomName, setRoomName] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [mapId, setMapId] = useState('neon-city');
  const [difficulty, setDifficulty] = useState<DifficultyMode>('normal');
  const [language, setLanguage] = useState<LanguageMode>('en');
  const [gameMode, setGameMode] = useState<GameMode>('quick_race');
  const [battleStyle, setBattleStyle] = useState<BattleStyle>('competitive');
  const [durationSeconds, setDurationSeconds] = useState<number>(0);
  const [isRanked, setIsRanked] = useState(false);
  const [joinAsSpectator, setJoinAsSpectator] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [chatText, setChatText] = useState('');
  const [countdownSec, setCountdownSec] = useState<number | null>(null);
  const [timeLeftSec, setTimeLeftSec] = useState<number | null>(null);
  const seqRef = React.useRef(0);

  useEffect(() => {
    seqRef.current = 0;
  }, [room?.raceId]);

  useEffect(() => {
    if (room?.state === 'RACING' && room.endsAt) {
      const tick = () => {
        const rem = Math.max(0, Math.ceil((room.endsAt! - Date.now()) / 1000));
        setTimeLeftSec(rem);
      };
      tick();
      const id = window.setInterval(tick, 250);
      return () => clearInterval(id);
    }
    setTimeLeftSec(null);
  }, [room?.state, room?.endsAt]);

  useEffect(() => {
    if (!room) {
      wsClient.send({ type: 'LIST_ROOMS' });
    }
  }, [room]);

  useEffect(() => {
    if (room?.state === 'COUNTDOWN' && room.countdownEndsAt) {
      const tick = () => {
        const rem = Math.ceil((room.countdownEndsAt! - Date.now()) / 1000);
        setCountdownSec(rem > 0 ? rem : null);
      };
      tick();
      const id = window.setInterval(tick, 200);
      return () => clearInterval(id);
    } else {
      setCountdownSec(null);
    }
  }, [room?.state, room?.countdownEndsAt]);

  useEffect(() => {
    if (room?.state === 'FINISHED') {
      soundEngine.playFinish();
      onRefreshUser();
    }
  }, [room?.state]);

  if (!room) {
    return (
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Create Room & Quick Match */}
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
          <div className="flex gap-2">
            <button
              type="button"
              data-testid="quick-match-btn"
              onClick={() => wsClient.send({ type: 'QUICK_MATCH', gameMode: 'quick_race', isRanked: false })}
              className="flex-1 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 text-white font-bold text-xs"
            >
              ⚡ Quick Race
            </button>
            <button
              type="button"
              data-testid="ranked-match-btn"
              onClick={() => wsClient.send({ type: 'QUICK_MATCH', gameMode: 'quick_race', isRanked: true })}
              className="flex-1 py-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 text-slate-950 font-bold text-xs"
            >
              🏆 Ranked Arena
            </button>
          </div>
          <h2 className="text-lg font-bold text-white">Create Race Room</h2>
          <input
            type="text"
            value={roomName}
            onChange={(e) => setRoomName(e.target.value)}
            placeholder="Room name (optional)"
            data-testid="create-room-name"
            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
          />
          <div className="grid grid-cols-2 gap-2 text-xs">
            <select
              value={mapId}
              onChange={(e) => setMapId(e.target.value)}
              className="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-200"
            >
              {RACING_MAPS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as DifficultyMode)}
              className="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-200"
            >
              <option value="beginner">Beginner</option>
              <option value="normal">Normal</option>
              <option value="advanced">Advanced</option>
              <option value="expert">Expert</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <select
              value={gameMode}
              onChange={(e) => setGameMode(e.target.value as GameMode)}
              className="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-200"
            >
              {GAME_MODES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
            <select
              value={battleStyle}
              onChange={(e) => setBattleStyle(e.target.value as BattleStyle)}
              className="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-200"
            >
              <option value="competitive">Competitive (Pure Skill)</option>
              <option value="arcade">Arcade (Power-Ups)</option>
            </select>
          </div>
          <div className="flex items-center justify-between text-xs">
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguageMode)}
              className="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-200"
            >
              <option value="en">English</option>
              <option value="vi">Tiếng Việt (Có dấu)</option>
              <option value="bilingual">Song ngữ (EN + VI)</option>
            </select>
            <select
              value={durationSeconds}
              onChange={(e) => setDurationSeconds(Number(e.target.value))}
              className="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-200"
            >
              <option value={0}>Đủ đoạn văn</option>
              <option value={30}>Vô tận 30s</option>
              <option value={60}>Vô tận 60s</option>
              <option value={120}>Vô tận 120s</option>
            </select>
            <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
              />
              Public
            </label>
            <label className="flex items-center gap-1.5 text-amber-300 cursor-pointer">
              <input
                type="checkbox"
                checked={isRanked}
                onChange={(e) => setIsRanked(e.target.checked)}
              />
              Ranked
            </label>
          </div>
          <button
            type="button"
            data-testid="create-room-btn"
            onClick={() =>
              wsClient.send({
                type: 'CREATE_ROOM',
                name: roomName,
                isPublic,
                mapId,
                difficulty,
                language,
                gameMode,
                battleStyle,
                durationSeconds,
                isRanked,
              })
            }
            className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm transition"
          >
            Create Room
          </button>

          <div className="pt-4 border-t border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-200">Join by Room Code</h3>
              <label className="flex items-center gap-1 text-[11px] text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={joinAsSpectator}
                  onChange={(e) => setJoinAsSpectator(e.target.checked)}
                />
                Spectator
              </label>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="e.g. AB12CD"
                data-testid="join-code-input"
                className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm font-mono uppercase text-white"
              />
              <button
                type="button"
                data-testid="join-code-btn"
                onClick={() => wsClient.send({ type: 'JOIN_ROOM', code: joinCode, asSpectator: joinAsSpectator })}
                className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-sm"
              >
                Join
              </button>
            </div>
          </div>
        </div>

        {/* Public Rooms List */}
        <div className="lg:col-span-2 rounded-2xl bg-slate-900 border border-slate-800 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-sky-400" /> Public Rooms
            </h2>
            <button
              type="button"
              onClick={() => wsClient.send({ type: 'LIST_ROOMS' })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>
          {publicRooms.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-sm">
              No public rooms active right now. Create one to start racing!
            </div>
          ) : (
            <div className="space-y-2.5">
              {publicRooms.map((r) => (
                <div
                  key={r.code}
                  className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-950 border border-slate-800"
                >
                  <div>
                    <div className="font-bold text-white flex items-center gap-2">
                      {r.name}
                      <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-800 text-sky-300">
                        {r.code}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      Host: {r.hostName} · {r.mapId} · {r.difficulty} · {r.language.toUpperCase()}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-mono text-slate-300">
                      {r.playerCount}/{r.maxPlayers}
                    </span>
                    <button
                      type="button"
                      disabled={r.state !== 'WAITING' || r.playerCount >= r.maxPlayers}
                      onClick={() => wsClient.send({ type: 'JOIN_ROOM', code: r.code })}
                      className="px-3.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 font-bold text-xs"
                    >
                      {r.state === 'WAITING' ? 'Join' : r.state}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  const me = room.players.find((p) => p.id === userId);
  const isHost = room.hostId === userId;
  const allReady = room.players.every((p) => p.isHost || p.isReady);
  const canStart = isHost && room.state === 'WAITING' && room.players.length >= 2 && allReady;

  return (
    <div className="space-y-5">
      {/* Room Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-slate-900 border border-slate-800">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold text-white">{room.name}</h2>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-sky-500/20 border border-sky-500/40 text-xs">
              <span className="text-slate-300 font-semibold">Room Code:</span>
              <span
                className="text-sky-300 font-mono text-sm font-bold"
                data-testid="room-code-badge"
              >
                {room.code}
              </span>
              <button
                type="button"
                onClick={() => navigator.clipboard?.writeText(room.code).catch(() => {})}
                className="ml-1 px-1.5 py-0.5 rounded bg-sky-500/25 hover:bg-sky-500/40 text-sky-200 text-[11px] font-semibold"
                title="Copy Room Code"
              >
                Copy
              </button>
            </div>
            <span
              className="px-2 py-0.5 rounded bg-slate-800 text-xs font-mono text-amber-300"
              data-testid="room-state-badge"
            >
              {room.state}
            </span>
          </div>
          <div className="text-xs text-slate-400 mt-1">
            Map: {room.mapId} · Difficulty: {room.difficulty} · Lang: {room.language.toUpperCase()}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {room.state === 'WAITING' && !isHost && me && (
            <button
              type="button"
              data-testid="ready-btn"
              onClick={() => wsClient.send({ type: 'SET_READY', ready: !me.isReady })}
              className={`px-4 py-2 rounded-xl font-bold text-sm transition ${
                me.isReady
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-800 text-white hover:bg-slate-700'
              }`}
            >
              {me.isReady ? 'Ready ✓' : 'Ready Up'}
            </button>
          )}
          {isHost && room.state === 'WAITING' && (
            <button
              type="button"
              disabled={!canStart}
              data-testid="start-race-btn"
              onClick={() => wsClient.send({ type: 'START_RACE' })}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-400 disabled:opacity-40 text-slate-950 font-bold text-sm"
            >
              <Play className="w-4 h-4" /> Start Race
            </button>
          )}
          {room.state === 'FINISHED' && (
            <button
              type="button"
              data-testid="rematch-btn"
              onClick={() => wsClient.send({ type: 'REMATCH' })}
              className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm"
            >
              Rematch
            </button>
          )}
          <button
            type="button"
            data-testid="leave-room-btn"
            onClick={() => wsClient.send({ type: 'LEAVE_ROOM' })}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-rose-500/20 hover:text-rose-300 text-slate-300 text-sm"
          >
            <LogOut className="w-4 h-4" /> Leave
          </button>
        </div>
      </div>

      {/* Host Room Settings in WAITING */}
      {isHost && room.state === 'WAITING' && (
        <div className="flex flex-wrap items-center gap-3 p-3 rounded-xl bg-slate-900/70 border border-slate-800 text-xs">
          <span className="text-slate-400 font-semibold">Room Settings:</span>
          <select
            value={room.mapId}
            onChange={(e) => wsClient.send({ type: 'UPDATE_ROOM_SETTINGS', mapId: e.target.value })}
            className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-slate-200"
          >
            {RACING_MAPS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <select
            value={room.difficulty}
            onChange={(e) =>
              wsClient.send({
                type: 'UPDATE_ROOM_SETTINGS',
                difficulty: e.target.value as DifficultyMode,
              })
            }
            className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-slate-200"
          >
            <option value="beginner">Beginner</option>
            <option value="normal">Normal</option>
            <option value="advanced">Advanced</option>
            <option value="expert">Expert</option>
          </select>
          <select
            value={room.language}
            onChange={(e) =>
              wsClient.send({
                type: 'UPDATE_ROOM_SETTINGS',
                language: e.target.value as LanguageMode,
              })
            }
            className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-slate-200"
          >
            <option value="en">English</option>
            <option value="vi">Tiếng Việt (Có dấu)</option>
            <option value="bilingual">Song ngữ (EN + VI)</option>
          </select>
        </div>
      )}

      {/* Boss Battle HP Bar */}
      {room.gameMode === 'boss_battle' && typeof room.bossHp === 'number' && (
        <div className="p-3.5 rounded-xl bg-slate-900 border border-rose-500/40 space-y-1.5">
          <div className="flex justify-between text-xs font-bold">
            <span className="text-rose-400">Cyber Kraken (Simulated Co-op Boss)</span>
            <span className="font-mono text-slate-200">
              {room.bossHp} / {room.bossMaxHp || 1000} HP
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-950 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-rose-500 to-orange-400 transition-all duration-150"
              style={{ width: `${Math.max(0, (room.bossHp / (room.bossMaxHp || 1000)) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Arcade Power-Up Bar */}
      {room.state === 'RACING' && room.battleStyle === 'arcade' && me && (
        <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-slate-900 border border-amber-500/40 text-xs">
          <span className="font-bold text-amber-300">
            Arcade Power-Ups (Charges: {me.powerUpCharges ?? 0}):
          </span>
          {POWERUPS.map((pu) => (
            <button
              key={pu.id}
              type="button"
              disabled={(me.powerUpCharges ?? 0) <= 0 || me.finished}
              onClick={() => wsClient.send({ type: 'ACTIVATE_POWERUP', powerUp: pu.id })}
              title={pu.description}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-amber-500 hover:text-slate-950 disabled:opacity-40 font-semibold text-slate-200 transition"
            >
              {pu.name}
            </button>
          ))}
          {me.activePowerUp && (
            <span className="ml-auto px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">
              Active: {me.activePowerUp}
            </span>
          )}
        </div>
      )}

      {/* Spectator Banner */}
      {!me && (
        <div className="p-3 rounded-xl bg-sky-500/15 border border-sky-500/40 text-sky-200 text-xs font-semibold">
          Spectator Mode — Watching live race ({room.spectatorCount ?? 1} spectators). Input disabled.
        </div>
      )}

      {/* Racing Track */}
      <RacingTrack
        mapId={room.mapId}
        players={room.players}
        currentUserId={userId}
        isRacing={room.state === 'RACING'}
        countdownSeconds={countdownSec}
        graphicsQuality={graphicsQuality}
      />

      {/* Active Typing Area */}
      {(room.state === 'RACING' || room.state === 'COUNTDOWN') && me && (
        <TypingArea
          paragraph={room.paragraph}
          raceKey={room.raceId}
          disabled={room.state !== 'RACING' || me.finished}
          wpm={me.wpm}
          accuracy={me.accuracy}
          combo={me.combo}
          nitroActive={me.nitroActive}
          bestWpm={bestWpm}
          timeLeftSec={timeLeftSec}
          onProgress={(typedText, keystrokeDelta, hadError) => {
            if (room.raceId) {
              seqRef.current += 1;
              wsClient.send({
                type: 'TYPE_UPDATE',
                raceId: room.raceId,
                typedText,
                seq: seqRef.current,
                keystrokeDelta,
                hadError,
              });
            }
          }}
        />
      )}

      {/* Results Podium */}
      {room.state === 'FINISHED' && raceResults && (
        <div
          className="rounded-2xl bg-slate-900 border border-amber-500/40 p-5 space-y-3"
          data-testid="results-podium"
        >
          <h3 className="text-lg font-bold text-amber-400 flex items-center gap-2">
            <Trophy className="w-5 h-5" /> Race Results
          </h3>
          <div className="space-y-2">
            {raceResults.map((r) => (
              <div
                key={r.playerId}
                className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800 text-sm"
              >
                <div className="flex items-center gap-3">
                  <span className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-300 font-bold flex items-center justify-center">
                    #{r.rank}
                  </span>
                  <span className="font-bold text-white">{r.username}</span>
                </div>
                <div className="flex items-center gap-4 font-mono text-xs">
                  <span className="text-sky-400">{r.wpm} WPM</span>
                  <span className="text-emerald-400">{r.accuracy}%</span>
                  <span className="text-amber-300">+{r.coinsEarned} Coins</span>
                  <span className="text-purple-300">+{r.xpEarned} XP</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Waiting Players & Room Chat */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-2">
          <h3 className="text-sm font-bold text-slate-200">
            Racers ({room.players.length}/{room.maxPlayers})
          </h3>
          {room.players.map((p) => (
            <div
              key={p.id}
              className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs"
            >
              <div className="flex items-center gap-2">
                {p.isHost && <Crown className="w-3.5 h-3.5 text-amber-400" />}
                <span className="font-semibold text-white">{p.username}</span>
                {!p.connected && <span className="text-rose-400">(Disconnected)</span>}
              </div>
              <span
                className={`px-2 py-0.5 rounded font-semibold ${
                  p.isReady
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {p.isHost ? 'Host' : p.isReady ? 'Ready' : 'Not Ready'}
              </span>
            </div>
          ))}
        </div>

        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 flex flex-col">
          <h3 className="text-sm font-bold text-slate-200 mb-2">Room Chat</h3>
          <div className="flex-1 max-h-32 overflow-y-auto space-y-1 text-xs mb-2">
            {room.chatMessages.map((m) => (
              <div key={m.id}>
                <span className="font-semibold text-sky-400">{m.senderName}: </span>
                <span className="text-slate-300">{m.text}</span>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-1 mb-2">
            {QUICK_CHAT_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => wsClient.send({ type: 'ROOM_CHAT', text: preset, isPreset: true })}
                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-300"
              >
                {preset}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!chatText.trim()) return;
              wsClient.send({ type: 'ROOM_CHAT', text: chatText });
              setChatText('');
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Send message..."
              className="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-sky-500 text-slate-950 font-bold text-xs"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
