import React, { useId } from 'react';
import { useI18n } from '../i18n/I18nContext';
import type { Language, RoleId } from '@shared/types';

export type AbilityEffectKind =
  | 'villager_vote'
  | 'seer_investigate'
  | 'werewolf_kill'
  | 'white_werewolf_kill'
  | 'guard_protect'
  | 'bodyguard_protect'
  | 'witch_heal'
  | 'witch_poison'
  | 'cupid_link'
  | 'sk_kill'
  | 'hunter_shot'
  | 'mayor_reveal'
  | 'elder_survive'
  | 'jester_triumph';

export interface ActiveAbilityEffect {
  id: number;
  kind: AbilityEffectKind;
  targetId: string;
  secondTargetId?: string | null;
  targetName?: string;
  secondTargetName?: string;
  auraHint?: 'good' | 'evil';
}

export interface StagePlayerCoord {
  hx: number;
  hy: number;
  sx: number;
  sy: number;
}

interface RoleAbilityEffectLayerProps {
  effect: ActiveAbilityEffect | null;
  positions: Record<string, StagePlayerCoord>;
  isNight: boolean;
  suppressBanner?: boolean;
}

export function getRoleEffectKinds(roleId: RoleId): AbilityEffectKind[] {
  switch (roleId) {
    case 'villager':
      return ['villager_vote'];
    case 'werewolf':
      return ['werewolf_kill'];
    case 'white_werewolf':
      return ['white_werewolf_kill'];
    case 'seer':
      return ['seer_investigate'];
    case 'witch':
      return ['witch_heal', 'witch_poison'];
    case 'hunter':
      return ['hunter_shot'];
    case 'guard':
      return ['guard_protect'];
    case 'bodyguard':
      return ['bodyguard_protect'];
    case 'cupid':
      return ['cupid_link'];
    case 'elder':
      return ['elder_survive'];
    case 'mayor':
      return ['mayor_reveal'];
    case 'jester':
      return ['jester_triumph'];
    case 'serial_killer':
      return ['sk_kill'];
  }
}

export function getEffectLabel(kind: AbilityEffectKind, lang: Language): string {
  const labels: Record<AbilityEffectKind, Record<Language, string>> = {
    villager_vote: { en: 'Torch & Vote', vi: 'Đuốc & Bỏ Phiếu' },
    seer_investigate: { en: 'Mystic Aura Scan', vi: 'Thiên Nhãn Soi Vai' },
    werewolf_kill: { en: 'Crimson Claw Slash', vi: 'Vuốt Đỏ Cắn Xé' },
    white_werewolf_kill: { en: 'Frost Wolf Strike', vi: 'Nanh Sói Trắng' },
    guard_protect: { en: 'Sacred Shield Dome', vi: 'Khiên Thánh Che Chở' },
    bodyguard_protect: { en: 'Twin-Blade Block', vi: 'Song Kiếm Đỡ Đòn' },
    witch_heal: { en: 'Heal Elixir', vi: 'Bình Cứu Sinh' },
    witch_poison: { en: 'Venom Curse', vi: 'Bình Độc Dược' },
    cupid_link: { en: 'Soul Bond Arrow', vi: 'Mũi Tên Se Duyên' },
    sk_kill: { en: 'Assassin X-Blade', vi: 'Lưỡi Dao Chí Mạng' },
    hunter_shot: { en: 'Silver Rifle Shot', vi: 'Phát Súng Bạc' },
    mayor_reveal: { en: 'Royal Crown Seal', vi: 'Ấn Vương Miện x2' },
    elder_survive: { en: 'Elder Rune Armor', vi: 'Cổ Ấn Hai Mạng' },
    jester_triumph: { en: 'Chaos Confetti', vi: 'Pháo Hoa Hỗn Loạn' },
  };
  return labels[kind][lang];
}

