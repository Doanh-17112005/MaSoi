import React, { useEffect, useState } from 'react';
import { ROLE_REGISTRY } from '@shared/roles';
import type { RoleId } from '@shared/types';
import { useI18n } from '../i18n/I18nContext';
import { formatTeam } from '../i18n/translations';
import { soundEngine } from '../lib/audio';
import { RoleIconSvg } from './WerewolfArtwork';
import { TownCharacter2D } from './TownCharacter2D';
import {
  RoleEffectPixelGlyph,
  getEffectLabel,
  getRoleEffectKinds,
  type AbilityEffectKind,
} from './RoleAbilityEffectLayer';
import { Play, X } from 'lucide-react';

export const ROLE_PREVIEW_AVATAR: Record<RoleId, string> = {
  villager: 'lantern-villager',
  werewolf: 'crimson-fang',
  white_werewolf: 'crimson-fang',
  seer: 'astral-seer',
  witch: 'violet-alchemist',
  hunter: 'silver-bow',
  guard: 'iron-warden',
  bodyguard: 'iron-warden',
  cupid: 'rose-oracle',
  elder: 'raven-mayor',
  mayor: 'raven-mayor',
  jester: 'rose-oracle',
  serial_killer: 'crimson-fang',
};

interface RoleDetailModalProps {
  roleId: RoleId | null;
  onClose: () => void;
}

export const RoleDetailModal: React.FC<RoleDetailModalProps> = ({ roleId, onClose }) => {
  const { lang } = useI18n();
  const [activeEffectKind, setActiveEffectKind] = useState<AbilityEffectKind | null>(null);
  const [effectNonce, setEffectNonce] = useState(0);

  useEffect(() => {
    if (!roleId) {
      setActiveEffectKind(null);
      return;
    }
    const kinds = getRoleEffectKinds(roleId);
    const first = kinds[0];
    setActiveEffectKind(first);
    setEffectNonce((n) => n + 1);
    soundEngine.playAbilitySound(first);
  }, [roleId]);

  useEffect(() => {
    if (!roleId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [roleId, onClose]);

  if (!roleId) return null;

  const modalRole = ROLE_REGISTRY[roleId];
  const modalEffects = getRoleEffectKinds(roleId);

  const formatCat = (cat: 'core' | 'expansion') => {
    if (lang === 'vi') return cat === 'core' ? 'Cơ Bản' : 'Mở Rộng';
    return cat === 'core' ? 'Core' : 'Expansion';
  };

  const replayEffect = (kind: AbilityEffectKind) => {
    setActiveEffectKind(kind);
    setEffectNonce((n) => n + 1);
    soundEngine.playAbilitySound(kind);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#03050c]/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={modalRole.name[lang]}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="tarot-card-frame rounded-2xl max-w-md w-full p-5 space-y-4 text-slate-100 relative max-h-[92vh] overflow-y-auto hud-scroll">
        <div className="flex items-center justify-between border-b border-amber-400/25 pb-2.5">
          <span className="text-xs font-bold text-violet-300">
            {lang === 'vi' ? 'Chi tiết thẻ vai trò' : 'Role card details'}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="hud-icon-btn w-8 h-8"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Pixel VFX Showcase Stage */}
        <div className="space-y-2.5">
          <div
            className="relative h-40 rounded-xl border border-violet-400/35 overflow-hidden flex items-center justify-center gap-5 px-5 pt-4"
            style={{
              background:
                'radial-gradient(circle at 50% 45%, rgba(67, 56, 202, 0.35), rgba(7, 11, 20, 0.96) 75%)',
            }}
          >
            <div className="flex flex-col items-center gap-1 shrink-0">
              <div className="w-20 h-24 rounded-xl bg-[#070b14]/70 border border-slate-600/35 flex items-center justify-center p-1">
                <TownCharacter2D
                  avatarId={ROLE_PREVIEW_AVATAR[modalRole.id]}
                  username={modalRole.id}
                  seatNumber={1}
                  facingCenterAngleDeg={0}
                  isBackView={false}
                  isNight={true}
                  idleBreath={true}
                />
              </div>
            </div>

            <div
              className="flex items-center gap-1 shrink-0 text-amber-300/80 animate-pixel-bob"
              aria-hidden="true"
            >
              <span className="w-1.5 h-1.5 bg-violet-400" />
              <span className="w-1.5 h-1.5 bg-amber-300" />
              <span className="text-xs font-black leading-none">→</span>
            </div>

            <div
              className="relative w-28 h-28 rounded-full border border-violet-400/30 flex items-center justify-center shrink-0"
              style={{
                background:
                  'radial-gradient(circle, rgba(124, 58, 237, 0.22) 0%, rgba(11, 16, 32, 0.85) 70%)',
              }}
            >
              {activeEffectKind && (
                <div
                  key={`${activeEffectKind}-${effectNonce}`}
                  className="pointer-events-none animate-pixel-bob flex items-center justify-center"
                  data-testid="role-preview-vfx"
                >
                  <RoleEffectPixelGlyph
                    kind={activeEffectKind}
                    auraHint={modalRole.id === 'seer' ? 'evil' : undefined}
                    className="w-24 h-24"
                  />
                </div>
              )}
            </div>

            <div className="absolute top-2 left-2 px-2 py-1 rounded-lg bg-[#0b1020]/90 border border-amber-400/40 flex items-center gap-1.5">
              <RoleIconSvg roleId={modalRole.id} className="w-4 h-4" />
              <span className="text-[10px] font-bold text-amber-300">
                {activeEffectKind ? getEffectLabel(activeEffectKind, lang) : modalRole.name[lang]}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-2">
            {modalEffects.map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => replayEffect(kind)}
                data-testid={`replay-vfx-${kind}`}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  activeEffectKind === kind ? 'wolf-btn-violet' : 'salem-btn-oak text-slate-200'
                }`}
              >
                <Play className="w-3 h-3" />
                {modalEffects.length > 1
                  ? getEffectLabel(kind, lang)
                  : lang === 'vi'
                  ? 'Chạy lại hiệu ứng'
                  : 'Replay effect'}
              </button>
            ))}
          </div>
        </div>

        <div className="text-center space-y-1">
          <h3 className="font-chronicle text-2xl font-black text-slate-50">
            {modalRole.name[lang]}
          </h3>
          <span
            className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-900/90 border border-slate-600/40"
            style={{ color: modalRole.accentColor }}
          >
            {formatTeam(modalRole.team, lang)} • {formatCat(modalRole.category)}
          </span>
          <p className="text-xs italic text-slate-300/90 pt-1">
            "{modalRole.shortDescription[lang]}"
          </p>
        </div>

        <div className="space-y-2.5 text-xs">
          <div className="salem-well p-3 rounded-xl space-y-1">
            <div className="font-bold text-amber-300">
              {lang === 'vi' ? 'Năng lực & cơ chế' : 'Ability & mechanics'}
            </div>
            <div className="text-slate-100 leading-relaxed">{modalRole.description[lang]}</div>
          </div>

          <div className="salem-well p-3 rounded-xl space-y-1">
            <div className="font-bold text-violet-300">
              {lang === 'vi' ? 'Mẹo chiến thuật' : 'Tactical tip'}
            </div>
            <div className="text-slate-300 italic leading-relaxed">{modalRole.tips[lang]}</div>
          </div>
        </div>
      </div>
    </div>
  );
};
