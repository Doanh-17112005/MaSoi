import React, { useEffect, useMemo, useState } from 'react';
import { ALL_ROLE_IDS, ROLE_REGISTRY } from '@shared/roles';
import type { RoleId, TeamId } from '@shared/types';
import { useI18n } from '../i18n/I18nContext';
import { formatTeam } from '../i18n/translations';
import { soundEngine } from '../lib/audio';
import { getFactionTextClass, getRoleGoalText } from '../lib/roleHelpers';
import { RoleEmblem } from './WerewolfArtwork';
import { Sparkles, X } from 'lucide-react';

interface RoleRouletteOverlayProps {
  open: boolean;
  myRole: RoleId;
  poolRoles: RoleId[];
  teamOverride?: TeamId;
  onDismiss: () => void;
}

const STRIP_LENGTH = 20;
const TARGET_INDEX = 15;
const CARD_W = 92;
const CARD_GAP = 10;
const STEP = CARD_W + CARD_GAP;

export const RoleRouletteOverlay: React.FC<RoleRouletteOverlayProps> = ({
  open,
  myRole,
  poolRoles,
  teamOverride,
  onDismiss,
}) => {
  const { lang } = useI18n();
  const [stage, setStage] = useState<'spinning' | 'revealed'>('spinning');
  const [spinning, setSpinning] = useState(false);

  const stripRoles = useMemo<RoleId[]>(() => {
    const unique: RoleId[] = [];
    for (const rid of poolRoles) {
      if (ROLE_REGISTRY[rid] && !unique.includes(rid)) unique.push(rid);
    }
    for (const rid of ALL_ROLE_IDS) {
      if (unique.length >= 6) break;
      if (!unique.includes(rid)) unique.push(rid);
    }
    if (!unique.includes(myRole)) unique.unshift(myRole);

    const cards: RoleId[] = [];
    for (let i = 0; i < STRIP_LENGTH; i++) {
      if (i === TARGET_INDEX) {
        cards.push(myRole);
        continue;
      }
      let pick = unique[(i * 3 + 1) % unique.length];
      if (cards.length > 0 && pick === cards[cards.length - 1] && unique.length > 1) {
        pick = unique[(unique.indexOf(pick) + 1) % unique.length];
      }
      cards.push(pick);
    }
    return cards;
  }, [poolRoles, myRole]);

  useEffect(() => {
    if (!open) return;

    setStage('spinning');
    setSpinning(false);

    let raf1 = 0;
    let raf2 = 0;
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setSpinning(true);
      });
    });

    const timers: ReturnType<typeof setTimeout>[] = [];
    for (const ms of [110, 260, 440, 670, 960, 1340]) {
      timers.push(setTimeout(() => soundEngine.playCardTick(), ms));
    }

    timers.push(
      setTimeout(() => {
        setStage('revealed');
        soundEngine.playDawnBell();
      }, 1760)
    );

    timers.push(
      setTimeout(() => {
        onDismiss();
      }, 4500)
    );

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismiss();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      timers.forEach((t) => clearTimeout(t));
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, myRole, onDismiss]);

  if (!open) return null;

  const roleDef = ROLE_REGISTRY[myRole];
  const effectiveTeam = teamOverride || roleDef.team;
  const translateX = spinning
    ? -(TARGET_INDEX * STEP + CARD_W / 2)
    : -(2 * STEP + CARD_W / 2);

  return (
    <div
      className="absolute inset-x-0 top-12 bottom-24 z-30 flex items-center justify-center pointer-events-none px-3"
      data-testid="role-roulette-overlay"
      role="region"
      aria-label={lang === 'vi' ? 'Chia bài vai trò' : 'Role Deal Roulette'}
    >
      <div className="pointer-events-auto hud-surface-gold p-4 w-full max-w-[460px]">
        {/* Header Bar */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-amber-400/15 border border-amber-400/35 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-amber-300" />
            </span>
            <span className="font-chronicle text-sm sm:text-base font-bold text-slate-50">
              {stage === 'spinning'
                ? lang === 'vi'
                  ? 'Đang chia thẻ vai trò...'
                  : 'Dealing your role card...'
                : lang === 'vi'
                ? 'Vai trò của bạn đêm nay'
                : 'Your secret role'}
            </span>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            data-testid="role-roulette-dismiss"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg salem-btn-oak text-[11px] font-semibold"
          >
            {stage === 'spinning'
              ? lang === 'vi'
                ? 'Bỏ qua'
                : 'Skip'
              : lang === 'vi'
              ? 'Vào trận'
              : 'Enter match'}
            <X className="w-3 h-3" />
          </button>
        </div>

        {/* Stage 1: Spinning Card Deck */}
        {stage === 'spinning' ? (
          <div className="space-y-2.5">
            <div className="relative h-[138px] overflow-hidden rounded-xl bg-slate-950/90 border border-slate-700/60">
              {/* Golden Center Frame & Top Pointer */}
              <div
                className="absolute top-0.5 left-1/2 -translate-x-1/2 z-20 text-amber-300 text-xs leading-none"
                aria-hidden="true"
              >
                ▼
              </div>
              <div
                className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10 rounded-xl border-2 border-amber-300/90 shadow-[0_0_20px_rgba(245,158,11,0.4)] pointer-events-none"
                style={{ width: `${CARD_W + 6}px`, height: '116px' }}
                aria-hidden="true"
              />

              {/* Horizontal Translating Card Strip */}
              <div
                className="absolute top-1/2 left-1/2 flex items-center"
                style={{
                  gap: `${CARD_GAP}px`,
                  transform: `translateY(-50%) translateX(${translateX}px)`,
                  transition: spinning
                    ? 'transform 1700ms cubic-bezier(0.10, 0.88, 0.16, 1)'
                    : 'none',
                }}
              >
                {stripRoles.map((rid, idx) => {
                  const def = ROLE_REGISTRY[rid];
                  const isTarget = idx === TARGET_INDEX;
                  return (
                    <div
                      key={`${rid}-${idx}`}
                      style={{ width: `${CARD_W}px` }}
                      className={`h-[108px] shrink-0 rounded-xl border p-2 flex flex-col items-center justify-center gap-1.5 text-center ${
                        isTarget
                          ? 'bg-[#171c36] border-amber-400/80 shadow-[0_0_16px_rgba(245,158,11,0.3)]'
                          : 'bg-[#0b1020] border-slate-700/50'
                      }`}
                    >
                      <RoleEmblem roleId={rid} size="md" />
                      <span className="text-[10px] font-bold text-slate-100 leading-tight line-clamp-2">
                        {def.name[lang]}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Soft Edge Vignette Masks */}
              <div
                className="absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-[#070b14] to-transparent pointer-events-none z-20"
                aria-hidden="true"
              />
              <div
                className="absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-[#070b14] to-transparent pointer-events-none z-20"
                aria-hidden="true"
              />
            </div>

            <div className="text-center text-[11px] text-slate-400">
              {lang === 'vi'
                ? 'Bộ bài đang dừng lại ở lá bài bí mật của bạn...'
                : 'Locking onto your secret card...'}
            </div>
          </div>
        ) : (
          /* Stage 2: 3D Flipped Revealed Tarot Role Card */
          <div className="animate-role-flip tarot-card-frame rounded-xl p-4 text-center space-y-3">
            <div className="flex flex-col items-center gap-2">
              <div className="p-1.5 rounded-2xl bg-[#0d1326] border border-amber-400/50 shadow-inner">
                <RoleEmblem roleId={myRole} size="lg" />
              </div>
              <div>
                <h3
                  className="font-chronicle text-xl sm:text-2xl font-black text-amber-300"
                  data-testid="roulette-revealed-role-name"
                >
                  {roleDef.name[lang]}
                </h3>
                <div className={`text-xs mt-0.5 ${getFactionTextClass(myRole, effectiveTeam)}`}>
                  {formatTeam(effectiveTeam, lang)}
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-200 leading-relaxed bg-slate-950/75 rounded-xl p-2.5 border border-slate-700/50">
              {roleDef.abilitySummary[lang]}
            </p>

            <div className="text-[11px] leading-snug text-slate-200">
              <span className="font-bold text-amber-300">
                {lang === 'vi' ? 'Mục tiêu: ' : 'Goal: '}
              </span>
              <span>{getRoleGoalText(myRole, effectiveTeam, lang)}</span>
            </div>

            <button
              type="button"
              onClick={onDismiss}
              className="w-full py-2.5 rounded-xl wolf-btn-violet text-xs font-bold tracking-wide"
            >
              {lang === 'vi' ? 'Đã hiểu — Bắt đầu' : 'Got it — Enter match'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