function getBannerText(effect: ActiveAbilityEffect, lang: Language): string {
  const name = effect.targetName || (lang === 'vi' ? 'mục tiêu' : 'target');
  const second = effect.secondTargetName || (lang === 'vi' ? 'người thứ hai' : 'second target');

  switch (effect.kind) {
    case 'villager_vote':
      return lang === 'vi'
        ? `Dân làng bỏ phiếu chỉ điểm ${name}`
        : `Village casts a vote on ${name}`;
    case 'seer_investigate': {
      const auraTag =
        effect.auraHint === 'evil'
          ? lang === 'vi'
            ? ' — PHE ÁC!'
            : ' — EVIL!'
          : effect.auraHint === 'good'
          ? lang === 'vi'
            ? ' — PHE THIỆN!'
            : ' — GOOD!'
          : '';
      return lang === 'vi'
        ? `Tiên Tri đang soi ${name}${auraTag}`
        : `Seer inspects ${name}${auraTag}`;
    }
    case 'werewolf_kill':
      return lang === 'vi'
        ? `Ma Sói vồ trảo vào nhà ${name}!`
        : `Werewolves slash ${name}'s cottage!`;
    case 'white_werewolf_kill':
      return lang === 'vi'
        ? `Sói Trắng tung nanh vuốt vào ${name}!`
        : `White Werewolf strikes ${name}!`;
    case 'guard_protect':
      return lang === 'vi'
        ? `Bảo Vệ dựng khiên che chở ${name}!`
        : `Guard raises a barrier around ${name}!`;
    case 'bodyguard_protect':
      return lang === 'vi'
        ? `Vệ Sĩ hy sinh đỡ đòn thay ${name}!`
        : `Bodyguard intercepts the blow for ${name}!`;
    case 'witch_heal':
      return lang === 'vi'
        ? `Phù Thủy rảy thuốc hồi sinh cứu ${name}!`
        : `Witch pours an elixir of life for ${name}!`;
    case 'witch_poison':
      return lang === 'vi'
        ? `Phù Thủy ném bình độc vào nhà ${name}!`
        : `Witch hurls lethal venom at ${name}!`;
    case 'cupid_link':
      return lang === 'vi'
        ? `Thần Tình Yêu bắn mũi tên se duyên ${name} & ${second}!`
        : `Cupid binds ${name} & ${second} as Lovers!`;
    case 'sk_kill':
      return lang === 'vi'
        ? `Sát Nhân Hàng Loạt tung nhát chém vào ${name}!`
        : `Serial Killer strikes ${name} in the dark!`;
    case 'hunter_shot':
      return lang === 'vi'
        ? `Thợ Săn siết cò bắn hạ ${name}!`
        : `Hunter locks aim and fires at ${name}!`;
    case 'mayor_reveal':
      return lang === 'vi'
        ? `Thị Trưởng ${name} lộ diện uy quyền (phiếu x2)!`
        : `Mayor ${name} reveals the royal seal (2x vote)!`;
    case 'elder_survive':
      return lang === 'vi'
        ? `Già Làng ${name} kích hoạt cổ ấn sống sót!`
        : `Elder ${name}'s rune armor blocks the lethal blow!`;
    case 'jester_triumph':
      return lang === 'vi'
        ? `Thằng Ngố ${name} lừa cả làng thành công!`
        : `Jester ${name} fooled the entire town!`;
  }
}

/** Stepped pixel diamond aura backdrop replacing boxy square tints */
const PixelAuraDisc: React.FC<{ color: string; opacity?: number }> = ({
  color,
  opacity = 0.2,
}) => (
  <g fill={color} opacity={opacity}>
    <rect x="8" y="2" width="8" height="2" />
    <rect x="5" y="4" width="14" height="3" />
    <rect x="3" y="7" width="18" height="10" />
    <rect x="5" y="17" width="14" height="3" />
    <rect x="8" y="20" width="8" height="2" />
  </g>
);

