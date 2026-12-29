import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { RoleId } from '@shared/types';
import { Crown, Heart, Moon, Scale, Sun } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { RoleIconSvg } from './WerewolfArtwork';
import { TownCharacter2D } from './TownCharacter2D';
import { VillageHouse2D } from './VillageHouse2D';
import {
  RoleAbilityEffectLayer,
  type ActiveAbilityEffect,
  type StagePlayerCoord,
} from './RoleAbilityEffectLayer';

export interface VillageStagePlayer {
  id: string;
  seatNumber: number;
  username: string;
  displayName: string;
  avatarId: string;
  alive: boolean;
  connected: boolean;
  mayorRevealed?: boolean;
  isSelf?: boolean;
  isTeammate?: boolean;
  isLover?: boolean;
  revealedRole?: RoleId | null;
  badgeRole?: RoleId | null;
  voteCount?: number;
  hasSubmittedVote?: boolean;
  statusTag?: string;
  statusTagTestId?: string;
  actionButtonTestId?: string;
  onActionClick?: () => void;
  isSelected?: boolean;
  speechText?: string;
  reactionEmoji?: string;
}

interface TownVillageStageProps {
  players: VillageStagePlayer[];
  isNight: boolean;
  phase: string;
  showVoteStats?: boolean;
  insetHud?: boolean;
  executingPlayerId?: string | null;
  executionStage?: 'walking' | 'drop' | null;
  abilityEffect?: ActiveAbilityEffect | null;
}

const AMBIENT_CORNER_HOUSES = [
  // Top-left & Top-upper behind Graveyard / Role List
  { x: 10, y: 18, variant: 2 },
  { x: 26, y: 8, variant: 0 },
  // Bottom-left behind Chat box
  { x: 8, y: 76, variant: 0 },
  { x: 19, y: 88, variant: 3 },
  // Top-right behind Role Card
  { x: 89, y: 17, variant: 4 },
  { x: 75, y: 8, variant: 1 },
  // Bottom-right corner
  { x: 91, y: 76, variant: 2 },
  { x: 81, y: 88, variant: 4 },
];

const NIGHT_FIREFLIES = [
  { x: 16, y: 34, delay: '0s', size: 5 },
  { x: 24, y: 58, delay: '0.7s', size: 4 },
  { x: 31, y: 24, delay: '1.4s', size: 5 },
  { x: 38, y: 72, delay: '0.4s', size: 4 },
  { x: 44, y: 18, delay: '1.9s', size: 5 },
  { x: 60, y: 20, delay: '0.9s', size: 4 },
  { x: 69, y: 31, delay: '1.6s', size: 5 },
  { x: 76, y: 55, delay: '0.2s', size: 4 },
  { x: 64, y: 69, delay: '1.2s', size: 5 },
  { x: 84, y: 40, delay: '2.1s', size: 4 },
  { x: 14, y: 66, delay: '1.1s', size: 5 },
  { x: 86, y: 66, delay: '0.5s', size: 4 },
  { x: 48, y: 78, delay: '1.7s', size: 5 },
  { x: 56, y: 82, delay: '0.8s', size: 4 },
  { x: 29, y: 44, delay: '2.3s', size: 4 },
  { x: 73, y: 23, delay: '1.3s', size: 5 },
];

