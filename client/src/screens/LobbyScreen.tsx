import React, { useEffect, useMemo, useState } from 'react';
import {
  ALL_ROLE_IDS,
  ROLE_REGISTRY,
  buildDefaultComposition,
  validateRoleComposition,
} from '@shared/roles';
import type { FriendEntry, GameMode, RoleId, RoomView, TieRule } from '@shared/types';
import { wsClient } from '../lib/wsClient';
import { apiFetch } from '../lib/api';
import { useI18n } from '../i18n/I18nContext';
import { formatMode } from '../i18n/translations';
import { PlayerAvatar, RoleEmblem } from '../components/WerewolfArtwork';
import {
  Check,
  Clock,
  Copy,
  Crown,
  LogOut,
  MessageSquare,
  Play,
  Send,
  Settings,
  ShieldAlert,
  SlidersHorizontal,
  UserPlus,
  Users,
  X,
} from 'lucide-react';

interface LobbyScreenProps {
  userId: string;
  room: RoomView;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({ userId, room }) => {
  const { lang, t } = useI18n();
  const [copied, setCopied] = useState(false);
  const [chatText, setChatText] = useState('');
  const [friends, setFriends] = useState<FriendEntry[]>([]);
  const [invitedUserId, setInvitedUserId] = useState<string | null>(null);

  const isHost = room.hostId === userId;
  const me = room.players.find((p) => p.id === userId);
  const isHumanMod = room.settings.moderatorMode === 'human';
  const activeCount = room.players.filter((p) => !p.isModerator).length;
  const allGuestsReady = room.players.every((p) => p.isHost || p.isReady);

  const compValidation = useMemo(
    () => validateRoleComposition(room.settings.roleComposition, activeCount),
    [room.settings.roleComposition, activeCount]
  );

  const canStart =
    isHost &&
    allGuestsReady &&
    activeCount >= room.settings.minPlayers &&
    activeCount <= room.settings.maxPlayers &&
    compValidation.ok;

  useEffect(() => {
    apiFetch<{ friends: FriendEntry[] }>('/social/friends')
      .then((res) => setFriends(res.friends.filter((f) => f.status === 'accepted')))
      .catch(() => {});
  }, []);

  const copyInvite = () => {
    const url = `${window.location.origin}/?join=${room.code}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const updateSettings = (patch: Partial<RoomView['settings']>) => {
    if (!isHost) return;
    wsClient.send({ type: 'UPDATE_SETTINGS', settings: patch });
  };

  const adjustRoleCount = (roleId: RoleId, delta: number) => {
    if (!isHost) return;
    const current = Number(room.settings.roleComposition[roleId] || 0);
    const nextVal = Math.max(0, current + delta);
    const nextComp = { ...room.settings.roleComposition };
    if (nextVal === 0) delete nextComp[roleId];
    else nextComp[roleId] = nextVal;
    updateSettings({ mode: 'custom', roleComposition: nextComp });
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    wsClient.send({ type: 'SEND_CHAT', channel: 'lobby', text: chatText });
    setChatText('');
  };

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="salem-panel rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-violet-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>
              {t('lobbyTitle')} • {formatMode(room.settings.mode, lang)}
            </span>
          </div>
          <h2 className="font-chronicle text-xl sm:text-2xl font-black text-slate-50">
            {room.name}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="salem-well px-3.5 py-2 rounded-xl border-violet-400/35 flex items-center gap-2">
            <span className="text-xs text-slate-400">{t('roomCode')}:</span>
            <span
              className="font-retro text-base font-black text-amber-300 tracking-widest"
              data-testid="room-code-badge"
            >
              {room.code}
            </span>
          </div>

          <button
            type="button"
            onClick={copyInvite}
            data-testid="copy-invite-btn"
            className="salem-btn-oak inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-violet-300" />
            )}
            {copied ? t('copied') : t('copyInviteLink')}
          </button>

          <button
            type="button"
            onClick={() => wsClient.send({ type: 'LEAVE_ROOM' })}
            data-testid="leave-room-btn"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-950/70 hover:bg-rose-900/80 border border-rose-500/45 text-xs font-bold text-rose-100 transition"
          >
            <LogOut className="w-3.5 h-3.5" /> {t('leaveRoomBtn')}
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Left: Players & Chat */}
        <div className="lg:col-span-5 space-y-5">
          {/* Player List */}
          <div className="salem-panel rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-100 flex items-center gap-2">
                <Users className="w-4 h-4 text-violet-300" />
                {t('playersCount')} ({activeCount}/{room.settings.maxPlayers})
              </h3>
              {room.spectatorCount > 0 && (
                <span className="text-xs text-slate-400">
                  +{room.spectatorCount} {t('spectateBtn')}
                </span>
              )}
            </div>

            <div className="space-y-2" data-testid="lobby-player-list">
              {room.players.map((p, idx) => (
                <div
                  key={p.id}
                  data-testid={`lobby-player-${p.username}`}
                  className="salem-well p-2.5 rounded-xl flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <PlayerAvatar
                      avatarId={p.avatarId}
                      size="sm"
                      seed={p.seatNumber || idx + 1}
                      username={p.username}
                    />
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-100 truncate flex items-center gap-1.5">
                        {p.displayName}
                        {p.isHost && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-400/35 text-[10px]">
                            <Crown className="w-3 h-3" /> {t('hostBadge')}
                          </span>
                        )}
                        {p.isModerator && (
                          <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-200 border border-sky-400/35 text-[10px]">
                            {t('modBadge')}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400">@{p.username}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border ${
                        p.isReady
                          ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200'
                          : 'bg-slate-900/75 border-slate-600/45 text-slate-400'
                      }`}
                    >
                      {p.isReady ? t('readyBadge') : t('waitingBadge')}
                    </span>
                    {isHost && p.id !== userId && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            wsClient.send({ type: 'TRANSFER_HOST', targetUserId: p.id })
                          }
                          aria-label={`${t('makeHostBtn')} ${p.username}`}
                          title={t('makeHostBtn')}
                          className="salem-btn-oak p-1.5 rounded-lg text-slate-300 hover:text-amber-300"
                        >
                          <Crown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            wsClient.send({ type: 'KICK_PLAYER', targetUserId: p.id })
                          }
                          aria-label={`${t('kickBtn')} ${p.username}`}
                          title={t('kickBtn')}
                          data-testid={`kick-${p.username}`}
                          className="salem-btn-oak p-1.5 rounded-lg text-slate-300 hover:text-rose-300 hover:border-rose-500/50"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Ready / Start Controls (Emerald Start CTA matching reference video) */}
            {!room.isSpectator && (
              <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-500/20">
                {!isHost && me && (
                  <button
                    type="button"
                    onClick={() => wsClient.send({ type: 'SET_READY', ready: !me.isReady })}
                    data-testid="ready-btn"
                    className={`flex-1 py-2.5 rounded-xl font-bold text-sm transition ${
                      me.isReady ? 'salem-btn-oak text-slate-100' : 'wolf-btn-emerald'
                    }`}
                  >
                    {me.isReady ? t('unreadyBtn') : t('readyBtn')}
                  </button>
                )}

                {isHost && (
                  <button
                    type="button"
                    disabled={!canStart}
                    onClick={() => wsClient.send({ type: 'START_GAME' })}
                    data-testid="start-game-btn"
                    className="wolf-btn-emerald flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-xl disabled:opacity-45 font-bold text-sm"
                  >
                    <Play className="w-4 h-4" /> {t('startGameBtn')}
                  </button>
                )}
              </div>
            )}

            {isHost && !canStart && (
              <div className="text-xs text-amber-200 bg-amber-500/10 border border-amber-400/35 rounded-xl p-2.5">
                {activeCount < room.settings.minPlayers
                  ? lang === 'vi'
                    ? `Cần tối thiểu ${room.settings.minPlayers} người chơi (hiện có ${activeCount}).`
                    : `Need at least ${room.settings.minPlayers} active players (currently ${activeCount}).`
                  : !allGuestsReady
                  ? lang === 'vi'
                    ? 'Đang chờ tất cả người chơi nhấn Sẵn Sàng.'
                    : 'Waiting for all players to mark Ready.'
                  : lang === 'vi'
                  ? `Số vai trò (${compValidation.totalRoles}) phải bằng số người chơi (${activeCount}) và cân bằng.`
                  : compValidation.error}
              </div>
            )}

            {/* Invite Online Friends */}
            {friends.length > 0 && (
              <div className="pt-3 border-t border-slate-500/20 space-y-2">
                <div className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                  <UserPlus className="w-3.5 h-3.5 text-violet-300" /> {t('inviteFriendLabel')}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {friends.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        wsClient.send({ type: 'SEND_ROOM_INVITE', targetUserId: f.id });
                        setInvitedUserId(f.id);
                        setTimeout(() => setInvitedUserId(null), 2000);
                      }}
                      className="salem-btn-oak px-2.5 py-1 rounded-lg text-xs"
                    >
                      {invitedUserId === f.id ? t('inviteSent') : `+ ${f.displayName}`}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Hội Thoại Chat Panel with Royal Purple Header */}
          <div className="salem-panel rounded-2xl overflow-hidden flex flex-col">
            <div className="px-4 py-2.5 bg-gradient-to-r from-violet-700/85 to-indigo-700/80 border-b border-violet-400/25 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-violet-200" /> {t('tabLobbyChat')}
              </h3>
            </div>
            <div className="p-4 space-y-3">
              <div className="h-44 overflow-y-auto space-y-1.5 pr-1 text-xs">
                {room.chatMessages
                  .filter((m) => m.channel === 'lobby')
                  .map((m) => (
                    <div key={m.id} className="salem-well p-2 rounded-lg">
                      <span className="font-bold text-amber-300">{m.senderName}: </span>
                      <span className="text-slate-100">{m.text}</span>
                    </div>
                  ))}
              </div>
              {!room.isSpectator && (
                <form onSubmit={handleSendChat} className="flex gap-2">
                  <input
                    type="text"
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder={t('chatPlaceholder')}
                    maxLength={240}
                    data-testid="lobby-chat-input"
                    className="salem-input flex-1 px-3 py-2 rounded-xl text-xs"
                  />
                  <button
                    type="submit"
                    aria-label={t('sendBtn')}
                    className="wolf-btn-violet px-3.5 py-2 rounded-xl font-bold text-xs"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>

        {/* Right: Settings & Role Composition */}
        <div className="lg:col-span-7 space-y-5">
          <div className="salem-panel rounded-2xl p-5 space-y-4">
            <h3 className="font-bold text-slate-100 flex items-center gap-2">
              <Settings className="w-4 h-4 text-violet-300" /> {t('lobbySettingsTitle')}
            </h3>

            {/* Subsection 1: Core Rules */}
            <div className="space-y-2.5">
              <div className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5 text-violet-300" />
                {lang === 'vi' ? 'Luật & Quy Mô Phòng' : 'Core Rules & Seat Limits'}
              </div>
              <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block text-slate-300 mb-1">{t('modeLabel')}</label>
                  <select
                    disabled={!isHost}
                    value={room.settings.mode}
                    onChange={(e) => updateSettings({ mode: e.target.value as GameMode })}
                    data-testid="lobby-mode-select"
                    className="salem-input w-full px-2.5 py-2 rounded-xl disabled:opacity-60"
                  >
                    {(['classic', 'beginner', 'advanced', 'chaos', 'custom'] as GameMode[]).map((m) => (
                      <option key={m} value={m}>
                        {formatMode(m, lang)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 mb-1">{t('moderatorModeLabel')}</label>
                  <select
                    disabled={!isHost}
                    value={room.settings.moderatorMode}
                    onChange={(e) =>
                      updateSettings({
                        moderatorMode: e.target.value as 'automated' | 'human',
                      })
                    }
                    className="salem-input w-full px-2.5 py-2 rounded-xl disabled:opacity-60"
                  >
                    <option value="automated">{t('modAuto')}</option>
                    <option value="human">{t('modHuman')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 mb-1">{t('tieRuleLabel')}</label>
                  <select
                    disabled={!isHost}
                    value={room.settings.tieRule}
                    onChange={(e) => updateSettings({ tieRule: e.target.value as TieRule })}
                    className="salem-input w-full px-2.5 py-2 rounded-xl disabled:opacity-60"
                  >
                    <option value="no_elimination">{t('tieNoElim')}</option>
                    <option value="revote">{t('tieRevote')}</option>
                    {isHumanMod && <option value="host_decides">{t('tieHost')}</option>}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 mb-1">{t('seerModeLabel')}</label>
                  <select
                    disabled={!isHost}
                    value={room.settings.seerResultMode}
                    onChange={(e) =>
                      updateSettings({
                        seerResultMode: e.target.value as 'team' | 'exact_role',
                      })
                    }
                    className="salem-input w-full px-2.5 py-2 rounded-xl disabled:opacity-60"
                  >
                    <option value="team">{t('seerTeam')}</option>
                    <option value="exact_role">{t('seerExact')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 mb-1">{t('minPlayersLabel')} (4–20)</label>
                  <input
                    type="number"
                    disabled={!isHost}
                    min={4}
                    max={20}
                    value={room.settings.minPlayers}
                    onChange={(e) => updateSettings({ minPlayers: Number(e.target.value) })}
                    data-testid="lobby-min-players"
                    className="salem-input w-full px-2.5 py-2 rounded-xl font-retro disabled:opacity-60"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 mb-1">{t('maxPlayersLabel')} (4–20)</label>
                  <input
                    type="number"
                    disabled={!isHost}
                    min={room.settings.minPlayers}
                    max={20}
                    value={room.settings.maxPlayers}
                    onChange={(e) => updateSettings({ maxPlayers: Number(e.target.value) })}
                    data-testid="lobby-max-players"
                    className="salem-input w-full px-2.5 py-2 rounded-xl font-retro disabled:opacity-60"
                  />
                </div>
              </div>
            </div>

            {/* Subsection 2: Phase Timers */}
            <div className="pt-3 border-t border-slate-500/20 space-y-2.5">
              <div className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-300" />
                {lang === 'vi' ? 'Thời Lượng Giai Đoạn (giây)' : 'Phase Timers (seconds)'}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 text-xs">
                <div>
                  <label className="block text-slate-300 mb-1">{t('nightSecLabel')}</label>
                  <input
                    type="number"
                    disabled={!isHost}
                    min={5}
                    max={180}
                    value={room.settings.nightDurationSeconds}
                    onChange={(e) =>
                      updateSettings({ nightDurationSeconds: Number(e.target.value) })
                    }
                    data-testid="lobby-night-sec"
                    className="salem-input w-full px-2.5 py-2 rounded-xl font-retro disabled:opacity-60"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 mb-1">{t('discussSecLabel')}</label>
                  <input
                    type="number"
                    disabled={!isHost}
                    min={5}
                    max={300}
                    value={room.settings.discussionDurationSeconds}
                    onChange={(e) =>
                      updateSettings({ discussionDurationSeconds: Number(e.target.value) })
                    }
                    data-testid="lobby-discuss-sec"
                    className="salem-input w-full px-2.5 py-2 rounded-xl font-retro disabled:opacity-60"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 mb-1">{t('voteSecLabel')}</label>
                  <input
                    type="number"
                    disabled={!isHost}
                    min={5}
                    max={180}
                    value={room.settings.votingDurationSeconds}
                    onChange={(e) =>
                      updateSettings({ votingDurationSeconds: Number(e.target.value) })
                    }
                    data-testid="lobby-vote-sec"
                    className="salem-input w-full px-2.5 py-2 rounded-xl font-retro disabled:opacity-60"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 mb-1">
                    {lang === 'vi' ? 'Hiện Vai (s)' : 'Reveal (s)'}
                  </label>
                  <input
                    type="number"
                    disabled={!isHost}
                    min={1}
                    max={30}
                    value={room.settings.roleRevealSeconds}
                    onChange={(e) =>
                      updateSettings({ roleRevealSeconds: Number(e.target.value) })
                    }
                    data-testid="lobby-reveal-sec"
                    className="salem-input w-full px-2.5 py-2 rounded-xl font-retro disabled:opacity-60"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 mb-1">
                    {lang === 'vi' ? 'Bình Minh (s)' : 'Dawn (s)'}
                  </label>
                  <input
                    type="number"
                    disabled={!isHost}
                    min={1}
                    max={20}
                    value={room.settings.dawnSeconds}
                    onChange={(e) =>
                      updateSettings({ dawnSeconds: Number(e.target.value) })
                    }
                    data-testid="lobby-dawn-sec"
                    className="salem-input w-full px-2.5 py-2 rounded-xl font-retro disabled:opacity-60"
                  />
                </div>
              </div>
            </div>

            {/* Subsection 3: Toggles */}
            <div className="grid sm:grid-cols-2 gap-2.5 text-xs pt-3 border-t border-slate-500/20">
              {[
                { key: 'revealRoleOnDeath', label: t('revealOnDeathLabel') },
                { key: 'allowSpectators', label: t('allowSpectatorsLabel') },
                { key: 'allowDeadChat', label: t('allowDeadChatLabel') },
                { key: 'allowAbstain', label: t('allowAbstainLabel') },
                { key: 'allowVoteChange', label: t('allowVoteChangeLabel') },
              ].map((opt) => (
                <label
                  key={opt.key}
                  className="flex items-center gap-2 text-slate-200 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    disabled={!isHost}
                    checked={Boolean(room.settings[opt.key as keyof typeof room.settings])}
                    onChange={(e) =>
                      updateSettings({ [opt.key]: e.target.checked } as Partial<RoomView['settings']>)
                    }
                    className="w-4 h-4 accent-violet-500"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Role Composition */}
          <div className="salem-panel rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-slate-100 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-300" /> {t('roleCompositionTitle')} (
                {compValidation.totalRoles}/{activeCount})
              </h3>
              {isHost && (
                <button
                  type="button"
                  onClick={() =>
                    updateSettings({
                      roleComposition: buildDefaultComposition(
                        Math.max(4, activeCount),
                        room.settings.mode === 'custom' ? 'classic' : room.settings.mode
                      ),
                    })
                  }
                  className="salem-btn-oak px-3 py-1.5 rounded-lg text-xs text-amber-300 font-bold"
                >
                  {t('autoBalanceBtn')}
                </button>
              )}
            </div>

            <div
              className={`text-xs px-3 py-2 rounded-xl border ${
                compValidation.ok
                  ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200'
                  : 'bg-rose-500/15 border-rose-400/45 text-rose-200'
              }`}
            >
              {compValidation.ok
                ? t('roleBalanceValid')
                : lang === 'vi'
                ? `${t('roleBalanceNeedMore')} (${compValidation.totalRoles}/${activeCount})`
                : compValidation.error}
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5">
              {ALL_ROLE_IDS.map((rid) => {
                const def = ROLE_REGISTRY[rid];
                const cnt = Number(room.settings.roleComposition[rid] || 0);
                const factionBorder =
                  def.team === 'werewolf'
                    ? 'border-l-rose-400'
                    : def.team === 'solo'
                    ? 'border-l-sky-400'
                    : 'border-l-emerald-400';
                return (
                  <div
                    key={rid}
                    className={`salem-well p-2.5 rounded-xl border-l-4 ${factionBorder} flex items-center justify-between gap-2 ${
                      cnt > 0 ? 'opacity-100' : 'opacity-65'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <RoleEmblem roleId={rid} size="sm" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-100 truncate">
                          {def.name[lang]}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {lang === 'vi'
                            ? def.category === 'core'
                              ? 'Cơ bản'
                              : 'Mở rộng'
                            : def.category}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isHost && (
                        <button
                          type="button"
                          onClick={() => adjustRoleCount(rid, -1)}
                          aria-label={`Decrease ${def.name[lang]}`}
                          className="salem-btn-oak w-7 h-7 rounded-lg text-xs font-bold"
                        >
                          -
                        </button>
                      )}
                      <span className="w-5 text-center font-retro text-xs font-bold text-amber-300">
                        {cnt}
                      </span>
                      {isHost && (
                        <button
                          type="button"
                          onClick={() => adjustRoleCount(rid, 1)}
                          aria-label={`Increase ${def.name[lang]}`}
                          className="salem-btn-oak w-7 h-7 rounded-lg text-xs font-bold"
                        >
                          +
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