export const RoleEffectPixelGlyph: React.FC<{
  kind: AbilityEffectKind;
  auraHint?: 'good' | 'evil';
  className?: string;
}> = ({ kind, auraHint, className = 'w-28 h-28 md:w-32 md:h-32' }) => {
  switch (kind) {
    case 'villager_vote':
      return (
        <svg viewBox="0 0 24 24" shapeRendering="crispEdges" className={`${className} pixel-art overflow-visible`}>
          <PixelAuraDisc color="#f59e0b" opacity={0.18} />
          {/* Rising Ember Pixels */}
          <rect x="7" y="2" width="2" height="2" fill="#fde047" className="animate-pixel-spark" />
          <rect x="16" y="3" width="2" height="2" fill="#fb923c" className="animate-pixel-spark" style={{ animationDelay: '200ms' }} />
          {/* Pixel Torch Flame */}
          <g className="animate-pixel-flame">
            <rect x="10" y="3" width="4" height="2" fill="#fde047" />
            <rect x="8" y="5" width="8" height="4" fill="#f97316" />
            <rect x="9" y="6" width="6" height="3" fill="#fef08a" />
            <rect x="11" y="7" width="2" height="2" fill="#ffffff" />
          </g>
          {/* Wooden Torch Handle */}
          <rect x="10" y="9" width="4" height="2" fill="#451a03" />
          <rect x="10" y="11" width="4" height="9" fill="#92400e" />
          <rect x="11" y="11" width="1" height="8" fill="#d97706" />
          <rect x="9" y="10" width="6" height="1" fill="#78350f" />
          {/* Voting Gavel Accent */}
          <rect x="15" y="13" width="6" height="3" fill="#a16207" />
          <rect x="15" y="14" width="6" height="1" fill="#facc15" />
          <rect x="17" y="16" width="2" height="5" fill="#713f12" />
        </svg>
      );

    case 'seer_investigate': {
      const auraColor =
        auraHint === 'evil' ? '#ef4444' : auraHint === 'good' ? '#4ade80' : '#38bdf8';
      const auraGlow =
        auraHint === 'evil' ? '#fca5a5' : auraHint === 'good' ? '#bbf7d0' : '#bae6fd';
      return (
        <svg viewBox="0 0 24 24" shapeRendering="crispEdges" className={`${className} pixel-art overflow-visible`}>
          <PixelAuraDisc color={auraColor} opacity={0.18} />
          {/* Spinning Pixel Rune Corners */}
          <g className="animate-ability-spin">
            <rect x="11" y="1" width="2" height="2" fill="#fde047" />
            <rect x="21" y="11" width="2" height="2" fill="#fde047" />
            <rect x="11" y="21" width="2" height="2" fill="#fde047" />
            <rect x="1" y="11" width="2" height="2" fill="#fde047" />
            <rect x="4" y="4" width="2" height="2" fill="#7dd3fc" />
            <rect x="18" y="4" width="2" height="2" fill="#7dd3fc" />
            <rect x="4" y="18" width="2" height="2" fill="#7dd3fc" />
            <rect x="18" y="18" width="2" height="2" fill="#7dd3fc" />
          </g>
          {/* Pixel Mystic Eye */}
          <rect x="5" y="8" width="14" height="8" fill="#fbbf24" />
          <rect x="3" y="10" width="18" height="4" fill="#fbbf24" />
          <rect x="6" y="9" width="12" height="6" fill="#e0f2fe" />
          <rect x="4" y="11" width="16" height="2" fill="#e0f2fe" />
          <rect x="9" y="9" width="6" height="6" fill={auraColor} />
          <rect x="11" y="10" width="2" height="4" fill="#0f172a" />
          <rect x="9" y="9" width="2" height="2" fill={auraGlow} />
          <rect x="11" y="3" width="2" height="3" fill="#fef08a" className="animate-pixel-spark" />
          <rect x="11" y="18" width="2" height="3" fill="#fef08a" className="animate-pixel-spark" style={{ animationDelay: '180ms' }} />
        </svg>
      );
    }

    case 'werewolf_kill':
      return (
        <svg viewBox="0 0 24 24" shapeRendering="crispEdges" className={`${className} pixel-art overflow-visible`}>
          <PixelAuraDisc color="#dc2626" opacity={0.22} />
          {/* 3 Tapered Crimson Pixel Claw Slashes */}
          <g className="animate-claw-slash">
            <rect x="3" y="6" width="2" height="2" fill="#fecaca" />
            <rect x="4" y="8" width="3" height="2" fill="#dc2626" />
            <rect x="6" y="10" width="3" height="2" fill="#ef4444" />
            <rect x="8" y="12" width="3" height="2" fill="#dc2626" />
            <rect x="11" y="14" width="2" height="2" fill="#b91c1c" />
            <rect x="13" y="16" width="1" height="2" fill="#7f1d1d" />
          </g>
          <g className="animate-claw-slash" style={{ animationDelay: '80ms' }}>
            <rect x="8" y="3" width="2" height="2" fill="#fef2f2" />
            <rect x="9" y="5" width="3" height="2" fill="#ef4444" />
            <rect x="11" y="7" width="3" height="3" fill="#dc2626" />
            <rect x="13" y="10" width="3" height="2" fill="#ef4444" />
            <rect x="16" y="12" width="2" height="2" fill="#b91c1c" />
            <rect x="18" y="14" width="1" height="2" fill="#7f1d1d" />
          </g>
          <g className="animate-claw-slash" style={{ animationDelay: '160ms' }}>
            <rect x="14" y="4" width="2" height="2" fill="#fecaca" />
            <rect x="15" y="6" width="2" height="2" fill="#dc2626" />
            <rect x="16" y="8" width="2" height="2" fill="#ef4444" />
            <rect x="18" y="10" width="2" height="2" fill="#b91c1c" />
            <rect x="19" y="12" width="1" height="2" fill="#7f1d1d" />
          </g>
          {/* Flying Pixel Blood Sparks */}
          <rect x="5" y="17" width="2" height="2" fill="#ef4444" className="animate-pixel-confetti" />
          <rect x="18" y="17" width="2" height="2" fill="#dc2626" className="animate-pixel-confetti" style={{ animationDelay: '140ms' }} />
          <rect x="10" y="19" width="1" height="2" fill="#f87171" className="animate-pixel-spark" style={{ animationDelay: '220ms' }} />
        </svg>
      );

    case 'white_werewolf_kill':
      return (
        <svg viewBox="0 0 24 24" shapeRendering="crispEdges" className={`${className} pixel-art overflow-visible`}>
          <PixelAuraDisc color="#93c5fd" opacity={0.2} />
          {/* Frost-White & Crimson Crossed Claws */}
          <path d="M4 4 L20 20" fill="none" stroke="#f8fafc" strokeWidth="2.4" className="animate-claw-slash" />
          <path d="M4 4 L20 20" fill="none" stroke="#ef4444" strokeWidth="1" className="animate-claw-slash" />
          <path d="M20 4 L4 20" fill="none" stroke="#f8fafc" strokeWidth="2.2" className="animate-claw-slash" style={{ animationDelay: '110ms' }} />
          <path d="M20 4 L4 20" fill="none" stroke="#38bdf8" strokeWidth="0.9" className="animate-claw-slash" style={{ animationDelay: '110ms' }} />
          {/* Ice Crystal Pixels */}
          <rect x="11" y="2" width="2" height="2" fill="#bae6fd" className="animate-pixel-spark" />
          <rect x="11" y="20" width="2" height="2" fill="#e0f2fe" className="animate-pixel-spark" style={{ animationDelay: '160ms' }} />
          <rect x="2" y="11" width="2" height="2" fill="#7dd3fc" className="animate-pixel-spark" style={{ animationDelay: '240ms' }} />
          <rect x="20" y="11" width="2" height="2" fill="#f8fafc" className="animate-pixel-spark" style={{ animationDelay: '300ms' }} />
        </svg>
      );

    case 'guard_protect':
      return (
        <svg viewBox="0 0 24 24" shapeRendering="crispEdges" className={`${className} pixel-art overflow-visible`}>
          <g className="animate-shield-dome">
            <PixelAuraDisc color="#0284c7" opacity={0.2} />
            {/* Pixel Barrier Outer Ring */}
            <rect x="6" y="1" width="12" height="2" fill="#fde047" />
            <rect x="6" y="21" width="12" height="2" fill="#fde047" />
            <rect x="1" y="6" width="2" height="12" fill="#38bdf8" />
            <rect x="21" y="6" width="2" height="12" fill="#38bdf8" />
            {/* Pixel Kite Shield */}
            <rect x="6" y="5" width="12" height="2" fill="#e2e8f0" />
            <rect x="5" y="7" width="14" height="6" fill="#e2e8f0" />
            <rect x="6" y="7" width="12" height="6" fill="#0284c7" />
            <rect x="6" y="13" width="12" height="3" fill="#0369a1" />
            <rect x="8" y="16" width="8" height="2" fill="#0369a1" />
            <rect x="10" y="18" width="4" height="2" fill="#e2e8f0" />
            {/* Golden Cross */}
            <rect x="11" y="7" width="2" height="10" fill="#fef08a" />
            <rect x="7" y="10" width="10" height="2" fill="#fef08a" />
          </g>
        </svg>
      );

    case 'bodyguard_protect':
      return (
        <svg viewBox="0 0 24 24" shapeRendering="crispEdges" className={`${className} pixel-art overflow-visible`}>
          <g className="animate-shield-dome">
            <PixelAuraDisc color="#10b981" opacity={0.2} />
            {/* Crossed Silver Pixel Swords */}
            <path d="M4 4 L20 20" fill="none" stroke="#e2e8f0" strokeWidth="1.8" />
            <path d="M20 4 L4 20" fill="none" stroke="#cbd5e1" strokeWidth="1.8" />
            {/* Heavy Iron-Gold Shield */}
            <rect x="6" y="5" width="12" height="9" fill="#fde047" />
            <rect x="7" y="6" width="10" height="7" fill="#0f766e" />
            <rect x="8" y="13" width="8" height="4" fill="#065f46" />
            <rect x="10" y="17" width="4" height="2" fill="#fde047" />
            <rect x="10" y="8" width="4" height="4" fill="#f59e0b" />
            <rect x="11" y="9" width="2" height="2" fill="#fef08a" />
          </g>
          <rect x="4" y="1" width="2" height="2" fill="#fde047" className="animate-pixel-spark" />
          <rect x="18" y="1" width="2" height="2" fill="#fde047" className="animate-pixel-spark" style={{ animationDelay: '160ms' }} />
        </svg>
      );

    case 'witch_heal':
      return (
        <svg viewBox="0 0 24 24" shapeRendering="crispEdges" className={`${className} pixel-art overflow-visible`}>
          <PixelAuraDisc color="#10b981" opacity={0.22} />
          {/* Floating Pixel Green Heart & Sparkles */}
          <g className="animate-potion-rise">
            <rect x="5" y="4" width="2" height="2" fill="#4ade80" />
            <rect x="8" y="4" width="2" height="2" fill="#4ade80" />
            <rect x="5" y="6" width="5" height="2" fill="#4ade80" />
            <rect x="6" y="8" width="3" height="1" fill="#22c55e" />
            <rect x="16" y="3" width="2" height="2" fill="#fde047" />
            <rect x="14" y="6" width="2" height="2" fill="#a7f3d0" />
          </g>
          {/* Emerald Pixel Elixir Flask */}
          <rect x="10" y="7" width="4" height="2" fill="#d97706" />
          <rect x="9" y="9" width="6" height="2" fill="#e2e8f0" />
          <rect x="6" y="11" width="12" height="8" fill="#10b981" />
          <rect x="7" y="19" width="10" height="2" fill="#065f46" />
          <rect x="11" y="12" width="2" height="6" fill="#ecfdf5" />
          <rect x="9" y="14" width="6" height="2" fill="#ecfdf5" />
        </svg>
      );

    case 'witch_poison':
      return (
        <svg viewBox="0 0 24 24" shapeRendering="crispEdges" className={`${className} pixel-art overflow-visible`}>
          <PixelAuraDisc color="#7e22ce" opacity={0.26} />
          {/* Toxic Lime Bubbles */}
          <g className="animate-potion-rise">
            <rect x="5" y="4" width="3" height="3" fill="#a3e635" />
            <rect x="16" y="3" width="2" height="2" fill="#c084fc" />
            <rect x="11" y="2" width="2" height="2" fill="#d9f99d" />
          </g>
          {/* Purple Venom Flask + Pixel Skull */}
          <rect x="10" y="7" width="4" height="2" fill="#3b0764" />
          <rect x="9" y="9" width="6" height="2" fill="#e2e8f0" />
          <rect x="6" y="11" width="12" height="8" fill="#7e22ce" />
          <rect x="7" y="19" width="10" height="2" fill="#3b0764" />
          <rect x="9" y="13" width="2" height="2" fill="#d9f99d" />
          <rect x="13" y="13" width="2" height="2" fill="#d9f99d" />
          <rect x="10" y="16" width="4" height="2" fill="#a3e635" />
        </svg>
      );

    case 'cupid_link':
      return (
        <svg viewBox="0 0 24 24" shapeRendering="crispEdges" className={`${className} pixel-art overflow-visible`}>
          <PixelAuraDisc color="#f472b6" opacity={0.22} />
          {/* Pixel Winged Arrow */}
          <rect x="2" y="11" width="20" height="2" fill="#fde047" />
          <rect x="2" y="9" width="2" height="2" fill="#f8fafc" />
          <rect x="2" y="13" width="2" height="2" fill="#f8fafc" />
          <rect x="19" y="10" width="2" height="4" fill="#fef08a" />
          {/* Pixel Heart */}
          <rect x="6" y="6" width="5" height="4" fill="#f43f5e" />
          <rect x="13" y="6" width="5" height="4" fill="#f43f5e" />
          <rect x="5" y="8" width="14" height="5" fill="#f43f5e" />
          <rect x="7" y="13" width="10" height="3" fill="#e11d48" />
          <rect x="9" y="16" width="6" height="2" fill="#e11d48" />
          <rect x="11" y="18" width="2" height="2" fill="#be123c" />
          <rect x="7" y="7" width="2" height="2" fill="#fbcfe8" />
          <rect x="16" y="2" width="2" height="2" fill="#fde047" className="animate-pixel-spark" />
        </svg>
      );

    case 'sk_kill':
      return (
        <svg viewBox="0 0 24 24" shapeRendering="crispEdges" className={`${className} pixel-art overflow-visible`}>
          <PixelAuraDisc color="#0ea5e9" opacity={0.18} />
          {/* Razor Steel-Blue & Crimson X-Blade */}
          <path d="M4 20 L20 4" fill="none" stroke="#e0f2fe" strokeWidth="2.2" className="animate-claw-slash" />
          <path d="M4 20 L20 4" fill="none" stroke="#0284c7" strokeWidth="0.95" className="animate-claw-slash" />
          <path d="M4 4 L20 20" fill="none" stroke="#fecaca" strokeWidth="2" className="animate-claw-slash" style={{ animationDelay: '110ms' }} />
          <path d="M4 4 L20 20" fill="none" stroke="#dc2626" strokeWidth="0.9" className="animate-claw-slash" style={{ animationDelay: '110ms' }} />
          <rect x="5" y="19" width="2" height="2" fill="#ef4444" className="animate-pixel-confetti" />
          <rect x="18" y="19" width="2" height="2" fill="#dc2626" className="animate-pixel-confetti" style={{ animationDelay: '160ms' }} />
        </svg>
      );

    case 'hunter_shot':
      return (
        <svg viewBox="0 0 24 24" shapeRendering="crispEdges" className={`${className} pixel-art overflow-visible`}>
          <g className="animate-crosshair-lock">
            <PixelAuraDisc color="#ef4444" opacity={0.18} />
            {/* Pixel Target Crosshair */}
            <rect x="7" y="4" width="10" height="2" fill="#fde047" />
            <rect x="7" y="18" width="10" height="2" fill="#fde047" />
            <rect x="4" y="7" width="2" height="10" fill="#fde047" />
            <rect x="18" y="7" width="2" height="10" fill="#fde047" />
            <rect x="11" y="1" width="2" height="6" fill="#fef08a" />
            <rect x="11" y="17" width="2" height="6" fill="#fef08a" />
            <rect x="1" y="11" width="6" height="2" fill="#fef08a" />
            <rect x="17" y="11" width="6" height="2" fill="#fef08a" />
            {/* Muzzle Blast Center */}
            <rect x="9" y="9" width="6" height="6" fill="#f97316" />
            <rect x="10" y="10" width="4" height="4" fill="#fde047" />
            <rect x="11" y="11" width="2" height="2" fill="#ffffff" />
          </g>
        </svg>
      );

    case 'mayor_reveal':
      return (
        <svg viewBox="0 0 24 24" shapeRendering="crispEdges" className={`${className} pixel-art overflow-visible`}>
          <PixelAuraDisc color="#facc15" opacity={0.22} />
          <g className="animate-crown-drop">
            {/* Pixel Royal Gold Crown */}
            <rect x="3" y="7" width="3" height="8" fill="#facc15" />
            <rect x="18" y="7" width="3" height="8" fill="#facc15" />
            <rect x="10" y="5" width="4" height="10" fill="#fde047" />
            <rect x="6" y="10" width="12" height="5" fill="#eab308" />
            <rect x="3" y="15" width="18" height="3" fill="#facc15" />
            <rect x="3" y="18" width="18" height="2" fill="#a16207" />
            {/* Jewels */}
            <rect x="11" y="11" width="2" height="2" fill="#dc2626" />
            <rect x="6" y="12" width="2" height="2" fill="#0284c7" />
            <rect x="16" y="12" width="2" height="2" fill="#0284c7" />
          </g>
          {/* Gold Confetti Pixels */}
          <rect x="4" y="3" width="2" height="2" fill="#fef08a" className="animate-pixel-confetti" />
          <rect x="18" y="2" width="2" height="2" fill="#facc15" className="animate-pixel-confetti" style={{ animationDelay: '180ms' }} />
        </svg>
      );

    case 'elder_survive':
      return (
        <svg viewBox="0 0 24 24" shapeRendering="crispEdges" className={`${className} pixel-art overflow-visible`}>
          <PixelAuraDisc color="#f59e0b" opacity={0.22} />
          {/* Golden Ancient Rune Shield */}
          <g className="animate-pixel-rune">
            <rect x="6" y="3" width="12" height="2" fill="#fef08a" />
            <rect x="4" y="5" width="16" height="9" fill="#d97706" />
            <rect x="6" y="5" width="12" height="9" fill="#f59e0b" />
            <rect x="6" y="14" width="12" height="3" fill="#b45309" />
            <rect x="8" y="17" width="8" height="2" fill="#92400e" />
            <rect x="10" y="19" width="4" height="2" fill="#fef08a" />
            {/* Inner Glowing Heart (2nd Life) */}
            <rect x="8" y="8" width="3" height="2" fill="#fef9c3" />
            <rect x="13" y="8" width="3" height="2" fill="#fef9c3" />
            <rect x="8" y="10" width="8" height="2" fill="#fef08a" />
            <rect x="10" y="12" width="4" height="2" fill="#fef08a" />
          </g>
          {/* Deflected Claw Spark */}
          <rect x="2" y="8" width="2" height="2" fill="#ef4444" className="animate-pixel-spark" />
          <rect x="20" y="8" width="2" height="2" fill="#fef08a" className="animate-pixel-spark" style={{ animationDelay: '150ms' }} />
        </svg>
      );

    case 'jester_triumph':
      return (
        <svg viewBox="0 0 24 24" shapeRendering="crispEdges" className={`${className} pixel-art overflow-visible`}>
          <PixelAuraDisc color="#a855f7" opacity={0.22} />
          {/* Multi-Color Pixel Confetti Burst */}
          <rect x="2" y="2" width="2" height="2" fill="#facc15" className="animate-pixel-confetti" />
          <rect x="20" y="2" width="2" height="2" fill="#38bdf8" className="animate-pixel-confetti" style={{ animationDelay: '140ms' }} />
          <rect x="11" y="1" width="2" height="2" fill="#4ade80" className="animate-pixel-confetti" style={{ animationDelay: '260ms' }} />
          <rect x="3" y="18" width="2" height="2" fill="#f43f5e" className="animate-pixel-confetti" style={{ animationDelay: '200ms' }} />
          <rect x="19" y="18" width="2" height="2" fill="#fde047" className="animate-pixel-confetti" style={{ animationDelay: '90ms' }} />
          {/* Pixel Jester Hat & Bells */}
          <g className="animate-pixel-bob">
            <rect x="2" y="7" width="3" height="3" fill="#facc15" />
            <rect x="19" y="7" width="3" height="3" fill="#facc15" />
            <rect x="10" y="4" width="4" height="3" fill="#f43f5e" />
            <rect x="4" y="10" width="5" height="5" fill="#a855f7" />
            <rect x="9" y="7" width="6" height="8" fill="#f43f5e" />
            <rect x="15" y="10" width="5" height="5" fill="#a855f7" />
            <rect x="5" y="15" width="14" height="3" fill="#facc15" />
            <rect x="7" y="18" width="10" height="2" fill="#fde68a" />
          </g>
        </svg>
      );
  }
};

