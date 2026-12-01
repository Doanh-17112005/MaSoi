import React from 'react';
import { VEHICLES } from '@shared/catalog';
import type { VehicleCustomization } from '@shared/types';

interface CarSpriteProps {
  customization: VehicleCustomization;
  nitroActive?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const CarSprite: React.FC<CarSpriteProps> = ({
  customization,
  nitroActive = false,
  size = 'md',
}) => {
  const def = VEHICLES.find((v) => v.id === customization.vehicleId) ?? VEHICLES[0];
  const style = def.chassisStyle;
  const color = customization.bodyColor || def.defaultColor;

  const dims =
    size === 'sm' ? 'w-16 h-8' : size === 'lg' ? 'w-44 h-22' : 'w-24 h-12';

  const wheelStroke =
    customization.wheelStyle === 'neon-rims'
      ? '#22d3ee'
      : customization.wheelStyle === 'chrome-5'
      ? '#e2e8f0'
      : customization.wheelStyle === 'carbon-turbo'
      ? '#94a3b8'
      : '#64748b';

  const flameColor =
    customization.effectId === 'plasma-trail'
      ? '#e879f9'
      : customization.effectId === 'starlight'
      ? '#fde047'
      : customization.effectId === 'blue-flame'
      ? '#38bdf8'
      : '#fb923c';

  const underglowColor =
    customization.underglow === 'sky'
      ? 'rgba(56,189,248,0.55)'
      : customization.underglow === 'orange'
      ? 'rgba(249,115,22,0.55)'
      : customization.underglow === 'emerald'
      ? 'rgba(16,185,129,0.55)'
      : customization.underglow === 'purple'
      ? 'rgba(168,85,247,0.55)'
      : null;

  return (
    <div className={`relative inline-flex items-center select-none ${dims}`}>
      {underglowColor && (
        <div
          className="absolute bottom-0 left-2 right-2 h-2 rounded-full blur-xs pointer-events-none"
          style={{ backgroundColor: underglowColor }}
        />
      )}
      {nitroActive && (
        <svg
          viewBox="0 0 36 20"
          className="absolute -left-5 w-7 h-5 animate-pulse pointer-events-none"
        >
          <polygon points="36,4 10,10 36,16" fill={flameColor} opacity="0.9" />
          <polygon points="36,7 18,10 36,13" fill="#ffffff" opacity="0.85" />
        </svg>
      )}
      <svg viewBox="0 0 120 56" className="w-full h-full drop-shadow-md">
        {/* Chassis silhouette by style */}
        {style === 'hatch' && (
          <path
            d="M12,38 L16,22 L38,14 L74,14 L96,25 L108,30 L108,40 L12,40 Z"
            fill={color}
            stroke="#0f172a"
            strokeWidth="2"
          />
        )}
        {style === 'coupe' && (
          <path
            d="M10,38 L18,24 L42,15 L76,15 L100,26 L112,32 L110,40 L10,40 Z"
            fill={color}
            stroke="#0f172a"
            strokeWidth="2"
          />
        )}
        {style === 'muscle' && (
          <path
            d="M8,39 L12,24 L36,16 L72,16 L84,23 L112,24 L114,40 L8,40 Z"
            fill={color}
            stroke="#0f172a"
            strokeWidth="2"
          />
        )}
        {style === 'wedge' && (
          <path
            d="M8,39 L14,22 L20,16 L32,22 L56,14 L84,18 L114,32 L112,40 L8,40 Z"
            fill={color}
            stroke="#0f172a"
            strokeWidth="2"
          />
        )}
        {style === 'aero' && (
          <path
            d="M6,39 L14,19 L28,22 L52,13 L86,16 L115,31 L113,40 L6,40 Z"
            fill={color}
            stroke="#0f172a"
            strokeWidth="2"
          />
        )}
        {style === 'cyber' && (
          <path
            d="M6,38 L22,18 L58,12 L94,20 L116,33 L108,41 L12,41 Z"
            fill={color}
            stroke="#22d3ee"
            strokeWidth="2"
          />
        )}

        {/* Racing stripes */}
        {customization.stripeStyle === 'twin-center' && (
          <rect x="24" y="29" width="76" height="4" fill="#ffffff" opacity="0.85" rx="1" />
        )}
        {customization.stripeStyle === 'side-blade' && (
          <polygon points="22,34 88,28 96,35 20,37" fill="#f8fafc" opacity="0.85" />
        )}
        {customization.stripeStyle === 'hood-chevron' && (
          <polygon points="74,24 102,31 94,35 70,29" fill="#fbbf24" opacity="0.9" />
        )}

        {/* Windshield & Windows */}
        <polygon points="40,17 72,17 88,26 36,26" fill="#0f172a" opacity="0.85" />
        <polygon points="43,19 56,19 56,25 39,25" fill="#38bdf8" opacity="0.35" />

        {/* Decals */}
        {customization.decalId === 'number-01' && (
          <text x="52" y="36" fontSize="9" fontWeight="bold" fill="#ffffff">
            01
          </text>
        )}
        {customization.decalId === 'lightning' && (
          <polygon points="56,27 50,33 55,33 52,39 61,32 56,32" fill="#fde047" />
        )}
        {customization.decalId === 'cyber-grid' && (
          <path d="M40,30 L76,30 M44,34 L72,34" stroke="#22d3ee" strokeWidth="1.5" />
        )}

        {/* Spoiler */}
        {customization.spoiler === 'lip' && (
          <polygon points="8,26 18,22 18,28 8,28" fill="#0f172a" stroke={color} strokeWidth="1" />
        )}
        {customization.spoiler === 'gt-wing' && (
          <g>
            <rect x="11" y="18" width="3" height="8" fill="#0f172a" />
            <polygon points="4,15 22,17 20,20 4,19" fill="#0f172a" stroke="#38bdf8" strokeWidth="1" />
          </g>
        )}

        {/* Body kit splitter/skirts */}
        {customization.bodyKit === 'street' && (
          <rect x="18" y="39" width="88" height="3" fill="#0f172a" rx="1" />
        )}
        {customization.bodyKit === 'gt-wide' && (
          <path d="M8,40 L114,40 L116,43 L6,43 Z" fill="#0f172a" stroke={color} strokeWidth="1" />
        )}

        {/* Headlight & Taillight */}
        <rect x="106" y="30" width="6" height="4" rx="1" fill="#fef08a" />
        <rect x="10" y="29" width="4" height="5" rx="1" fill="#ef4444" />

        {/* Wheels */}
        <circle cx="30" cy="41" r="9" fill="#09090b" stroke={wheelStroke} strokeWidth="2.5" />
        <circle cx="30" cy="41" r="3" fill={wheelStroke} />
        <circle cx="88" cy="41" r="9" fill="#09090b" stroke={wheelStroke} strokeWidth="2.5" />
        <circle cx="88" cy="41" r="3" fill={wheelStroke} />
      </svg>
    </div>
  );
};
