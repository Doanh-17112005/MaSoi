import React from 'react';
import { RACING_MAPS } from '@shared/catalog';
import type { GraphicsQuality, PlayerPublicState } from '@shared/types';
import { CarSprite } from './CarSprite';

interface RacingTrackProps {
  mapId: string;
  players: PlayerPublicState[];
  currentUserId?: string;
  isRacing: boolean;
  countdownSeconds: number | null;
  graphicsQuality: GraphicsQuality;
}

export const RacingTrack: React.FC<RacingTrackProps> = ({
  mapId,
  players,
  currentUserId,
  isRacing,
  countdownSeconds,
  graphicsQuality,
}) => {
  const map = RACING_MAPS.find((m) => m.id === mapId) ?? RACING_MAPS[0];
  const animateRoad = isRacing && graphicsQuality !== 'low';
  const showAmbient = graphicsQuality === 'high';

  return (
    <div
      className="relative rounded-2xl overflow-hidden border border-slate-700/80 shadow-2xl"
      style={{ background: map.skyGradient }}
      data-testid="racing-track"
    >
      {showAmbient && (
        <div
          className="absolute inset-0 pointer-events-none opacity-25"
          style={{
            backgroundImage:
              map.ambientEffect === 'snow'
                ? 'radial-gradient(#ffffff 1px, transparent 1px)'
                : map.ambientEffect === 'stars'
                ? 'radial-gradient(#c4b5fd 1px, transparent 1px)'
                : 'linear-gradient(115deg, transparent 45%, rgba(56,189,248,0.18) 50%, transparent 55%)',
            backgroundSize: map.ambientEffect === 'snow' || map.ambientEffect === 'stars' ? '28px 28px' : '120px 120px',
          }}
          aria-hidden="true"
        />
      )}
      {/* Map Header */}
      <div className="flex items-center justify-between px-4 py-2 bg-slate-950/60 backdrop-blur-sm border-b border-white/10 text-xs">
        <div className="flex items-center gap-2">
          <span
            className="w-2.5 h-2.5 rounded-full"
            style={{ backgroundColor: map.accentColor }}
          />
          <span className="font-bold tracking-wide uppercase text-slate-200">
            {map.name}
          </span>
          <span className="text-slate-400 hidden sm:inline">— {map.subtitle}</span>
        </div>
        <span className="text-slate-400 font-mono">
          {players.length} {players.length === 1 ? 'Racer' : 'Racers'}
        </span>
      </div>

      {/* Countdown Overlay */}
      {countdownSeconds !== null && countdownSeconds > 0 && (
        <div
          className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs"
          data-testid="countdown-overlay"
        >
          <div className="text-center">
            <div className="text-7xl font-black text-orange-400 drop-shadow-[0_0_24px_rgba(249,115,22,0.7)]">
              {countdownSeconds}
            </div>
            <div className="text-sm uppercase tracking-widest text-sky-300 font-semibold mt-2">
              Get Ready
            </div>
          </div>
        </div>
      )}

      {/* Lanes */}
      <div
        className="relative py-3 px-4 space-y-2"
        style={{ backgroundColor: map.roadColor }}
      >
        {/* Start & Finish Lines */}
        <div
          className="absolute top-0 bottom-0 left-12 w-1 bg-white/30 pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute top-0 bottom-0 right-10 w-3 pointer-events-none opacity-80"
          style={{
            backgroundImage:
              'repeating-conic-gradient(#fff 0% 25%, #0f172a 0% 50%)',
            backgroundSize: '12px 12px',
          }}
          aria-hidden="true"
        />

        {players.map((p, idx) => {
          const isMe = p.id === currentUserId;
          const clampedProgress = Math.max(0, Math.min(100, p.progress));
          return (
            <div
              key={p.id}
              data-testid={`lane-${p.username}`}
              className={`relative h-16 rounded-xl border px-3 flex items-center ${
                isMe
                  ? 'border-sky-500/60 bg-slate-900/75'
                  : 'border-slate-700/60 bg-slate-900/50'
              }`}
            >
              {/* Dashed Lane Center Line */}
              <div
                className={`absolute inset-x-0 top-1/2 -translate-y-1/2 h-0.5 opacity-25 pointer-events-none ${
                  animateRoad ? 'animate-road' : ''
                }`}
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(90deg, #e2e8f0 0 24px, transparent 24px 48px)',
                  backgroundSize: '48px 2px',
                }}
              />

              {/* Lane Label */}
              <div className="z-10 flex items-center gap-2 min-w-[115px] text-xs">
                <span className="w-5 h-5 rounded bg-slate-800 text-slate-300 font-mono flex items-center justify-center">
                  {p.rank ? `#${p.rank}` : idx + 1}
                </span>
                <div>
                  <div className="font-semibold text-slate-100 truncate max-w-[85px]">
                    {p.username}
                    {isMe && <span className="text-sky-400 ml-1">(You)</span>}
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono">
                    {p.wpm} WPM · {p.accuracy}%
                  </div>
                </div>
              </div>

              {/* Track Progress Area */}
              <div className="relative flex-1 h-full mx-3">
                <div
                  className="absolute top-1/2 -translate-y-1/2 transition-all duration-150 ease-linear"
                  style={{
                    left: `calc(${clampedProgress}% - ${clampedProgress * 0.45}px)`,
                  }}
                >
                  <div className="flex flex-col items-center">
                    {p.nitroActive && graphicsQuality !== 'low' && (
                      <span className="text-[10px] font-bold px-1.5 rounded bg-orange-500/90 text-white mb-0.5">
                        NITRO
                      </span>
                    )}
                    <CarSprite
                      customization={p.vehicle}
                      nitroActive={p.nitroActive}
                      size="sm"
                    />
                  </div>
                </div>
              </div>

              {/* Progress % */}
              <div
                className="z-10 w-16 text-right font-mono text-xs font-bold text-sky-300"
                data-testid={`lane-progress-${p.username}`}
              >
                {p.finished ? (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                    #{p.rank ?? 1} FIN
                  </span>
                ) : (
                  `${Math.round(clampedProgress)}%`
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