export const RoleAbilityEffectLayer: React.FC<RoleAbilityEffectLayerProps> = ({
  effect,
  positions,
  isNight,
  suppressBanner = false,
}) => {
  const { lang } = useI18n();
  const uid = useId().replace(/:/g, '');

  if (!effect) return null;

  const p1 = positions[effect.targetId];
  const p2 = effect.secondTargetId ? positions[effect.secondTargetId] : undefined;
  const useSquareCoord =
    !isNight &&
    (effect.kind === 'hunter_shot' ||
      effect.kind === 'mayor_reveal' ||
      effect.kind === 'villager_vote' ||
      effect.kind === 'jester_triumph' ||
      effect.kind === 'elder_survive' ||
      effect.kind === 'bodyguard_protect');

  const x1 = p1 ? (useSquareCoord ? p1.sx : p1.hx) : 50;
  const y1 = p1 ? (useSquareCoord ? p1.sy : p1.hy) : 45;
  const x2 = p2 ? (useSquareCoord ? p2.sx : p2.hx) : null;
  const y2 = p2 ? (useSquareCoord ? p2.sy : p2.hy) : null;

  return (
    <>
      {/* Cupid Twin-Target Bond Arc across the Village Clearing */}
      {effect.kind === 'cupid_link' && x2 !== null && y2 !== null && (
        <svg
          key={`cupid-arc-${effect.id}-${uid}`}
          viewBox="0 0 1000 700"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none z-[28]"
          aria-hidden="true"
        >
          <path
            d={`M ${x1 * 10} ${y1 * 7} Q 500 ${Math.min(y1, y2) * 7 - 70} ${x2 * 10} ${y2 * 7}`}
            fill="none"
            stroke="#f472b6"
            strokeWidth="8"
            strokeDasharray="18 8"
            className="animate-claw-slash"
          />
          <path
            d={`M ${x1 * 10} ${y1 * 7} Q 500 ${Math.min(y1, y2) * 7 - 70} ${x2 * 10} ${y2 * 7}`}
            fill="none"
            stroke="#fde68a"
            strokeWidth="3"
            strokeDasharray="12 10"
            className="animate-claw-slash"
          />
        </svg>
      )}

      {/* Primary Target Pixel Role VFX */}
      <div
        key={`vfx-${effect.id}`}
        style={{ left: `${x1}%`, top: `${y1}%` }}
        className="absolute z-30 pointer-events-none animate-ability-burst"
        data-testid="ability-effect-vfx"
        data-ability-kind={effect.kind}
      >
        <RoleEffectPixelGlyph kind={effect.kind} auraHint={effect.auraHint} />
      </div>

      {/* Second Linked Heart VFX (for Cupid) */}
      {effect.kind === 'cupid_link' && x2 !== null && y2 !== null && (
        <div
          key={`vfx-second-${effect.id}`}
          style={{ left: `${x2}%`, top: `${y2}%` }}
          className="absolute z-30 pointer-events-none animate-ability-burst"
        >
          <RoleEffectPixelGlyph kind="cupid_link" className="w-24 h-24" />
        </div>
      )}

      {/* Top-Center Role Action Banner */}
      {!suppressBanner && (
        <div
          className="absolute top-3 left-1/2 -translate-x-1/2 z-30 px-4 py-1.5 rounded-full hud-surface-gold text-amber-200 text-xs font-bold pointer-events-none whitespace-nowrap"
          data-testid="ability-effect-banner"
        >
          {getBannerText(effect, lang)}
        </div>
      )}
    </>
  );
};