export const TownVillageStage: React.FC<TownVillageStageProps> = ({
  players,
  isNight,
  phase,
  showVoteStats = false,
  insetHud = false,
  executingPlayerId = null,
  executionStage = null,
  abilityEffect = null,
}) => {
  const { lang } = useI18n();
  const uid = useId().replace(/:/g, '');
  const stageRef = useRef<HTMLDivElement>(null);
  const prevNightRef = useRef<boolean>(isNight);
  const [isWalking, setIsWalking] = useState(false);
  const [containerWidth, setContainerWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1024
  );

  const executingPlayer = useMemo(
    () => (executingPlayerId ? players.find((p) => p.id === executingPlayerId) ?? null : null),
    [executingPlayerId, players]
  );

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) setContainerWidth(w);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (prevNightRef.current !== isNight) {
      prevNightRef.current = isNight;
      setIsWalking(true);
      const timer = setTimeout(() => setIsWalking(false), 1450);
      return () => clearTimeout(timer);
    }
  }, [isNight]);

  const isWideHud = insetHud || containerWidth >= 750;
  const count = Math.max(players.length, 4);
  const cxCenter = isWideHud ? 52.0 : 50.0;
  const cyCenter = isWideHud ? 45.0 : 49.0;

  // Expanded radial geometry keeps every 2D cottage clear of corners & 2D sprites off the gallows
  const houseRx = isWideHud ? (count <= 8 ? 28.0 : 30.8) : 37.0;
  const houseRy = isWideHud ? (count <= 8 ? 31.5 : 33.0) : 36.5;
  const doorRx = houseRx - (isWideHud ? 6.5 : 8.0);
  const doorRy = houseRy - (isWideHud ? 6.5 : 7.5);
  const circleRx = isWideHud ? (count > 10 ? 15.6 : 13.6) : count > 10 ? 18.8 : 16.0;
  const circleRy = isWideHud ? (count > 10 ? 17.6 : 15.8) : count > 10 ? 19.8 : 17.2;

  const layout = useMemo(() => {
    return players.map((p, idx) => {
      const angleRad = (idx / players.length) * Math.PI * 2 - Math.PI / 2;
      const cos = Math.cos(angleRad);
      const sin = Math.sin(angleRad);

      const hx = cxCenter + cos * houseRx;
      const hy = cyCenter + sin * houseRy;
      const dx = cxCenter + cos * doorRx;
      const dy = cyCenter + sin * doorRy;
      const sx = cxCenter + cos * circleRx;
      const sy = cyCenter + sin * circleRy;

      return {
        player: p,
        idx,
        variant: idx % 5,
        angleDeg: (angleRad * 180) / Math.PI,
        sin,
        isBackView: sin > 0.25,
        hx,
        hy,
        dx,
        dy,
        sx,
        sy,
      };
    });
  }, [players, cxCenter, cyCenter, houseRx, houseRy, doorRx, doorRy, circleRx, circleRy]);

  const stagePositions = useMemo(() => {
    const map: Record<string, StagePlayerCoord> = {};
    for (const item of layout) {
      map[item.player.id] = {
        hx: item.hx,
        hy: item.hy,
        sx: item.sx,
        sy: item.sy,
      };
    }
    return map;
  }, [layout]);

  // 4 Wrought-Iron Plaza Street Lanterns on outer diagonal corners of the cobblestone circle
  const lanternCoords = useMemo(() => {
    const cx = cxCenter * 10;
    const cy = cyCenter * 7;
    const lrx = circleRx * 10 + 42;
    const lry = circleRy * 7 + 34;
    return [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75].map((ang) => ({
      x: cx + Math.cos(ang) * lrx,
      y: cy + Math.sin(ang) * lry,
    }));
  }, [cxCenter, cyCenter, circleRx, circleRy]);

  const cxSvg = cxCenter * 10;
  const cySvg = cyCenter * 7;
  const ringRxSvg = circleRx * 10 + 36;
  const ringRySvg = circleRy * 7 + 30;

  return (
    <div
      ref={stageRef}
      className={`relative w-full h-full min-h-[340px] sm:min-h-[430px] overflow-hidden select-none transition-colors duration-1000 ${
        isNight ? 'bg-[#131b2e]' : 'bg-[#3d5928]'
      } ${isWideHud ? 'rounded-none border-0' : 'rounded-lg border-2 border-[#3b2713] shadow-2xl'}`}
      data-testid="village-seats"
      data-day-night={isNight ? 'night' : 'day'}
    >
      {/* Layer 0: Hand-Painted 2D Illustrated Meadow Clearing Backdrop (Day & 1:1 Aligned Night) */}
      <img
        src="/assets/village-map-day.webp"
        alt=""
        draggable={false}
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
      />
      <img
        src="/assets/village-map-night.webp"
        alt=""
        draggable={false}
        aria-hidden="true"
        className={`absolute inset-0 w-full h-full object-cover pointer-events-none select-none transition-opacity duration-1000 ${
          isNight ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Layer 1: Cobblestone Radial Pathways, Concentric Town Square, Lanterns & Wooden Gallows */}
      <svg
        viewBox="0 0 1000 700"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none z-[2]"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`${uid}-plaza-stone`} cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor={isNight ? '#585c70' : '#dfcaa5'} />
            <stop offset="75%" stopColor={isNight ? '#44485c' : '#c9b086'} />
            <stop offset="100%" stopColor={isNight ? '#353848' : '#b2946a'} />
          </radialGradient>
          <radialGradient id={`${uid}-lantern-halo`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fde047" stopOpacity="0.68" />
            <stop offset="50%" stopColor="#f59e0b" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${uid}-gallows-spot`} cx="50%" cy="50%" r="55%">
            <stop
              offset="0%"
              stopColor={executionStage === 'drop' ? '#ef4444' : '#fde047'}
              stopOpacity="0.58"
            />
            <stop
              offset="62%"
              stopColor={executionStage === 'drop' ? '#991b1b' : '#f59e0b'}
              stopOpacity="0.24"
            />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Radial Cobblestone / Earth Walkways connecting every cottage to Plaza */}
        {layout.map((item) => {
          const x1 = item.hx * 10;
          const y1 = item.hy * 7;
          const mx1 = cxSvg + (x1 - cxSvg) * 0.62;
          const my1 = cySvg + (y1 - cySvg) * 0.62;
          const mx2 = cxSvg + (x1 - cxSvg) * 0.82;
          const my2 = cySvg + (y1 - cySvg) * 0.82;

          return (
            <g key={`path-${item.player.id}`}>
              <line
                x1={x1}
                y1={y1}
                x2={cxSvg}
                y2={cySvg}
                stroke={isNight ? '#2a2b3b' : '#806544'}
                strokeWidth="34"
                strokeLinecap="round"
                opacity="0.72"
              />
              <line
                x1={x1}
                y1={y1}
                x2={cxSvg}
                y2={cySvg}
                stroke={isNight ? '#45485c' : '#d8c29e'}
                strokeWidth="26"
                strokeLinecap="round"
                opacity="0.86"
              />
              {/* Accent stepping pebbles along walkway */}
              <ellipse
                cx={mx1}
                cy={my1}
                rx="6.5"
                ry="4"
                fill={isNight ? '#5b5e73' : '#bcae94'}
                stroke={isNight ? '#21222e' : '#634c30'}
                strokeWidth="1.2"
                opacity="0.85"
              />
              <ellipse
                cx={mx2}
                cy={my2}
                rx="5.5"
                ry="3.5"
                fill={isNight ? '#5b5e73' : '#c2b499'}
                stroke={isNight ? '#21222e' : '#634c30'}
                strokeWidth="1.2"
                opacity="0.8"
              />
            </g>
          );
        })}

        {/* Outer Stone Curb Rim of Town Square */}
        <ellipse
          cx={cxSvg}
          cy={cySvg}
          rx={ringRxSvg + 7}
          ry={ringRySvg + 6}
          fill={isNight ? '#262836' : '#786043'}
          stroke="#1b1208"
          strokeWidth="2.5"
          opacity="0.92"
        />

        {/* Cobblestone Ring Plaza */}
        <ellipse
          cx={cxSvg}
          cy={cySvg}
          rx={ringRxSvg}
          ry={ringRySvg}
          fill={`url(#${uid}-plaza-stone)`}
          stroke={isNight ? '#1f202c' : '#57422a'}
          strokeWidth="2.5"
        />

        {/* Cobblestone Joint Arcs + Radial Paver Dividers */}
        <ellipse
          cx={cxSvg}
          cy={cySvg}
          rx={ringRxSvg - 20}
          ry={ringRySvg - 16}
          fill="none"
          stroke={isNight ? '#303242' : '#947a57'}
          strokeWidth="2"
          strokeDasharray="16 10"
          opacity="0.7"
        />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((idx) => {
          const a = (idx / 8) * Math.PI * 2;
          return (
            <line
              key={`paver-${idx}`}
              x1={cxSvg + Math.cos(a) * 86}
              y1={cySvg + Math.sin(a) * 59}
              x2={cxSvg + Math.cos(a) * (ringRxSvg - 2)}
              y2={cySvg + Math.sin(a) * (ringRySvg - 2)}
              stroke={isNight ? '#2a2c3a' : '#8d7352'}
              strokeWidth="1.6"
              opacity="0.34"
            />
          );
        })}

        {/* Inner Dark Oak & Stone Stage Collar */}
        <ellipse
          cx={cxSvg}
          cy={cySvg}
          rx="84"
          ry="57"
          fill="#4a3724"
          stroke="#191007"
          strokeWidth="2.8"
        />

        {/* Weathered Wooden Plank Center Deck */}
        <ellipse
          cx={cxSvg}
          cy={cySvg}
          rx="76"
          ry="51"
          fill={isNight ? '#6e645c' : '#b8a088'}
          stroke="#2d1f12"
          strokeWidth="2.2"
        />
        <g stroke={isNight ? '#47403b' : '#7d6754'} strokeWidth="1.4" opacity="0.68">
          <line x1={cxSvg - 73} y1={cySvg - 15} x2={cxSvg + 73} y2={cySvg - 15} />
          <line x1={cxSvg - 76} y1={cySvg} x2={cxSvg + 76} y2={cySvg} />
          <line x1={cxSvg - 73} y1={cySvg + 15} x2={cxSvg + 73} y2={cySvg + 15} />
          <line x1={cxSvg - 48} y1={cySvg + 30} x2={cxSvg + 48} y2={cySvg + 30} />
        </g>

        {/* Center Trapdoor & Gallows Diagonal Shadow */}
        <rect
          x={cxSvg - 19}
          y={cySvg - 7}
          width="36"
          height="22"
          rx="2"
          fill={
            executingPlayer && executionStage === 'drop'
              ? '#180d07'
              : isNight
              ? '#574f48'
              : '#8a735c'
          }
          stroke="#2d1f12"
          strokeWidth="1.8"
        />
        <polygon
          points={`${cxSvg - 17},${cySvg + 14} ${cxSvg + 36},${cySvg - 4} ${cxSvg + 42},${cySvg + 6} ${cxSvg - 9},${cySvg + 21}`}
          fill="#1b120b"
          opacity="0.34"
        />

        {/* Gallows Execution Spotlight */}
        {executingPlayer && (
          <ellipse
            cx={cxSvg}
            cy={cySvg}
            rx="102"
            ry="68"
            fill={`url(#${uid}-gallows-spot)`}
          />
        )}

        {/* 2D Wooden Gallows */}
        <g transform={`translate(${cxSvg - 38}, ${cySvg - 38})`}>
          <polygon points="8,40 62,40 70,54 0,54" fill="#8b5c31" stroke="#1d130a" strokeWidth="2.2" />
          <polygon points="0,54 70,54 70,60 0,60" fill="#5e3a1a" stroke="#1d130a" strokeWidth="2" />
          <line x1="18" y1="40" x2="14" y2="54" stroke="#3d240f" strokeWidth="1.6" />
          <line x1="35" y1="40" x2="35" y2="54" stroke="#3d240f" strokeWidth="1.6" />
          <line x1="52" y1="40" x2="56" y2="54" stroke="#3d240f" strokeWidth="1.6" />
          <rect x="19" y="4" width="7" height="40" fill="#6f4622" stroke="#1d130a" strokeWidth="2" />
          <rect x="17" y="4" width="36" height="7" fill="#87552b" stroke="#1d130a" strokeWidth="2" />
          <polygon points="26,20 38,11 42,11 26,24" fill="#68411f" stroke="#1d130a" strokeWidth="1.5" />
          <line x1="46" y1="11" x2="46" y2="24" stroke="#e4c68e" strokeWidth="2.2" />
          <ellipse cx="46" cy="27" rx="3.2" ry="4.2" fill="none" stroke="#e4c68e" strokeWidth="2" />
        </g>

        {/* 4 Wrought-Iron Plaza Street Lanterns */}
        {lanternCoords.map((l, idx) => (
          <g key={`plaza-lantern-${idx}`} transform={`translate(${l.x}, ${l.y})`}>
            {isNight && (
              <circle
                cx="0"
                cy="-18"
                r="42"
                fill={`url(#${uid}-lantern-halo)`}
                className="animate-tos-window"
              />
            )}
            <ellipse cx="0" cy="4" rx="8" ry="3.2" fill="#171009" opacity="0.45" />
            <rect x="-2" y="-22" width="4" height="25" fill="#27272a" stroke="#09090b" strokeWidth="1.4" />
            <path d="M0 -22 H8" stroke="#27272a" strokeWidth="2.5" strokeLinecap="round" />
            <rect
              x="4"
              y="-19"
              width="7"
              height="9"
              rx="1.5"
              fill={isNight ? '#fde047' : '#cbd5e1'}
              stroke="#09090b"
              strokeWidth="1.4"
            />
          </g>
        ))}
      </svg>

      {/* Layer 2: Gentle Night Moonlight Edge Vignette + Animated Fireflies */}
      <div
        className={`absolute inset-0 pointer-events-none transition-opacity duration-1000 z-[4] ${
          isNight ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          background:
            'radial-gradient(circle at 52% 45%, rgba(15, 23, 52, 0.08) 40%, rgba(7, 11, 28, 0.56) 100%)',
        }}
        aria-hidden="true"
      />

      {isNight && (
        <div className="absolute inset-0 pointer-events-none z-[18]" aria-hidden="true">
          {NIGHT_FIREFLIES.map((ff, i) => (
            <span
              key={`ff-${i}`}
              style={{
                left: `${ff.x}%`,
                top: `${ff.y}%`,
                width: `${ff.size}px`,
                height: `${ff.size}px`,
                animationDelay: ff.delay,
              }}
              className="absolute rounded-full bg-amber-300 shadow-[0_0_8px_2px_rgba(253,224,71,0.85)] animate-firefly"
            />
          ))}
        </div>
      )}

      {/* Decorative Corner Houses Framing the Meadow Clearing */}
      {isWideHud &&
        players.length <= 10 &&
        AMBIENT_CORNER_HOUSES.map((ah, idx) => (
          <div
            key={`ambient-house-${idx}`}
            style={{ left: `${ah.x}%`, top: `${ah.y}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 z-[6] pointer-events-none opacity-95"
            aria-hidden="true"
          >
            <div className="w-[116px] h-[100px] md:w-[132px] md:h-[114px] lg:w-[154px] lg:h-[133px] xl:w-[172px] xl:h-[148px]">
              <VillageHouse2D variant={ah.variant} alive={true} isNight={isNight} />
            </div>
          </div>
        ))}

      {/* Layer 3: Interactive 2D Player Cottages */}
      {layout.map((item) => {
        const p = item.player;
        const houseClickable = Boolean(p.onActionClick && isNight);

        const houseSizeClass =
          count <= 8
            ? 'w-[96px] h-[82px] md:w-[112px] md:h-[96px] lg:w-[132px] lg:h-[114px] xl:w-[146px] xl:h-[126px]'
            : 'w-[84px] h-[72px] md:w-[96px] md:h-[82px] lg:w-[110px] lg:h-[95px]';

        const houseBody = (
          <div className="relative flex flex-col items-center">
            <div className={`${houseSizeClass} relative`}>
              <VillageHouse2D
                variant={item.variant}
                alive={p.alive}
                isNight={isNight}
                isSelected={p.isSelected}
              />
              {/* Seat Badge on Upper-Left Roof Corner */}
              <span className="absolute top-0 left-0 w-5 h-5 rounded-full bg-[#090d19]/92 border border-amber-400/70 text-[10px] font-retro font-bold text-amber-200 flex items-center justify-center shadow-md tabular-nums">
                {p.seatNumber}
              </span>
              {/* Role sticker on Upper-Right Roof Corner */}
              {p.badgeRole && (isNight || !p.alive) && (
                <span
                  data-testid={p.revealedRole ? `revealed-role-${p.username}` : undefined}
                  className="absolute top-0 right-0 w-6 h-6 rounded-md bg-[#090d19]/95 border border-amber-400/55 flex items-center justify-center shadow-md"
                >
                  <RoleIconSvg roleId={p.badgeRole} className="w-4 h-4" />
                </span>
              )}
            </div>

            {/* Owner Label: hidden on living cottages during Day so it never collides with the character nameplate */}
            {(isNight || !p.alive) && (
              <div
                className={`-mt-2 px-1.5 py-0.5 rounded-md bg-[#090d19]/75 backdrop-blur-[4px] border border-slate-500/20 text-[10px] font-semibold max-w-[118px] truncate shadow ${
                  !p.alive
                    ? 'line-through text-rose-300'
                    : p.isSelf
                    ? 'text-amber-300 border-amber-400/35'
                    : 'text-slate-100'
                }`}
              >
                {p.displayName}
              </div>
            )}

            {p.statusTag && (
              <span
                data-testid={p.statusTagTestId}
                className={`${isNight || !p.alive ? 'mt-0.5' : '-mt-2'} px-1.5 py-0.2 rounded-md bg-[#090d19]/88 border border-amber-400/40 text-[8px] font-retro text-amber-200 shadow`}
              >
                {p.statusTag}
              </span>
            )}
          </div>
        );

        return (
          <div
            key={`house-${p.id}`}
            data-testid={`seat-${p.username}`}
            style={{ left: `${item.hx}%`, top: `${item.hy}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 z-10"
          >
            {houseClickable ? (
              <button
                type="button"
                onClick={p.onActionClick}
                data-testid={p.actionButtonTestId}
                className="group cursor-pointer focus-visible:outline-2 focus-visible:outline-[#e4ac34] hover:scale-105 transition-transform"
              >
                {houseBody}
              </button>
            ) : p.onActionClick ? (
              <button
                type="button"
                onClick={p.onActionClick}
                className="cursor-pointer focus-visible:outline-2 focus-visible:outline-[#e4ac34] hover:scale-105 transition-transform"
              >
                {houseBody}
              </button>
            ) : (
              houseBody
            )}
          </div>
        );
      })}

      {/* Layer 4: Expressive Animated 2D Storybook RPG Characters */}
      {layout.map((item) => {
        const p = item.player;
        const isExecuting = Boolean(executingPlayerId && p.id === executingPlayerId);

        const targetX = isExecuting ? cxCenter + 0.8 : isNight ? item.dx : item.sx;
        const targetY = isExecuting ? cyCenter - 1.2 : isNight ? item.dy : item.sy;
        const visibleInSquare = !isExecuting && p.alive && !isNight;
        const dayClickable = Boolean(p.onActionClick && !isNight && !executingPlayer);
        const idleDelay = `${(item.idx % 5) * 320}ms`;
        const walkingActive = isExecuting ? executionStage === 'walking' : isWalking && p.alive;

        return (
          <div
            key={`char-${p.id}`}
            style={{
              left: `${targetX}%`,
              top: `${targetY}%`,
              opacity: isExecuting ? 1 : !p.alive ? 0 : isNight ? 0 : 1,
              transform: isExecuting
                ? 'translate(-50%, -50%) scale(1.12)'
                : isNight
                ? 'translate(-50%, -50%) scale(0.7)'
                : 'translate(-50%, -50%) scale(1)',
              transitionProperty: 'left, top, opacity, transform',
              transitionDuration: isExecuting
                ? '1350ms, 1350ms, 240ms, 400ms'
                : isNight
                ? '1400ms, 1400ms, 500ms, 600ms'
                : '1400ms, 1400ms, 400ms, 600ms',
              transitionTimingFunction: 'cubic-bezier(0.42, 0, 0.25, 1)',
              transitionDelay: isExecuting
                ? '0ms, 0ms, 0ms, 0ms'
                : isNight
                ? '0ms, 0ms, 900ms, 700ms'
                : '0ms, 0ms, 0ms, 0ms',
              pointerEvents: visibleInSquare ? 'auto' : 'none',
            }}
            className={`absolute ${
              isExecuting ? 'z-30' : p.speechText || p.reactionEmoji ? 'z-[26]' : 'z-20'
            } flex flex-col items-center ${walkingActive ? 'animate-tos-walk' : ''}`}
          >
            {/* Unclipped Comic Parchment Speech Bubble / Emoji Reaction */}
            {!isExecuting && (p.speechText || p.reactionEmoji) && (
              <div
                className={`absolute z-30 pointer-events-none ${
                  item.sin < -0.55
                    ? 'bottom-[96%] left-[72%]'
                    : 'bottom-full mb-1 left-1/2 -translate-x-1/2'
                }`}
              >
                <div className="animate-tos-bubble relative px-2.5 py-1 rounded-md bg-[#faf2dc] border-2 border-[#3b2713] text-[#1f140a] text-[10px] font-bold whitespace-normal leading-tight text-center min-w-[110px] max-w-[210px] shadow-md">
                  {p.reactionEmoji ? `${p.reactionEmoji} ` : ''}
                  {p.speechText || ''}
                  <span
                    className={`absolute -bottom-1.5 w-2.5 h-2.5 rotate-45 bg-[#faf2dc] border-r-2 border-b-2 border-[#3b2713] ${
                      item.sin < -0.55 ? 'left-3' : 'left-1/2 -translate-x-1/2'
                    }`}
                  />
                </div>
              </div>
            )}

            {/* Pure Black-Outlined Overhead Character Name */}
            <div className="flex items-center gap-1 mb-0.5 pointer-events-none whitespace-nowrap">
              {p.mayorRevealed && <Crown className="w-3 h-3 text-amber-300 shrink-0" />}
              {p.isTeammate && <RoleIconSvg roleId="werewolf" className="w-3.5 h-3.5 shrink-0" />}
              {p.isLover && <Heart className="w-3 h-3 text-pink-400 fill-pink-400 shrink-0" />}
              <span
                className={`text-[10px] sm:text-[11px] font-extrabold tos-outline-sm ${
                  isExecuting
                    ? 'text-[#ff7878]'
                    : p.isSelf
                    ? 'text-[#ffe14d]'
                    : 'text-[#ffffff]'
                }`}
              >
                {p.displayName}
              </span>
            </div>

            {dayClickable ? (
              <button
                type="button"
                onClick={p.onActionClick}
                data-testid={p.actionButtonTestId}
                className="relative w-14 h-[68px] md:w-16 md:h-[78px] lg:w-[74px] lg:h-[90px] cursor-pointer hover:scale-110 transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-[#e4ac34]"
                title={p.displayName}
              >
                <TownCharacter2D
                  avatarId={p.avatarId}
                  username={p.username}
                  seatNumber={p.seatNumber}
                  facingCenterAngleDeg={item.angleDeg}
                  isBackView={item.isBackView}
                  isSelected={p.isSelected}
                  isNight={isNight}
                  isWalking={walkingActive}
                  idleBreath={!isWalking && p.alive}
                  idleDelay={idleDelay}
                />
                {p.badgeRole && (
                  <span
                    data-testid={p.revealedRole ? `revealed-role-${p.username}` : undefined}
                    className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded bg-[#1f160f]/95 border border-amber-300/80 flex items-center justify-center shadow"
                  >
                    <RoleIconSvg roleId={p.badgeRole} className="w-3.5 h-3.5" />
                  </span>
                )}
              </button>
            ) : (
              <div
                className={`relative w-14 h-[68px] md:w-16 md:h-[78px] lg:w-[74px] lg:h-[90px] ${
                  isExecuting && executionStage === 'drop' ? 'animate-execution-drop' : ''
                }`}
              >
                <TownCharacter2D
                  avatarId={p.avatarId}
                  username={p.username}
                  seatNumber={p.seatNumber}
                  facingCenterAngleDeg={item.angleDeg}
                  isBackView={isExecuting ? false : item.isBackView}
                  isSelected={p.isSelected}
                  isNight={isExecuting ? false : isNight}
                  isWalking={walkingActive}
                  idleBreath={isExecuting ? false : !isWalking && p.alive}
                  idleDelay={idleDelay}
                />
                {p.badgeRole && (
                  <span
                    data-testid={p.revealedRole ? `revealed-role-${p.username}` : undefined}
                    className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded bg-[#1f160f]/95 border border-amber-300/80 flex items-center justify-center shadow"
                  >
                    <RoleIconSvg roleId={p.badgeRole} className="w-3.5 h-3.5" />
                  </span>
                )}
              </div>
            )}

            {/* Vote counter pill under sprite during VOTING */}
            {showVoteStats && !isExecuting && p.alive && (
              <div className="mt-0.5 px-1.5 py-0.5 rounded bg-rose-950/90 border border-amber-300/75 text-[9px] font-mono font-black text-white shadow inline-flex items-center gap-0.5">
                {p.hasSubmittedVote ? '✓ ' : ''}
                <Scale className="w-2.5 h-2.5 text-amber-200" />
                <span>{p.voteCount ?? 0}</span>
              </div>
            )}

            {!isExecuting && !p.connected && (
              <span className="text-[8px] font-bold px-1 rounded bg-amber-500 text-slate-950">
                ...
              </span>
            )}
          </div>
        );
      })}

      {/* Rising Translucent Ghost Spirit on Gallows Drop */}
      {executingPlayer && executionStage === 'drop' && (
        <div
          style={{ left: `${cxCenter + 0.8}%`, top: `${cyCenter - 4}%` }}
          className="absolute z-30 pointer-events-none animate-ghost-ascend"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 16 18"
            shapeRendering="crispEdges"
            className="w-11 h-12 pixel-art drop-shadow-[0_0_10px_rgba(186,230,253,0.9)]"
          >
            <rect x="5" y="1" width="6" height="1" fill="#e0f2fe" />
            <rect x="3" y="2" width="10" height="2" fill="#f0f9ff" />
            <rect x="2" y="4" width="12" height="10" fill="#e0f2fe" />
            <rect x="3" y="14" width="2" height="2" fill="#bae6fd" />
            <rect x="7" y="14" width="2" height="3" fill="#bae6fd" />
            <rect x="11" y="14" width="2" height="2" fill="#bae6fd" />
            <rect x="5" y="6" width="2" height="3" fill="#0f172a" />
            <rect x="9" y="6" width="2" height="3" fill="#0f172a" />
            <rect x="7" y="10" width="2" height="2" fill="#334155" />
          </svg>
        </div>
      )}

      {/* Layer 5: Role Ability Visual Effects Overlay */}
      <RoleAbilityEffectLayer
        effect={abilityEffect ?? null}
        positions={stagePositions}
        isNight={isNight}
        suppressBanner={Boolean(executingPlayer)}
      />

      {/* Top-Center Execution Banner or Day/Night Transition Banner */}
      {executingPlayer ? (
        <div
          className="absolute top-3 left-1/2 -translate-x-1/2 z-30 px-4 py-1.5 rounded-full hud-surface-gold text-amber-200 text-xs font-bold pointer-events-none whitespace-nowrap inline-flex items-center gap-1.5"
          data-testid="execution-walk-banner"
        >
          <Scale className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span>
            {executionStage === 'drop'
              ? lang === 'vi'
                ? `${executingPlayer.displayName} đã bị treo cổ tại quảng trường!`
                : `${executingPlayer.displayName} was executed at the gallows!`
              : lang === 'vi'
              ? `${executingPlayer.displayName} đang bước lên giá treo cổ...`
              : `${executingPlayer.displayName} approaches the gallows...`}
          </span>
        </div>
      ) : (
        !abilityEffect &&
        isWalking && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 px-4 py-1.5 rounded-full hud-surface-gold text-amber-100 text-[11px] font-semibold pointer-events-none inline-flex items-center gap-1.5 whitespace-nowrap">
            {phase === 'NIGHT' ? (
              <>
                <Moon className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                <span>
                  {lang === 'vi'
                    ? 'Đêm buông xuống — dân làng trở về nhà...'
                    : 'Night falls — villagers return home...'}
                </span>
              </>
            ) : (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>
                  {lang === 'vi'
                    ? 'Bình minh ló dạng — dân làng ra quảng trường!'
                    : 'Dawn breaks — villagers gather in the plaza!'}
                </span>
              </>
            )}
          </div>
        )
      )}
    </div>
  );
};
