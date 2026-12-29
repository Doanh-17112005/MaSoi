import React from 'react';
import type { RoleId } from '@shared/types';
import { AVATAR_CATALOG } from '@shared/werewolfRules';
import { Crown, Heart, Scale } from 'lucide-react';
import { TownCharacterPortrait2D, getCharacterArchetypeId } from './TownCharacter2D';

export const VillageAtmosphereSvg: React.FC<{ variant: 'night' | 'blood' | 'dawn' }> = ({
  variant,
}) => {
  if (variant === 'dawn') {
    return (
      <svg
        viewBox="0 0 800 170"
        className="w-full h-24 sm:h-32 object-cover rounded-xl border border-violet-300/25 shadow-[0_8px_24px_rgba(2,4,12,0.55)]"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="tos-dawn-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#85a8bd" />
            <stop offset="55%" stopColor="#dfbf89" />
            <stop offset="100%" stopColor="#f2d59d" />
          </linearGradient>
        </defs>
        <rect width="800" height="170" fill="url(#tos-dawn-sky)" />
        {/* Warm Sun */}
        <circle cx="400" cy="54" r="34" fill="#fde68a" opacity="0.28" className="animate-moon" />
        <circle cx="400" cy="54" r="21" fill="#fef08a" stroke="#d99b26" strokeWidth="1.5" />
        {/* Sunlit Sandy Terrain */}
        <path d="M0 116 Q210 98 400 112 T800 108 L800 170 L0 170 Z" fill="#cfa670" stroke="#7c562c" strokeWidth="1.5" />
        <path d="M0 132 Q250 118 520 132 T800 128 L800 170 L0 170 Z" fill="#dfc093" />
        {/* Town Plaza & Wooden Gallows Silhouette */}
        <ellipse cx="400" cy="146" rx="110" ry="18" fill="#baa289" stroke="#5e4429" strokeWidth="2" />
        <g transform="translate(382, 92)" stroke="#1e1309" strokeWidth="1.6">
          <polygon points="4,36 32,36 36,46 0,46" fill="#8b5c31" />
          <rect x="11" y="6" width="4" height="30" fill="#6f4622" />
          <rect x="10" y="6" width="22" height="4" fill="#87552b" />
          <line x1="28" y1="10" x2="28" y2="21" stroke="#e4c68e" strokeWidth="1.4" />
        </g>
        {/* Terracotta & Thatch Salem Cottages */}
        <g stroke="#1d130a" strokeWidth="1.8">
          {/* Left Cottage */}
          <ellipse cx="145" cy="144" rx="52" ry="12" fill="#4ea632" />
          <rect x="115" y="114" width="60" height="28" fill="#efe2cb" />
          <polygon points="104,116 145,86 186,116" fill="#a74826" />
          <rect x="142" y="83" width="6" height="35" fill="#7a4b25" />
          <rect x="137" y="125" width="12" height="17" fill="#6c4520" />
          {/* Mid-Left Thatched */}
          <ellipse cx="265" cy="138" rx="42" ry="10" fill="#4ea632" />
          <rect x="241" y="114" width="48" height="22" fill="#e5d3b0" />
          <polygon points="232,116 265,92 298,116" fill="#c89b32" />
          {/* Mid-Right Slate Manor */}
          <ellipse cx="540" cy="138" rx="44" ry="10" fill="#4ea632" />
          <rect x="514" y="112" width="52" height="24" fill="#dce1e6" />
          <polygon points="505,114 540,88 575,114" fill="#4e5864" />
          {/* Right Cottage */}
          <ellipse cx="660" cy="144" rx="54" ry="12" fill="#4ea632" />
          <rect x="630" y="114" width="60" height="28" fill="#ead8b8" />
          <polygon points="618,116 660,86 702,116" fill="#8f3026" />
          <rect x="657" y="83" width="6" height="35" fill="#73441e" />
          <rect x="654" y="125" width="12" height="17" fill="#6c4520" />
        </g>
        {/* Desert Cacti */}
        <g stroke="#1d130a" strokeWidth="1.5" fill="#53a645">
          <rect x="44" y="118" width="7" height="26" rx="3.5" />
          <rect x="748" y="116" width="7" height="28" rx="3.5" />
        </g>
      </svg>
    );
  }

  const skyTop = variant === 'blood' ? '#1c243a' : '#2a3748';
  const skyBot = variant === 'blood' ? '#2c3654' : '#4a6277';
  const moonColor = variant === 'blood' ? '#f87171' : '#fde68a';

  return (
    <svg
      viewBox="0 0 800 170"
      className="w-full h-24 sm:h-32 object-cover rounded-xl border border-violet-300/25 shadow-[0_8px_24px_rgba(2,4,12,0.55)]"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`wv-sky-${variant}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={skyTop} />
          <stop offset="100%" stopColor={skyBot} />
        </linearGradient>
      </defs>
      <rect width="800" height="170" fill={`url(#wv-sky-${variant})`} />
      <path d="M0 130 Q180 95 390 124 T800 116 L800 170 L0 170 Z" fill="#465463" opacity="0.55" />
      <circle cx="110" cy="34" r="1.4" fill="#f8fafc" opacity="0.65" />
      <circle cx="240" cy="48" r="1.1" fill="#f8fafc" opacity="0.5" />
      <circle cx="560" cy="28" r="1.5" fill="#f8fafc" opacity="0.7" />
      <circle cx="695" cy="44" r="1.2" fill="#f8fafc" opacity="0.55" />
      <circle cx="400" cy="54" r="38" fill={moonColor} opacity="0.18" className="animate-moon" />
      <circle cx="400" cy="54" r="22" fill={moonColor} />
      <path
        d="M0 170 V130 L24 98 L48 130 L68 106 L90 132 L116 92 L144 134 L172 104 L198 134 L228 96 L256 134 L288 108 L314 134 L344 96 L372 132 L404 108 L434 136 L464 96 L494 132 L522 106 L552 134 L584 94 L614 134 L644 106 L674 134 L704 96 L736 132 L766 106 L800 134 V170 Z"
        fill="#394452"
      />
      <path
        d="M0 170 V142 L34 114 L64 144 L98 122 L126 146 L165 112 L196 146 L235 124 L265 148 L302 118 L334 148 L385 114 L424 148 L465 122 L498 148 L536 116 L568 146 L608 122 L638 148 L678 114 L710 146 L748 122 L800 146 V170 Z"
        fill="#242a33"
      />
      <rect x="380" y="136" width="6" height="8" rx="1" fill="#fbbf24" opacity="0.9" />
      <rect x="392" y="136" width="6" height="8" rx="1" fill="#fbbf24" opacity="0.7" />
    </svg>
  );
};

/**
 * Crisp 16x16 pixel-art role icons for Roster strips, player card stickers, and Role Guide.
 */
export const RoleIconSvg: React.FC<{ roleId: RoleId; className?: string }> = ({
  roleId,
  className = 'w-6 h-6',
}) => {
  switch (roleId) {
    case 'werewolf':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={`${className} pixel-art`} aria-hidden="true">
          <rect x="2" y="1" width="2" height="3" fill="#475569" />
          <rect x="12" y="1" width="2" height="3" fill="#475569" />
          <rect x="3" y="2" width="1" height="2" fill="#991b1b" />
          <rect x="12" y="2" width="1" height="2" fill="#991b1b" />
          <rect x="2" y="4" width="12" height="8" fill="#64748b" />
          <rect x="3" y="3" width="10" height="1" fill="#475569" />
          <rect x="3" y="12" width="10" height="2" fill="#334155" />
          <rect x="1" y="6" width="1" height="5" fill="#1e293b" />
          <rect x="14" y="6" width="1" height="5" fill="#1e293b" />
          <rect x="4" y="7" width="3" height="2" fill="#0f172a" />
          <rect x="9" y="7" width="3" height="2" fill="#0f172a" />
          <rect x="5" y="7" width="2" height="1" fill="#facc15" />
          <rect x="9" y="7" width="2" height="1" fill="#facc15" />
          <rect x="6" y="10" width="4" height="1" fill="#0f172a" />
          <rect x="5" y="12" width="6" height="1" fill="#0f172a" />
          <rect x="5" y="12" width="1" height="2" fill="#f8fafc" />
          <rect x="10" y="12" width="1" height="2" fill="#f8fafc" />
        </svg>
      );
    case 'white_werewolf':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={`${className} pixel-art`} aria-hidden="true">
          <rect x="2" y="1" width="2" height="3" fill="#cbd5e1" />
          <rect x="12" y="1" width="2" height="3" fill="#cbd5e1" />
          <rect x="3" y="2" width="1" height="2" fill="#f87171" />
          <rect x="12" y="2" width="1" height="2" fill="#f87171" />
          <rect x="2" y="4" width="12" height="8" fill="#f1f5f9" />
          <rect x="3" y="3" width="10" height="1" fill="#cbd5e1" />
          <rect x="3" y="12" width="10" height="2" fill="#94a3b8" />
          <rect x="1" y="6" width="1" height="5" fill="#64748b" />
          <rect x="14" y="6" width="1" height="5" fill="#64748b" />
          <rect x="4" y="7" width="3" height="2" fill="#475569" />
          <rect x="9" y="7" width="3" height="2" fill="#475569" />
          <rect x="5" y="7" width="2" height="1" fill="#ef4444" />
          <rect x="9" y="7" width="2" height="1" fill="#ef4444" />
          <rect x="6" y="10" width="4" height="1" fill="#475569" />
          <rect x="5" y="12" width="6" height="1" fill="#334155" />
          <rect x="5" y="12" width="1" height="2" fill="#ef4444" />
          <rect x="10" y="12" width="1" height="2" fill="#ef4444" />
        </svg>
      );
    case 'seer':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={`${className} pixel-art`} aria-hidden="true">
          <rect x="7" y="1" width="2" height="2" fill="#fde047" />
          <rect x="3" y="2" width="1" height="2" fill="#fbbf24" />
          <rect x="12" y="2" width="1" height="2" fill="#fbbf24" />
          <rect x="4" y="5" width="8" height="6" fill="#e0f2fe" />
          <rect x="2" y="6" width="12" height="4" fill="#e0f2fe" />
          <rect x="1" y="7" width="14" height="2" fill="#bae6fd" />
          <rect x="4" y="4" width="8" height="1" fill="#fbbf24" />
          <rect x="4" y="11" width="8" height="1" fill="#fbbf24" />
          <rect x="2" y="5" width="2" height="1" fill="#fbbf24" />
          <rect x="12" y="5" width="2" height="1" fill="#fbbf24" />
          <rect x="2" y="10" width="2" height="1" fill="#fbbf24" />
          <rect x="12" y="10" width="2" height="1" fill="#fbbf24" />
          <rect x="6" y="6" width="4" height="4" fill="#0284c7" />
          <rect x="7" y="7" width="2" height="2" fill="#0f172a" />
          <rect x="6" y="6" width="1" height="1" fill="#ffffff" />
          <rect x="7" y="13" width="2" height="2" fill="#fde047" />
        </svg>
      );
    case 'witch':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={`${className} pixel-art`} aria-hidden="true">
          <rect x="7" y="1" width="2" height="2" fill="#6b21a8" />
          <rect x="6" y="3" width="4" height="2" fill="#581c87" />
          <rect x="4" y="5" width="8" height="2" fill="#6b21a8" />
          <rect x="2" y="7" width="12" height="1" fill="#3b0764" />
          <rect x="5" y="6" width="6" height="1" fill="#fbbf24" />
          <rect x="7" y="9" width="2" height="1" fill="#cbd5e1" />
          <rect x="6" y="10" width="4" height="1" fill="#e2e8f0" />
          <rect x="5" y="11" width="6" height="3" fill="#22c55e" />
          <rect x="6" y="14" width="4" height="1" fill="#15803d" />
          <rect x="6" y="11" width="1" height="2" fill="#bbf7d0" />
          <rect x="11" y="9" width="1" height="1" fill="#a3e635" />
          <rect x="12" y="11" width="1" height="1" fill="#d9f99d" />
        </svg>
      );
    case 'hunter':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={`${className} pixel-art`} aria-hidden="true">
          <rect x="1" y="6" width="11" height="2" fill="#64748b" />
          <rect x="2" y="6" width="8" height="1" fill="#cbd5e1" />
          <rect x="2" y="8" width="4" height="2" fill="#78350f" />
          <rect x="2" y="10" width="2" height="3" fill="#451a03" />
          <rect x="10" y="5" width="2" height="1" fill="#f59e0b" />
          <rect x="7" y="9" width="6" height="1" fill="#f59e0b" />
          <rect x="7" y="13" width="6" height="1" fill="#f59e0b" />
          <rect x="6" y="10" width="1" height="3" fill="#f59e0b" />
          <rect x="13" y="10" width="1" height="3" fill="#f59e0b" />
          <rect x="9" y="8" width="2" height="7" fill="#fde047" />
          <rect x="5" y="11" width="10" height="1" fill="#fde047" />
          <rect x="9" y="11" width="2" height="1" fill="#ef4444" />
        </svg>
      );
    case 'guard':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={`${className} pixel-art`} aria-hidden="true">
          <rect x="3" y="2" width="10" height="1" fill="#e2e8f0" />
          <rect x="2" y="3" width="12" height="6" fill="#e2e8f0" />
          <rect x="3" y="3" width="10" height="6" fill="#0284c7" />
          <rect x="3" y="9" width="10" height="2" fill="#0369a1" />
          <rect x="4" y="11" width="8" height="2" fill="#0369a1" />
          <rect x="6" y="13" width="4" height="1" fill="#e2e8f0" />
          <rect x="7" y="14" width="2" height="1" fill="#e2e8f0" />
          <rect x="7" y="4" width="2" height="8" fill="#fef08a" />
          <rect x="4" y="6" width="8" height="2" fill="#fef08a" />
        </svg>
      );
    case 'bodyguard':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={`${className} pixel-art`} aria-hidden="true">
          <rect x="1" y="2" width="2" height="2" fill="#cbd5e1" />
          <rect x="13" y="2" width="2" height="2" fill="#cbd5e1" />
          <rect x="3" y="3" width="10" height="1" fill="#fde047" />
          <rect x="2" y="4" width="12" height="5" fill="#10b981" />
          <rect x="3" y="9" width="10" height="2" fill="#047857" />
          <rect x="4" y="11" width="8" height="2" fill="#065f46" />
          <rect x="6" y="13" width="4" height="1" fill="#fde047" />
          <rect x="7" y="14" width="2" height="1" fill="#fde047" />
          <rect x="6" y="7" width="1" height="2" fill="#ffffff" />
          <rect x="7" y="8" width="1" height="2" fill="#ffffff" />
          <rect x="8" y="7" width="1" height="2" fill="#ffffff" />
          <rect x="9" y="6" width="1" height="2" fill="#ffffff" />
          <rect x="10" y="5" width="1" height="2" fill="#ffffff" />
        </svg>
      );
    case 'cupid':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={`${className} pixel-art`} aria-hidden="true">
          <rect x="1" y="5" width="3" height="2" fill="#f8fafc" />
          <rect x="12" y="5" width="3" height="2" fill="#f8fafc" />
          <rect x="2" y="7" width="2" height="1" fill="#e2e8f0" />
          <rect x="12" y="7" width="2" height="1" fill="#e2e8f0" />
          <rect x="4" y="4" width="3" height="2" fill="#f43f5e" />
          <rect x="9" y="4" width="3" height="2" fill="#f43f5e" />
          <rect x="3" y="6" width="10" height="3" fill="#f43f5e" />
          <rect x="4" y="9" width="8" height="2" fill="#e11d48" />
          <rect x="6" y="11" width="4" height="2" fill="#e11d48" />
          <rect x="7" y="13" width="2" height="1" fill="#be123c" />
          <rect x="5" y="5" width="1" height="1" fill="#fbcfe8" />
          <rect x="1" y="12" width="3" height="1" fill="#fde047" />
          <rect x="12" y="2" width="3" height="1" fill="#fde047" />
        </svg>
      );
    case 'elder':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={`${className} pixel-art`} aria-hidden="true">
          <rect x="5" y="1" width="6" height="2" fill="#fde047" opacity="0.5" />
          <rect x="4" y="3" width="8" height="9" fill="#d97706" />
          <rect x="3" y="4" width="1" height="7" fill="#fef08a" />
          <rect x="12" y="4" width="1" height="7" fill="#fef08a" />
          <rect x="5" y="5" width="6" height="5" fill="#fef08a" />
          <rect x="7" y="6" width="2" height="3" fill="#f59e0b" />
          <rect x="4" y="12" width="8" height="2" fill="#92400e" />
          <rect x="6" y="14" width="4" height="1" fill="#fbbf24" />
        </svg>
      );
    case 'mayor':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={`${className} pixel-art`} aria-hidden="true">
          <rect x="2" y="2" width="2" height="6" fill="#facc15" />
          <rect x="12" y="2" width="2" height="6" fill="#facc15" />
          <rect x="7" y="1" width="2" height="7" fill="#facc15" />
          <rect x="4" y="5" width="8" height="4" fill="#eab308" />
          <rect x="2" y="8" width="12" height="2" fill="#facc15" />
          <rect x="2" y="10" width="12" height="2" fill="#a16207" />
          <rect x="7" y="6" width="2" height="2" fill="#dc2626" />
          <rect x="4" y="7" width="1" height="1" fill="#38bdf8" />
          <rect x="11" y="7" width="1" height="1" fill="#38bdf8" />
          <rect x="6" y="13" width="4" height="2" fill="#fde047" />
        </svg>
      );
    case 'jester':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={`${className} pixel-art`} aria-hidden="true">
          <rect x="1" y="2" width="2" height="2" fill="#facc15" />
          <rect x="7" y="1" width="2" height="2" fill="#f43f5e" />
          <rect x="13" y="2" width="2" height="2" fill="#facc15" />
          <rect x="2" y="4" width="3" height="3" fill="#a855f7" />
          <rect x="6" y="3" width="4" height="4" fill="#f43f5e" />
          <rect x="11" y="4" width="3" height="3" fill="#a855f7" />
          <rect x="4" y="7" width="8" height="1" fill="#facc15" />
          <rect x="4" y="8" width="8" height="5" fill="#fde68a" />
          <rect x="5" y="9" width="2" height="2" fill="#1e293b" />
          <rect x="9" y="9" width="2" height="2" fill="#1e293b" />
          <rect x="5" y="12" width="6" height="1" fill="#dc2626" />
          <rect x="4" y="11" width="1" height="1" fill="#dc2626" />
          <rect x="11" y="11" width="1" height="1" fill="#dc2626" />
        </svg>
      );
    case 'serial_killer':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={`${className} pixel-art`} aria-hidden="true">
          <rect x="11" y="1" width="3" height="2" fill="#f8fafc" />
          <rect x="9" y="3" width="4" height="2" fill="#e2e8f0" />
          <rect x="7" y="5" width="4" height="2" fill="#cbd5e1" />
          <rect x="5" y="7" width="4" height="2" fill="#94a3b8" />
          <rect x="10" y="2" width="1" height="2" fill="#dc2626" />
          <rect x="8" y="4" width="1" height="2" fill="#b91c1c" />
          <rect x="4" y="9" width="4" height="2" fill="#dc2626" />
          <rect x="3" y="11" width="2" height="2" fill="#78350f" />
          <rect x="1" y="13" width="2" height="2" fill="#451a03" />
          <rect x="12" y="6" width="1" height="2" fill="#ef4444" />
        </svg>
      );
    default: // villager
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={`${className} pixel-art`} aria-hidden="true">
          <rect x="5" y="2" width="6" height="2" fill="#a16207" />
          <rect x="3" y="4" width="10" height="2" fill="#ca8a04" />
          <rect x="2" y="5" width="12" height="1" fill="#713f12" />
          <rect x="5" y="6" width="6" height="5" fill="#fcd5b0" />
          <rect x="6" y="8" width="1" height="1" fill="#1e293b" />
          <rect x="9" y="8" width="1" height="1" fill="#1e293b" />
          <rect x="4" y="11" width="8" height="4" fill="#475569" />
          <rect x="6" y="11" width="4" height="2" fill="#f1e4c9" />
          <rect x="12" y="8" width="2" height="4" fill="#f59e0b" />
          <rect x="12" y="9" width="2" height="2" fill="#fef08a" />
        </svg>
      );
  }
};

