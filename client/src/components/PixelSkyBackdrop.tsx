import React from 'react';
import { SKY_SCENES } from '../lib/clientPrefs';

interface PixelSkyBackdropProps {
  skyIndex: number;
  className?: string;
  dimmed?: boolean;
}

const ATMOSPHERIC_FIREFLIES = [
  { x: 14, y: 68, size: 4, delay: '0s', tone: 'gold' },
  { x: 22, y: 54, size: 3, delay: '0.6s', tone: 'violet' },
  { x: 28, y: 76, size: 5, delay: '1.3s', tone: 'gold' },
  { x: 35, y: 42, size: 3, delay: '1.9s', tone: 'silver' },
  { x: 46, y: 82, size: 4, delay: '0.4s', tone: 'gold' },
  { x: 58, y: 38, size: 3, delay: '1.1s', tone: 'silver' },
  { x: 67, y: 74, size: 4, delay: '1.7s', tone: 'gold' },
  { x: 75, y: 48, size: 3, delay: '0.8s', tone: 'violet' },
  { x: 83, y: 64, size: 5, delay: '2.2s', tone: 'gold' },
  { x: 89, y: 78, size: 4, delay: '0.2s', tone: 'gold' },
  { x: 19, y: 31, size: 3, delay: '1.5s', tone: 'silver' },
  { x: 72, y: 26, size: 3, delay: '2.5s', tone: 'silver' },
];

export const PixelSkyBackdrop: React.FC<PixelSkyBackdropProps> = ({
  skyIndex,
  className = '',
  dimmed = false,
}) => {
  const scene =
    SKY_SCENES[((skyIndex % SKY_SCENES.length) + SKY_SCENES.length) % SKY_SCENES.length];

  const atmosphericTint =
    scene.index === 0
      ? 'linear-gradient(180deg, rgba(120, 65, 35, 0.28) 0%, rgba(28, 22, 42, 0.48) 100%)'
      : scene.index === 1
      ? 'linear-gradient(180deg, rgba(24, 62, 118, 0.22) 0%, rgba(11, 22, 46, 0.45) 100%)'
      : scene.index === 2
      ? 'linear-gradient(180deg, rgba(140, 32, 48, 0.34) 0%, rgba(16, 12, 28, 0.56) 100%)'
      : scene.index === 3
      ? 'linear-gradient(180deg, rgba(76, 29, 149, 0.34) 0%, rgba(9, 13, 28, 0.58) 100%)'
      : scene.index === 4
      ? 'radial-gradient(circle at 60% 28%, rgba(220, 38, 38, 0.42) 0%, rgba(69, 10, 10, 0.48) 42%, rgba(7, 9, 20, 0.72) 100%)'
      : scene.index === 6
      ? 'radial-gradient(ellipse at 54% 18%, rgba(16, 185, 129, 0.34) 0%, rgba(6, 78, 59, 0.25) 45%, rgba(7, 11, 20, 0.64) 100%)'
      : scene.index === 7
      ? 'linear-gradient(180deg, rgba(51, 65, 85, 0.38) 0%, rgba(15, 23, 42, 0.65) 100%)'
      : 'radial-gradient(circle at 58% 28%, rgba(129, 140, 248, 0.16) 0%, rgba(7, 11, 20, 0.48) 68%, rgba(5, 8, 16, 0.78) 100%)';

  return (
    <div
      className={`relative w-full h-full overflow-hidden bg-[#070b14] ${className}`}
      aria-hidden="true"
    >
      {/* Full-Bleed Painterly Moonlit Forest Artwork */}
      <img
        src="/assets/werewolf-forest-bg.png"
        alt=""
        draggable={false}
        className="absolute inset-0 w-full h-full object-cover object-center select-none pointer-events-none"
      />

      {/* Per-Scene Atmospheric Color Grading */}
      <div
        className="absolute inset-0 pointer-events-none transition-all duration-700"
        style={{ background: atmosphericTint }}
      />

      {/* Blood Moon Corona Highlight */}
      {scene.index === 4 && (
        <div
          className="absolute inset-0 pointer-events-none mix-blend-screen opacity-75"
          style={{
            background:
              'radial-gradient(circle at 59.5% 23%, rgba(239, 68, 68, 0.65) 0%, rgba(239, 68, 68, 0.18) 18%, transparent 45%)',
          }}
        />
      )}

      {/* Emerald Northern Lights Veil */}
      {scene.hasAurora && (
        <div
          className="absolute inset-x-0 top-0 h-1/2 pointer-events-none opacity-60 animate-moon"
          style={{
            background:
              'linear-gradient(125deg, transparent 10%, rgba(52, 211, 153, 0.24) 38%, rgba(167, 139, 250, 0.22) 64%, transparent 90%)',
          }}
        />
      )}

      {/* Edge Focus Vignette for High-Contrast Foreground Cards */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(7, 11, 20, 0.14) 28%, rgba(4, 7, 15, 0.74) 100%)',
        }}
      />

      {/* Ambient Firefly & Moonlight Motes */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {ATMOSPHERIC_FIREFLIES.map((ff, idx) => (
          <span
            key={idx}
            style={{
              left: `${ff.x}%`,
              top: `${ff.y}%`,
              width: `${ff.size}px`,
              height: `${ff.size}px`,
              animationDelay: ff.delay,
              backgroundColor:
                ff.tone === 'gold'
                  ? '#fde047'
                  : ff.tone === 'violet'
                  ? '#c4b5fd'
                  : '#e0f2fe',
              boxShadow:
                ff.tone === 'gold'
                  ? '0 0 10px 2px rgba(253, 224, 71, 0.8)'
                  : ff.tone === 'violet'
                  ? '0 0 10px 2px rgba(167, 139, 250, 0.75)'
                  : '0 0 8px 1px rgba(224, 242, 254, 0.65)',
            }}
            className="absolute rounded-full animate-firefly opacity-75"
          />
        ))}
      </div>

      {dimmed && <div className="absolute inset-0 bg-[#050811]/45 pointer-events-none" />}
    </div>
  );
};
