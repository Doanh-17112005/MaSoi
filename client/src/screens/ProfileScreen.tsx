import React, { useRef, useState } from 'react';
import { ROLE_REGISTRY } from '@shared/roles';
import { ACHIEVEMENT_DEFINITIONS, AVATAR_CATALOG } from '@shared/werewolfRules';
import type { GameResultSummary, UserProfile } from '@shared/types';
import { apiFetch } from '../lib/api';
import { resizeImageFileToAvatarDataUrl } from '../lib/clientPrefs';
import { useI18n } from '../i18n/I18nContext';
import { formatMode, formatWinner } from '../i18n/translations';
import { PlayerAvatar, RoleEmblem } from '../components/WerewolfArtwork';
import { TownCharacter2D } from '../components/TownCharacter2D';
import { Award, Check, History, Star, Trash2, Trophy, Upload, User } from 'lucide-react';

interface ProfileScreenProps {
  user: UserProfile;
  onRefreshUser: () => Promise<void>;
  customAvatarDataUrl?: string | null;
  onUpdateCustomAvatar?: (url: string | null) => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  user,
  onRefreshUser,
  customAvatarDataUrl,
  onUpdateCustomAvatar,
}) => {
  const { lang, t } = useI18n();
  const [displayName, setDisplayName] = useState(user.displayName);
  const [avatarId, setAvatarId] = useState(user.avatarId);
  const [bio, setBio] = useState(user.bio);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);
  const [avatarErr, setAvatarErr] = useState('');
  const [expandedGame, setExpandedGame] = useState<GameResultSummary | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onUpdateCustomAvatar) return;
    setAvatarErr('');
    try {
      const dataUrl = await resizeImageFileToAvatarDataUrl(file);
      onUpdateCustomAvatar(dataUrl);
    } catch (err) {
      setAvatarErr((err as Error).message);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/profile', {
        method: 'PUT',
        body: JSON.stringify({ displayName, avatarId, bio }),
      });
      await onRefreshUser();
      setSavedMsg(true);
      setTimeout(() => setSavedMsg(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  const loadGameDetail = async (gameId: string) => {
    if (expandedGame?.gameId === gameId) {
      setExpandedGame(null);
      return;
    }
    const res = await apiFetch<{ game: GameResultSummary }>(`/games/${gameId}`).catch(() => null);
    if (res?.game) setExpandedGame(res.game);
  };

  const unlockedSet = new Set(user.achievements.map((a) => a.id));
  const xpIntoLevel = user.xp % 100;
  const selectedAvatarDef =
    AVATAR_CATALOG.find((a) => a.id === avatarId) || AVATAR_CATALOG[0];

  return (
    <div className="space-y-6" data-testid="profile-screen">
      {/* Header & Summary Stats */}
      <div className="salem-panel rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          {customAvatarDataUrl ? (
            <img
              src={customAvatarDataUrl}
              alt={user.displayName}
              className="w-14 h-14 rounded-full object-cover border-2 border-violet-400 shrink-0"
            />
          ) : (
            <PlayerAvatar avatarId={user.avatarId} size="lg" />
          )}
          <div className="space-y-1">
            <h2 className="font-chronicle text-2xl font-black text-slate-50">
              {user.displayName}
            </h2>
            <div className="text-xs text-slate-400 flex flex-wrap items-center gap-2">
              <span>@{user.username}</span>
              <span>•</span>
              <span className="font-retro text-amber-300 font-bold">
                {lang === 'vi' ? 'Cấp' : 'Level'} {user.level} ({user.xp} XP)
              </span>
            </div>
            <div className="w-44 h-1.5 rounded-full bg-slate-950 overflow-hidden border border-slate-700">
              <div
                className="h-full bg-gradient-to-r from-violet-500 to-amber-400"
                style={{ width: `${Math.max(6, xpIntoLevel)}%` }}
              />
            </div>
            {user.bio && <p className="text-xs text-slate-200 mt-1">{user.bio}</p>}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div className="salem-well p-3 rounded-xl">
            <div className="text-lg font-retro font-black text-slate-100" data-testid="profile-games-played">
              {user.gamesPlayed}
            </div>
            <div className="text-[11px] text-slate-400">{t('gamesPlayed')}</div>
          </div>
          <div className="salem-well p-3 rounded-xl">
            <div className="text-lg font-retro font-black text-emerald-400">{user.wins}</div>
            <div className="text-[11px] text-slate-400">{t('winsLabel')}</div>
          </div>
          <div className="salem-well p-3 rounded-xl">
            <div className="text-lg font-retro font-black text-rose-400">{user.losses}</div>
            <div className="text-[11px] text-slate-400">{t('lossesLabel')}</div>
          </div>
          <div className="salem-well p-3 rounded-xl">
            <div className="text-lg font-retro font-black text-amber-300">{user.winRate}%</div>
            <div className="text-[11px] text-slate-400">{t('winRateLabel')}</div>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Edit Identity + Favorite Roles */}
        <div className="lg:col-span-5 space-y-5">
          <form onSubmit={handleSave} className="salem-panel rounded-2xl p-5 space-y-4">
            <h3 className="font-bold text-slate-100 flex items-center gap-2">
              <User className="w-4 h-4 text-violet-300" /> {t('editProfileTitle')}
            </h3>

            <div>
              <label className="block text-xs text-slate-300 mb-1">
                {lang === 'vi' ? 'Tên Hiển Thị' : 'Display Name'}
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                minLength={2}
                maxLength={24}
                className="salem-input w-full px-3 py-2 rounded-xl text-sm"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1.5">
                {lang === 'vi' ? 'Ảnh Đại Diện & Nhân Vật Làng' : 'Avatar & Village Character'}
              </label>

              {/* Full-Body Character Showcase */}
              <div className="salem-well rounded-xl p-3 mb-3 border border-violet-400/30 flex items-center gap-4 bg-gradient-to-br from-[#161a36]/90 via-[#0d1426] to-[#0a1a24]/85">
                <div className="w-20 h-24 shrink-0 flex items-center justify-center rounded-lg bg-[#080d1a]/90 border border-violet-400/30 p-1 pixel-art">
                  <TownCharacter2D
                    avatarId={avatarId}
                    username={user.username}
                    seatNumber={1}
                    facingCenterAngleDeg={0}
                    isBackView={false}
                    isNight={true}
                    idleBreath={true}
                  />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="text-[11px] font-bold text-violet-300">
                    {lang === 'vi' ? 'Nhân vật Pixel đã chọn' : 'Selected Pixel Character'}
                  </div>
                  <div className="font-chronicle text-base font-black text-slate-50 truncate">
                    {selectedAvatarDef.label[lang]}
                  </div>
                  <div className="text-[11px] text-slate-400 leading-snug">
                    {lang === 'vi'
                      ? 'Hiển thị trực tiếp trên bản đồ làng ngày & đêm.'
                      : 'Renders live on the Day & Night village map.'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {AVATAR_CATALOG.map((av, idx) => (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() => setAvatarId(av.id)}
                    className={`p-2 rounded-xl border flex flex-col items-center gap-1.5 transition cursor-pointer ${
                      avatarId === av.id
                        ? 'bg-violet-500/20 border-violet-400 ring-1 ring-violet-400 shadow-[0_0_16px_rgba(139,92,246,0.35)]'
                        : 'salem-well hover:border-violet-400/45'
                    }`}
                  >
                    <PlayerAvatar avatarId={av.id} size="md" seed={idx + 1} />
                    <span className="text-[10px] font-semibold text-slate-200 truncate w-full text-center">
                      {av.label[lang]}
                    </span>
                  </button>
                ))}
              </div>

              {onUpdateCustomAvatar && (
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="salem-btn-oak px-3 py-1.5 rounded-lg text-xs font-semibold text-violet-200 inline-flex items-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {lang === 'vi' ? 'Tải ảnh đại diện' : 'Upload Custom Photo'}
                  </button>
                  {customAvatarDataUrl && (
                    <button
                      type="button"
                      onClick={() => onUpdateCustomAvatar(null)}
                      className="salem-btn-oak px-2.5 py-1.5 rounded-lg border-rose-500/40 text-xs font-semibold text-rose-300 inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {lang === 'vi' ? 'Xóa ảnh' : 'Remove Photo'}
                    </button>
                  )}
                  {avatarErr && <span className="text-[11px] text-rose-400">{avatarErr}</span>}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1">
                {lang === 'vi' ? 'Giới Thiệu' : 'Bio'}
              </label>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                maxLength={160}
                className="salem-input w-full px-3 py-2 rounded-xl text-xs"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="wolf-btn-violet w-full py-2.5 rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2"
            >
              {savedMsg && <Check className="w-4 h-4" />}
              {t('saveProfileBtn')}
            </button>
          </form>

          {/* Favorite Roles */}
          <div className="salem-panel rounded-2xl p-5 space-y-3">
            <h3 className="font-bold text-slate-100 flex items-center gap-2">
              <Star className="w-4 h-4 text-amber-300" /> {t('favoriteRolesTitle')}
            </h3>
            {user.favoriteRoles.length === 0 ? (
              <div className="text-xs text-slate-400">
                {lang === 'vi'
                  ? 'Hãy chơi 1 ván để bắt đầu thống kê vai trò.'
                  : 'Play a match to track role mastery.'}
              </div>
            ) : (
              <div className="space-y-2">
                {user.favoriteRoles.map((fr) => (
                  <div
                    key={fr.roleId}
                    className="salem-well p-2.5 rounded-xl flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2.5">
                      <RoleEmblem roleId={fr.roleId} size="sm" />
                      <span className="text-sm font-bold text-slate-100">
                        {ROLE_REGISTRY[fr.roleId]?.name[lang] || fr.roleId}
                      </span>
                    </div>
                    <div className="text-xs font-retro text-amber-300">
                      {fr.wins}/{fr.games} ({fr.winRate}%)
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Role Stats, Achievements & Recent Matches */}
        <div className="lg:col-span-7 space-y-5">
          <div className="salem-panel rounded-2xl p-5 space-y-3">
            <h3 className="font-bold text-slate-100 flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-300" /> {t('roleStatsTitle')}
            </h3>
            {user.roleStats.length === 0 ? (
              <div className="text-xs text-slate-400">
                {lang === 'vi' ? 'Chưa có thống kê theo vai trò.' : 'No role statistics yet.'}
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-2.5">
                {user.roleStats.map((rs) => (
                  <div
                    key={rs.roleId}
                    className="salem-well p-2.5 rounded-xl flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <RoleEmblem roleId={rs.roleId} size="sm" />
                      <span className="font-bold text-slate-100">
                        {ROLE_REGISTRY[rs.roleId]?.name[lang] || rs.roleId}
                      </span>
                    </div>
                    <span className="font-retro text-slate-200">
                      {rs.games}G • {rs.wins}W ({rs.winRate}%)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="salem-panel rounded-2xl p-5 space-y-3">
            <h3 className="font-bold text-slate-100 flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-300" /> {t('achievementsTitle')}
            </h3>
            <div className="grid sm:grid-cols-2 gap-2.5">
              {ACHIEVEMENT_DEFINITIONS.map((ach) => {
                const unlocked = unlockedSet.has(ach.id);
                return (
                  <div
                    key={ach.id}
                    className={`p-3 rounded-xl border text-xs ${
                      unlocked
                        ? 'bg-violet-500/15 border-amber-400/50'
                        : 'salem-well opacity-65'
                    }`}
                  >
                    <div className="font-bold text-slate-100 flex items-center justify-between">
                      <span>{ach.name[lang]}</span>
                      {unlocked && <span className="text-amber-300">✓</span>}
                    </div>
                    <div className="text-slate-400 mt-1">{ach.description[lang]}</div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="salem-panel rounded-2xl p-5 space-y-3">
            <h3 className="font-bold text-slate-100 flex items-center gap-2">
              <History className="w-4 h-4 text-sky-400" /> {t('recentMatchesTitle')}
            </h3>
            {user.recentMatches.length === 0 ? (
              <div className="text-xs text-slate-400">
                {lang === 'vi' ? 'Chưa có trận đấu hoàn tất nào.' : 'No completed matches yet.'}
              </div>
            ) : (
              <div className="space-y-2">
                {user.recentMatches.map((m) => (
                  <div key={m.gameId} className="salem-well rounded-xl p-3">
                    <button
                      type="button"
                      onClick={() => loadGameDetail(m.gameId)}
                      className="w-full flex flex-wrap items-center justify-between gap-2 text-left text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <RoleEmblem roleId={m.role} size="sm" />
                        <div>
                          <div className="font-bold text-slate-100">
                            {ROLE_REGISTRY[m.role]?.name[lang]} • {formatMode(m.mode, lang)}
                          </div>
                          <div className="text-slate-400">
                            {formatWinner(m.winningTeam, lang)} ({m.roundsPlayed} rounds)
                          </div>
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded font-bold ${
                          m.won
                            ? 'bg-emerald-900/45 text-emerald-300 border border-emerald-500/40'
                            : 'bg-rose-900/45 text-rose-300 border border-rose-500/40'
                        }`}
                      >
                        {m.won ? t('wonLabel') : t('lostLabel')}
                      </span>
                    </button>

                    {expandedGame?.gameId === m.gameId && (
                      <div className="mt-3 pt-3 border-t border-slate-500/25 text-xs space-y-1 text-slate-200">
                        {expandedGame.players.map((gp) => (
                          <div key={gp.playerId}>
                            • {gp.displayName}: {ROLE_REGISTRY[gp.role]?.name[lang]} (
                            {gp.won ? t('wonLabel') : t('lostLabel')})
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