export const RoleEmblem: React.FC<{ roleId: RoleId; size?: 'sm' | 'md' | 'lg' }> = ({
  roleId,
  size = 'md',
}) => {
  const dim = size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-14 h-14' : 'w-10 h-10';
  const iconDim = size === 'sm' ? 'w-5 h-5' : size === 'lg' ? 'w-9 h-9' : 'w-7 h-7';

  return (
    <div
      className={`${dim} rounded-xl flex items-center justify-center bg-[#121629] border border-violet-400/35 shrink-0 shadow-inner pixel-art`}
    >
      <RoleIconSvg roleId={roleId} className={iconDim} />
    </div>
  );
};

export const CharacterPortraitSvg: React.FC<{
  avatarId: string;
  seed?: number;
  alive?: boolean;
  username?: string;
  isNight?: boolean;
  className?: string;
}> = ({
  avatarId,
  seed = 1,
  alive = true,
  username = '',
  isNight = false,
  className = 'w-full h-full',
}) => {
  if (!alive) {
    return (
      <svg viewBox="0 0 24 24" shapeRendering="crispEdges" className={`${className} pixel-art`} aria-hidden="true">
        <rect x="0" y="0" width="24" height="24" fill="#0d1324" />
        <rect x="0" y="14" width="24" height="10" fill="#172033" />
        {/* Pixel Crescent Moon & Stars */}
        <rect x="17" y="2" width="4" height="1" fill="#e0f2fe" />
        <rect x="16" y="3" width="2" height="4" fill="#e0f2fe" />
        <rect x="17" y="6" width="4" height="1" fill="#e0f2fe" />
        <rect x="4" y="3" width="1" height="1" fill="#bae6fd" opacity="0.8" />
        <rect x="9" y="2" width="1" height="1" fill="#f8fafc" opacity="0.6" />
        {/* Mossy Turf */}
        <rect x="2" y="19" width="20" height="5" fill="#1e3a2f" />
        <rect x="4" y="18" width="16" height="2" fill="#2d4c3e" />
        {/* Pixel Gothic Headstone */}
        <rect x="7" y="8" width="10" height="11" fill="#94a3b8" />
        <rect x="8" y="6" width="8" height="2" fill="#cbd5e1" />
        <rect x="9" y="5" width="6" height="1" fill="#e2e8f0" />
        <rect x="6" y="9" width="1" height="10" fill="#475569" />
        <rect x="17" y="9" width="1" height="10" fill="#475569" />
        <rect x="5" y="18" width="14" height="2" fill="#475569" />
        {/* Etched Cross */}
        <rect x="11" y="9" width="2" height="6" fill="#334155" />
        <rect x="9" y="11" width="6" height="2" fill="#334155" />
        {/* Spectral Pixel Wisps */}
        <rect x="3" y="10" width="2" height="2" fill="#7dd3fc" opacity="0.7" />
        <rect x="19" y="12" width="2" height="2" fill="#bae6fd" opacity="0.7" />
      </svg>
    );
  }

  return (
    <TownCharacterPortrait2D
      avatarId={avatarId}
      username={username}
      seatNumber={seed > 0 ? seed : 1}
      isNight={isNight}
      className={className}
    />
  );
};

