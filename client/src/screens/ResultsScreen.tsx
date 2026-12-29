import React from 'react';
import { ROLE_REGISTRY } from '@shared/roles';
import type { GameResultSummary, RoomView } from '@shared/types';
import { wsClient } from '../lib/wsClient';
import { useI18n } from '../i18n/I18nContext';
import {
  formatAnnouncementText,
  formatDeathCause,
  formatNightAction,
  formatTeam,
  formatWinner,
} from '../i18n/translations';
import { PlayerAvatar, RoleEmblem } from '../components/WerewolfArtwork';
import { Crown, Heart, LogOut, RotateCcw, ScrollText, Trophy } from 'lucide-react';

interface ResultsScreenProps {
  userId: string;
  room: RoomView;
  result: GameResultSummary;
}

export const ResultsScreen: React.FC<ResultsScreenProps> = ({ userId, room, result }) => {
  const { lang, t } = useI18n();
  const isHost = room.hostId === userId;
  const seatByPlayerId = new Map(room.players.map((rp) => [rp.id, rp.seatNumber]));

  const isWerewolfWin = result.winningTeam === 'werewolf';
  const isVillageWin = result.winningTeam === 'village';

  const bannerAccent = isWerewolfWin
    ? 'border-rose-500/60 bg-gradient-to-b from-rose-950/45 to-[#0b1020]'
    : isVillageWin
    ? 'border-amber-400/60 gold-glow bg-gradient-to-b from-violet-950/35 to-[#0b1020]'
    : 'border-sky-400/55 bg-gradient-to-b from-sky-950/35 to-[#0b1020]';

  return (
    <div className="space-y-6" data-testid="results-screen">
      {/* Winner Banner */}
      <div
        className={`salem-panel rounded-3xl p-6 sm:p-7 text-center space-y-3 border-2 ${bannerAccent}`}
        data-testid="results-banner"
      >
        <Trophy
          className={`w-10 h-10 mx-auto ${
            isWerewolfWin ? 'text-rose-400' : isVillageWin ? 'text-amber-300' : 'text-sky-300'
          }`}
        />
        <div className="text-xs font-bold text-amber-300">{t('victoryTitle')}</div>
        <h2 className="font-chronicle text-2xl sm:text-4xl font-black text-slate-50">
          {formatWinner(result.winningTeam, lang)}
        </h2>
        <p className="text-sm text-slate-300 max-w-xl mx-auto">
          {formatAnnouncementText(result.winReasonKey, { winner: result.winningTeam }, lang)}
        </p>

        <div className="flex flex-wrap justify-center gap-3 pt-3">
          {isHost && (
            <button
              type="button"
              onClick={() => wsClient.send({ type: 'REMATCH' })}
              data-testid="rematch-btn"
              className="wolf-btn-violet inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm"
            >
              <RotateCcw className="w-4 h-4" /> {t('rematchBtn')}
            </button>
          )}
          <button
            type="button"
            onClick={() => wsClient.send({ type: 'LEAVE_ROOM' })}
            data-testid="results-leave-btn"
            className="salem-btn-oak inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm"
          >
            <LogOut className="w-4 h-4" /> {t('leaveToHomeBtn')}
          </button>
        </div>
      </div>

      {/* All Revealed Player Roles */}
      <div className="salem-panel rounded-2xl p-5 space-y-4">
        <h3 className="font-bold text-slate-100 flex items-center gap-2">
          <Crown className="w-4 h-4 text-amber-300" /> {t('allRolesTitle')}
        </h3>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {result.players.map((p, idx) => {
            const roleDef = ROLE_REGISTRY[p.role];
            const seatNum = seatByPlayerId.get(p.playerId) ?? idx + 1;
            const factionBorder =
              p.team === 'werewolf'
                ? 'border-l-rose-400'
                : p.team === 'solo'
                ? 'border-l-sky-400'
                : p.team === 'lovers'
                ? 'border-l-pink-400'
                : 'border-l-emerald-400';
            return (
              <div
                key={p.playerId}
                className={`p-3.5 rounded-xl border border-l-4 ${factionBorder} flex items-center justify-between gap-3 ${
                  p.won
                    ? 'bg-emerald-950/35 border-emerald-500/45'
                    : 'salem-well'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <PlayerAvatar
                    avatarId={p.avatarId}
                    alive={p.alive}
                    size="md"
                    seed={seatNum}
                    username={p.username}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-100 truncate flex items-center gap-1.5">
                      <span className="truncate">{p.displayName}</span>
                      {p.isLover && (
                        <Heart className="w-3.5 h-3.5 text-pink-400 fill-pink-400 shrink-0" />
                      )}
                    </div>
                    <div className="text-xs text-slate-300">
                      {roleDef.name[lang]} • {formatTeam(p.team, lang)}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {p.alive
                        ? t('aliveLabel')
                        : `${t('eliminatedLabel')} (R${p.diedRound}): ${formatDeathCause(p.deathCause, lang)}`}
                    </div>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <RoleEmblem roleId={p.role} size="sm" />
                  <span
                    className={`text-[11px] font-retro font-bold ${
                      p.won ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {p.won ? t('wonLabel') : t('lostLabel')} (+{p.xpEarned} XP)
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Night-by-Night History */}
      <div className="salem-panel rounded-2xl p-5 space-y-4">
        <h3 className="font-bold text-slate-100 flex items-center gap-2">
          <ScrollText className="w-4 h-4 text-sky-400" /> {t('nightByNightTitle')}
        </h3>
        <div className="space-y-3">
          {result.roundHistory.map((rh) => (
            <div key={rh.round} className="salem-well p-4 rounded-xl space-y-2 text-xs">
              <div className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-violet-500/15 border border-violet-400/35 font-chronicle font-bold text-amber-300 text-sm">
                {t('roundLabel')} {rh.round}
              </div>

              {rh.nightActions.length > 0 && (
                <div className="space-y-1">
                  <div className="text-slate-400 font-semibold">
                    {lang === 'vi' ? 'Hành động ban đêm:' : 'Night Actions:'}
                  </div>
                  {rh.nightActions.map((na, idx) => (
                    <div key={idx} className="text-slate-200">
                      • {na.actorName} ({ROLE_REGISTRY[na.role].name[lang]}): {formatNightAction(na.actionType, lang)}
                      {na.targetName ? ` → ${na.targetName}` : ''}
                      {na.secondTargetName ? ` & ${na.secondTargetName}` : ''}
                    </div>
                  ))}
                </div>
              )}

              {rh.nightDeaths.length > 0 && (
                <div className="text-rose-300 font-semibold">
                  {lang === 'vi' ? 'Tử vong ban đêm:' : 'Night Deaths:'}{' '}
                  {rh.nightDeaths
                    .map(
                      (nd) =>
                        `${nd.username} (${ROLE_REGISTRY[nd.role].name[lang]} — ${formatDeathCause(nd.cause, lang)})`
                    )
                    .join(', ')}
                </div>
              )}

              {rh.votes.length > 0 && (
                <div className="text-slate-400">
                  {lang === 'vi' ? 'Phiếu bầu:' : 'Votes:'}{' '}
                  {rh.votes
                    .map(
                      (v) =>
                        `${v.voterName} → ${v.targetName || (lang === 'vi' ? 'Bỏ phiếu trắng' : 'Abstain')}${
                          v.weight > 1 ? ` (x${v.weight})` : ''
                        }`
                    )
                    .join(' | ')}
                </div>
              )}

              {rh.dayElimination && (
                <div className="text-amber-300 font-semibold">
                  {lang === 'vi' ? 'Xử tử ban ngày:' : 'Day Execution:'} {rh.dayElimination.username} (
                  {ROLE_REGISTRY[rh.dayElimination.role].name[lang]})
                </div>
              )}

              {rh.dayExtraDeaths && rh.dayExtraDeaths.length > 0 && (
                <div className="text-rose-300 font-semibold">
                  {lang === 'vi' ? 'Hệ quả ban ngày:' : 'Day Retaliation / Cascade:'}{' '}
                  {rh.dayExtraDeaths
                    .map(
                      (dd) =>
                        `${dd.username} (${ROLE_REGISTRY[dd.role].name[lang]} — ${formatDeathCause(dd.cause, lang)})`
                    )
                    .join(', ')}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
