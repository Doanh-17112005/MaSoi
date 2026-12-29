import React, { useEffect, useState } from 'react';
import type { GameMode, PublicRoomSummary } from '@shared/types';
import { wsClient } from '../lib/wsClient';
import { useI18n } from '../i18n/I18nContext';
import { formatMode } from '../i18n/translations';
import {
  BookOpen,
  Compass,
  Eye,
  Flame,
  Play,
  Plus,
  RefreshCw,
  Shield,
  Users,
} from 'lucide-react';

interface HomeScreenProps {
  username: string;
  publicRooms: PublicRoomSummary[];
  onNavigateTab: (tab: 'learn' | 'roles' | 'profile' | 'social' | 'settings') => void;
  onQuickPractice?: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  username,
  publicRooms,
  onNavigateTab,
  onQuickPractice,
}) => {
  const { lang, t } = useI18n();
  const [roomName, setRoomName] = useState(() =>
    lang === 'vi' ? `Làng của ${username}` : `${username}'s Village`
  );
  const [roomNameDirty, setRoomNameDirty] = useState(false);

  useEffect(() => {
    if (!roomNameDirty) {
      setRoomName(lang === 'vi' ? `Làng của ${username}` : `${username}'s Village`);
    }
  }, [lang, username, roomNameDirty]);

  const [mode, setMode] = useState<GameMode>('classic');
  const [isPublic, setIsPublic] = useState(true);
  const [minPlayers, setMinPlayers] = useState(6);
  const [maxPlayers, setMaxPlayers] = useState(12);
  const [joinCode, setJoinCode] = useState('');

  useEffect(() => {
    wsClient.send({ type: 'LIST_ROOMS' });
  }, []);

  const handleCreateRoom = (e: React.FormEvent) => {
    e.preventDefault();
    wsClient.send({
      type: 'CREATE_ROOM',
      name: roomName,
      settings: {
        mode,
        isPublic,
        minPlayers,
        maxPlayers: Math.max(minPlayers, maxPlayers),
      },
    });
  };

  const handleJoinCode = (asSpectator: boolean) => {
    const clean = joinCode.trim().toUpperCase();
    if (!clean) return;
    wsClient.send({ type: 'JOIN_ROOM', code: clean, asSpectator });
  };

  return (
    <div className="space-y-6">
      {/* Moonlit Sanctuary Hero Banner */}
      <section className="salem-panel rounded-2xl overflow-hidden">
        <div className="relative h-28 sm:h-36 overflow-hidden border-b border-violet-300/15">
          <div
            className="absolute inset-0 bg-cover bg-no-repeat scale-[1.03]"
            style={{
              backgroundImage: "url('/assets/werewolf-forest-bg.png')",
              backgroundPosition: '50% 22%',
              filter: 'brightness(0.86) contrast(1.08) saturate(1.06)',
            }}
            aria-hidden="true"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#0b1020] via-[#0b1020]/35 to-[#070b14]/35 pointer-events-none"
            aria-hidden="true"
          />
        </div>

        <div className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <h2 className="font-chronicle text-2xl sm:text-3xl font-black text-slate-50">
              {t('appTitle')}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {t('quickMatchDesc')}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5 shrink-0">
            {onQuickPractice && (
              <button
                type="button"
                onClick={onQuickPractice}
                data-testid="home-quick-practice-btn"
                className="wolf-btn-emerald inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-black"
              >
                <Play className="w-4 h-4" />
                {lang === 'vi' ? 'Vào Làng Tập Chơi' : 'Play Village Practice'}
              </button>
            )}
            <button
              type="button"
              onClick={() => wsClient.send({ type: 'QUICK_MATCH', mode })}
              data-testid="quick-match-btn"
              className="wolf-btn-violet inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold"
            >
              <Flame className="w-4 h-4 text-amber-300" /> {t('playNowQuick')}
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('learn')}
              data-testid="home-learn-btn"
              className="salem-btn-oak inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-amber-300"
            >
              <BookOpen className="w-4 h-4" /> {t('navLearn')}
            </button>
          </div>
        </div>
      </section>

      {/* Asymmetric 12-Col Create & Join Grid */}
      <div className="grid lg:grid-cols-12 gap-5">
        {/* Create Village Room (7 cols) */}
        <form
          onSubmit={handleCreateRoom}
          className="lg:col-span-7 salem-panel rounded-2xl p-5 sm:p-6 space-y-4 flex flex-col justify-between"
        >
          <div className="space-y-4">
            <h3 className="font-chronicle text-xl font-bold text-slate-100 flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-violet-500/20 border border-violet-400/40 inline-flex items-center justify-center text-violet-300">
                <Plus className="w-4 h-4" />
              </span>
              {t('createRoomTitle')}
            </h3>

            <div className="grid sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  {t('roomNameLabel')}
                </label>
                <input
                  type="text"
                  value={roomName}
                  onChange={(e) => {
                    setRoomNameDirty(true);
                    setRoomName(e.target.value);
                  }}
                  maxLength={36}
                  data-testid="create-room-name"
                  className="salem-input w-full px-3.5 py-2.5 rounded-xl text-sm font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  {t('modeLabel')}
                </label>
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as GameMode)}
                  data-testid="create-room-mode"
                  className="salem-input w-full px-3 py-2.5 rounded-xl text-sm"
                >
                  {(['classic', 'beginner', 'advanced', 'chaos', 'custom'] as GameMode[]).map((m) => (
                    <option key={m} value={m}>
                      {formatMode(m, lang)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  {lang === 'vi' ? 'Chế Độ Phòng' : 'Visibility'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPublic(true)}
                    className={`py-2.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      isPublic
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 ring-1 ring-emerald-400/40'
                        : 'salem-well text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {t('publicRoom')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPublic(false)}
                    className={`py-2.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      !isPublic
                        ? 'bg-violet-500/20 border-violet-400 text-violet-200 ring-1 ring-violet-400/40'
                        : 'salem-well text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {t('privateRoom')}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  {t('minPlayersLabel')} (4–20)
                </label>
                <input
                  type="number"
                  min={4}
                  max={20}
                  value={minPlayers}
                  onChange={(e) => setMinPlayers(Math.max(4, Math.min(20, Number(e.target.value))))}
                  data-testid="create-room-min"
                  className="salem-input w-full px-3 py-2 rounded-xl text-sm font-retro"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  {t('maxPlayersLabel')} (4–20)
                </label>
                <input
                  type="number"
                  min={minPlayers}
                  max={20}
                  value={maxPlayers}
                  onChange={(e) =>
                    setMaxPlayers(Math.max(minPlayers, Math.min(20, Number(e.target.value))))
                  }
                  data-testid="create-room-max"
                  className="salem-input w-full px-3 py-2 rounded-xl text-sm font-retro"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            data-testid="create-room-btn"
            className="wolf-btn-violet w-full py-3 rounded-xl font-black text-sm"
          >
            {t('createRoomBtn')}
          </button>
        </form>

        {/* Join Room + Quick Plaques (5 cols) */}
        <div className="lg:col-span-5 space-y-5 flex flex-col justify-between">
          <div className="salem-panel rounded-2xl p-5 sm:p-6 space-y-4">
            <h3 className="font-chronicle text-xl font-bold text-slate-100 flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-sky-500/20 border border-sky-400/40 inline-flex items-center justify-center text-sky-300">
                <Compass className="w-4 h-4" />
              </span>
              {t('joinRoomTitle')}
            </h3>
            <p className="text-xs text-slate-400">
              {lang === 'vi'
                ? 'Nhập mã mời 6 ký tự từ trưởng phòng để tham gia bàn chơi hoặc theo dõi.'
                : 'Enter a 6-character invitation code to join the table or spectate live.'}
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                maxLength={6}
                placeholder={t('roomCodePlaceholder')}
                data-testid="join-code-input"
                className="salem-input flex-1 min-w-[130px] px-3.5 py-2.5 rounded-xl font-retro uppercase tracking-widest text-sm"
              />
              <button
                type="button"
                onClick={() => handleJoinCode(false)}
                data-testid="join-code-btn"
                className="salem-btn-crimson px-4 py-2.5 rounded-xl font-bold text-sm whitespace-nowrap shrink-0"
              >
                {t('joinRoomBtn')}
              </button>
              <button
                type="button"
                onClick={() => handleJoinCode(true)}
                data-testid="spectate-code-btn"
                className="salem-btn-oak inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl font-bold text-xs whitespace-nowrap shrink-0"
              >
                <Eye className="w-4 h-4 shrink-0 text-sky-300" /> {t('spectateBtn')}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <button
              type="button"
              onClick={() => onNavigateTab('roles')}
              className="salem-panel salem-card-interactive p-4 rounded-2xl text-left space-y-2"
            >
              <span className="w-9 h-9 rounded-xl bg-sky-500/15 inline-flex items-center justify-center border border-sky-400/35">
                <Shield className="w-4 h-4 text-sky-300" />
              </span>
              <div>
                <div className="font-bold text-sm text-slate-100">{t('navRoles')}</div>
                <div className="text-xs text-slate-400 mt-0.5">
                  {lang === 'vi' ? '13 vai trò Cơ Bản & Mở Rộng' : '13 Core & Expansion Roles'}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('profile')}
              className="salem-panel salem-card-interactive p-4 rounded-2xl text-left space-y-2"
            >
              <span className="w-9 h-9 rounded-xl bg-amber-500/15 inline-flex items-center justify-center border border-amber-400/35">
                <Users className="w-4 h-4 text-amber-300" />
              </span>
              <div>
                <div className="font-bold text-sm text-slate-100">{t('navProfile')}</div>
                <div className="text-xs text-slate-400 mt-0.5">
                  {lang === 'vi' ? 'Tỉ lệ thắng, vai trò & lịch sử' : 'Win rate, roles & history'}
                </div>
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Public Rooms Directory */}
      <section className="salem-panel rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-chronicle text-lg sm:text-xl font-bold text-slate-100 flex items-center gap-2">
            <Users className="w-5 h-5 text-emerald-400" /> {t('publicRoomsTitle')}
          </h3>
          <button
            type="button"
            onClick={() => wsClient.send({ type: 'LIST_ROOMS' })}
            className="salem-btn-oak inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold"
          >
            <RefreshCw className="w-3.5 h-3.5" /> {t('refreshRooms')}
          </button>
        </div>

        {publicRooms.length === 0 ? (
          <div className="salem-well p-6 text-center text-sm text-slate-400 border-dashed border-slate-500/30 rounded-xl">
            {t('noPublicRooms')}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {publicRooms.map((r) => {
              const fillPct = Math.min(
                100,
                Math.round((r.playerCount / Math.max(1, r.maxPlayers)) * 100)
              );
              return (
                <div
                  key={r.code}
                  className="salem-well salem-card-interactive p-4 rounded-xl flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-slate-100 truncate">{r.name}</span>
                      <span className="font-retro text-[11px] px-2 py-0.5 rounded bg-violet-500/15 text-amber-300 border border-violet-400/35 shrink-0">
                        {r.code}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400">
                      {formatMode(r.mode, lang)} • {r.hostName}
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div className="h-1.5 rounded-full bg-slate-950 overflow-hidden border border-slate-700/60">
                      <div
                        className="h-full bg-emerald-500 transition-all"
                        style={{ width: `${fillPct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-retro font-bold text-emerald-300">
                        {r.playerCount}/{r.maxPlayers} {t('playersCount')}
                      </span>
                      <button
                        type="button"
                        onClick={() => wsClient.send({ type: 'JOIN_ROOM', code: r.code })}
                        className="wolf-btn-violet px-3.5 py-1.5 rounded-lg text-xs font-bold"
                      >
                        {t('joinRoomBtn')}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