export const PlayerAvatar: React.FC<{
  avatarId: string;
  alive?: boolean;
  size?: 'sm' | 'md' | 'lg';
  seed?: number;
  username?: string;
}> = ({ avatarId, alive = true, size = 'md', seed = 1, username = '' }) => {
  const resolvedId = getCharacterArchetypeId(avatarId, username, seed);
  const avatar = AVATAR_CATALOG.find((a) => a.id === resolvedId) || AVATAR_CATALOG[0];
  const dim = size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-14 h-14' : 'w-10 h-10';

  return (
    <div
      className={`${dim} rounded-full overflow-hidden border-2 shrink-0 relative shadow-inner ${
        alive ? '' : 'opacity-90'
      }`}
      style={{
        background: alive ? avatar.bg : '#1e293b',
        borderColor: alive ? avatar.accent : '#64748b',
      }}
    >
      <CharacterPortraitSvg
        avatarId={avatarId}
        seed={seed}
        alive={alive}
        username={username}
        className="w-full h-full"
      />
    </div>
  );
};

export interface PlayerPortraitTileProps {
  seatNumber: number;
  displayName: string;
  username: string;
  avatarId: string;
  alive: boolean;
  isDay: boolean;
  isSelf?: boolean;
  isSelected?: boolean;
  actionButtonTestId?: string;
  onActionClick?: () => void;
  actionDisabled?: boolean;
  badgeRole?: RoleId | null;
  revealedRole?: RoleId | null;
  isTeammate?: boolean;
  isLover?: boolean;
  mayorRevealed?: boolean;
  connected?: boolean;
  voteCount?: number;
  hasSubmittedVote?: boolean;
  showVoteStats?: boolean;
  reactionEmoji?: string;
  statusTag?: string;
  statusTagTestId?: string;
}

export const PlayerPortraitTile: React.FC<PlayerPortraitTileProps> = ({
  seatNumber,
  displayName,
  username,
  avatarId,
  alive,
  isDay,
  isSelf = false,
  isSelected = false,
  actionButtonTestId,
  onActionClick,
  actionDisabled = false,
  badgeRole,
  revealedRole,
  isTeammate = false,
  isLover = false,
  mayorRevealed = false,
  connected = true,
  voteCount = 0,
  hasSubmittedVote = false,
  showVoteStats = false,
  reactionEmoji,
  statusTag,
  statusTagTestId,
}) => {
  const skyGradient = !alive
    ? 'linear-gradient(180deg, #4b5563 0%, #64748b 65%, #3f4b57 100%)'
    : isDay
    ? 'linear-gradient(180deg, #7598ad 0%, #8fb1c4 66%, #6e8fa3 100%)'
    : 'linear-gradient(180deg, #1b243b 0%, #2b3c61 68%, #212c47 100%)';

  const cardInner = (
    <>
      {/* Scenic pine-forest SVG backdrop */}
      <svg
        viewBox="0 0 200 150"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        {!isDay && alive && (
          <g fill="#f8fafc" opacity="0.7">
            <circle cx="24" cy="22" r="1.4" />
            <circle cx="170" cy="28" r="1.5" />
            <circle cx="152" cy="16" r="1.1" />
            <circle cx="38" cy="40" r="1" />
          </g>
        )}
        {/* Far pine silhouette */}
        <path
          d="M0 150 V106 L16 74 L34 106 L52 68 L70 106 L90 78 L110 108 L130 70 L150 106 L170 76 L186 106 L200 84 V150 Z"
          fill={isDay || !alive ? '#3b4754' : '#172033'}
          opacity="0.92"
        />
        {/* Foreground dark pine silhouette */}
        <path
          d="M0 150 V120 L14 96 L28 122 L46 92 L64 124 L136 124 L154 90 L170 122 L188 98 L200 122 V150 Z"
          fill={isDay || !alive ? '#262d36' : '#0f1624'}
        />
      </svg>

      {/* Top centered Wolvesville Nameplate Pill */}
      <div className="relative z-10 flex justify-center pt-1.5 px-1.5 pointer-events-none">
        <div
          className={`px-2 py-0.5 rounded bg-black/50 backdrop-blur-[1px] text-[11px] sm:text-xs font-bold tracking-tight truncate max-w-[95%] flex items-center gap-1 ${
            !alive ? 'line-through text-rose-300/90' : isSelf ? 'text-[#ff5a96]' : 'text-white'
          }`}
        >
          {mayorRevealed && (
            <span title="Mayor" className="inline-flex items-center">
              <Crown className="w-3 h-3 text-amber-300 shrink-0" />
            </span>
          )}
          <span className="truncate">
            {seatNumber} {displayName}
          </span>
        </div>
      </div>

      {/* Character Bust / Monument centered above forest floor */}
      <div className="relative z-10 flex-1 flex items-end justify-center w-full overflow-hidden pointer-events-none px-3">
        <CharacterPortraitSvg
          avatarId={avatarId}
          seed={seatNumber}
          alive={alive}
          username={username}
          isNight={!isDay}
          className="w-full h-full max-h-[126px] object-contain translate-y-1"
        />
      </div>

      {/* Top-left subtle connection / social badges */}
      <div className="absolute top-1.5 left-1.5 z-20 flex flex-col gap-1 pointer-events-none">
        {!connected && (
          <span className="px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 text-[9px] font-black">
            RECONN
          </span>
        )}
        {isTeammate && (
          <span className="px-1 py-0.5 rounded bg-rose-700/95 text-white shadow inline-flex items-center justify-center">
            <RoleIconSvg roleId="werewolf" className="w-3.5 h-3.5" />
          </span>
        )}
        {isLover && (
          <span className="px-1 py-0.5 rounded bg-pink-600/95 text-white shadow inline-flex items-center justify-center">
            <Heart className="w-3 h-3 fill-current" />
          </span>
        )}
      </div>

      {/* Floating reaction */}
      {reactionEmoji && (
        <span className="absolute top-2 right-2 z-20 px-1.5 py-0.5 rounded-full bg-[#1e2024]/95 border border-amber-400/60 text-sm shadow-lg pointer-events-none">
          {reactionEmoji}
        </span>
      )}

      {/* Vote indicator */}
      {showVoteStats && alive && (
        <div className="absolute bottom-1.5 left-1.5 z-20 px-1.5 py-0.5 rounded bg-black/75 border border-rose-500/60 text-[10px] font-mono font-bold text-rose-200 flex items-center gap-1 pointer-events-none">
          <span>{hasSubmittedVote ? '✓' : '·'}</span>
          <Scale className="w-3 h-3 text-rose-300" />
          <span>{voteCount}</span>
        </div>
      )}

      {/* Tutorial / status pill bottom-left */}
      {statusTag && (
        <div
          data-testid={statusTagTestId}
          className="absolute bottom-1.5 left-1.5 z-20 px-1.5 py-0.5 rounded bg-black/75 border border-amber-400/50 text-[9px] font-mono font-bold text-amber-300 pointer-events-none"
        >
          {statusTag}
        </div>
      )}

      {/* Bottom-right Square Role Sticker (matches Wolvesville screenshot) */}
      {badgeRole && (
        <div
          data-testid={revealedRole ? `revealed-role-${username}` : undefined}
          title={badgeRole}
          className="absolute bottom-1.5 right-1.5 z-20 w-7 h-7 sm:w-8 sm:h-8 rounded-md bg-[#1e2024]/95 border-2 border-white/85 flex items-center justify-center shadow-lg pointer-events-none"
        >
          <RoleIconSvg roleId={badgeRole} className="w-5 h-5 sm:w-6 sm:h-6" />
        </div>
      )}
    </>
  );

  return (
    <div
      data-testid={`seat-${username}`}
      style={{ background: skyGradient }}
      className={`relative rounded-md overflow-hidden flex flex-col justify-between aspect-[1.22/1] sm:aspect-[1.28/1] border transition select-none ${
        isSelected
          ? 'border-[#ff4d8d] ring-2 ring-[#ff4d8d] shadow-lg shadow-[#ff4d8d]/30'
          : onActionClick && !actionDisabled
          ? 'border-white/25 hover:border-amber-300 cursor-pointer'
          : isSelf
          ? 'border-[#ff5a96]/70'
          : 'border-black/45'
      }`}
    >
      {onActionClick ? (
        <button
          type="button"
          disabled={actionDisabled}
          onClick={onActionClick}
          data-testid={actionButtonTestId}
          className="relative flex-1 flex flex-col justify-between w-full h-full text-left focus:outline-none disabled:cursor-default"
        >
          {cardInner}
        </button>
      ) : (
        <div className="relative flex-1 flex flex-col justify-between w-full h-full">
          {cardInner}
        </div>
      )}
    </div>
  );
};
