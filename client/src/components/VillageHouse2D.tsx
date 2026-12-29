import React, { useId } from 'react';

export interface VillageHouse2DProps {
  variant: number;
  alive: boolean;
  isNight: boolean;
  isSelected?: boolean;
}

interface CottagePalette {
  roofMain: string;
  roofDark: string;
  roofHighlight: string;
  wallMain: string;
  wallShade: string;
  timber: string;
  thatch: boolean;
  turret: boolean;
  hasLogBeam: boolean;
  flowerColor: string;
}

const COTTAGE_STYLES: CottagePalette[] = [
  // 0: Terracotta Shingled Half-Timbered Cottage
  {
    roofMain: '#b84b29',
    roofDark: '#7f2c14',
    roofHighlight: '#dc744d',
    wallMain: '#f2e4cc',
    wallShade: '#d3bd9a',
    timber: '#4a2e16',
    thatch: false,
    turret: false,
    hasLogBeam: true,
    flowerColor: '#ef4444',
  },
  // 1: Golden Thatched Storybook Cottage
  {
    roofMain: '#cf9e36',
    roofDark: '#996f1a',
    roofHighlight: '#ecc65c',
    wallMain: '#ead8b8',
    wallShade: '#c6af88',
    timber: '#593b1d',
    thatch: true,
    turret: false,
    hasLogBeam: false,
    flowerColor: '#f59e0b',
  },
  // 2: Slate-Roofed Stone Manor
  {
    roofMain: '#4d5c6e',
    roofDark: '#303b48',
    roofHighlight: '#72859c',
    wallMain: '#e2e6ea',
    wallShade: '#b8c2cc',
    timber: '#2e343d',
    thatch: false,
    turret: false,
    hasLogBeam: false,
    flowerColor: '#60a5fa',
  },
  // 3: Wine-Red Timber Farmhouse / Tavern
  {
    roofMain: '#942e28',
    roofDark: '#611915',
    roofHighlight: '#bf4c45',
    wallMain: '#eedcc0',
    wallShade: '#c9b08a',
    timber: '#3d2412',
    thatch: false,
    turret: false,
    hasLogBeam: true,
    flowerColor: '#fb7185',
  },
  // 4: Ochre Alchemist Cottage with Cylindrical Stone Tower
  {
    roofMain: '#b87b2d',
    roofDark: '#825216',
    roofHighlight: '#dc9d48',
    wallMain: '#ecdcc0',
    wallShade: '#c9b48f',
    timber: '#472d16',
    thatch: true,
    turret: true,
    hasLogBeam: false,
    flowerColor: '#c084fc',
  },
];

const INK = '#1d1209';

export const VillageHouse2D: React.FC<VillageHouse2DProps> = ({
  variant,
  alive,
  isNight,
  isSelected = false,
}) => {
  const rawUid = useId().replace(/:/g, '');
  const uid = `hs2d-${rawUid}`;
  const st = COTTAGE_STYLES[((variant % COTTAGE_STYLES.length) + COTTAGE_STYLES.length) % COTTAGE_STYLES.length];

  const winGlow = !alive ? '#1e242b' : isNight ? '#fde047' : '#35485e';
  const winRim = !alive ? '#2b323b' : isNight ? '#fbbf24' : '#526b87';

  return (
    <svg
      viewBox="0 0 220 190"
      className="w-full h-full overflow-visible drop-shadow-[0_10px_10px_rgba(0,0,0,0.48)]"
      aria-hidden="true"
    >
      <defs>
        {/* Blended mossy lawn pad with feathered transparent edge (replaces neon-green diamond) */}
        <radialGradient id={`${uid}-turf`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={isNight ? '#1b2e26' : '#4a7a34'} stopOpacity="0.82" />
          <stop offset="72%" stopColor={isNight ? '#14231d' : '#3d692a'} stopOpacity="0.58" />
          <stop offset="100%" stopColor={isNight ? '#14231d' : '#3d692a'} stopOpacity="0" />
        </radialGradient>

        <radialGradient id={`${uid}-lantern`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fde047" stopOpacity="0.72" />
          <stop offset="55%" stopColor="#f59e0b" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
        </radialGradient>

        <linearGradient id={`${uid}-roof-top`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={st.roofHighlight} />
          <stop offset="55%" stopColor={st.roofMain} />
          <stop offset="100%" stopColor={st.roofDark} />
        </linearGradient>

        <linearGradient id={`${uid}-roof-left`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={st.roofMain} />
          <stop offset="100%" stopColor={st.roofDark} />
        </linearGradient>
      </defs>

      {/* Selection Ring on Yard Ground */}
      {isSelected && (
        <ellipse
          cx="110"
          cy="134"
          rx="90"
          ry="34"
          fill="rgba(255, 59, 127, 0.2)"
          stroke="#ffe14d"
          strokeWidth="4.5"
        />
      )}

      {/* Organic Blent Garden Meadow Plot (Melts smoothly into 2D map grass) */}
      <ellipse cx="110" cy="134" rx="94" ry="42" fill={`url(#${uid}-turf)`} />

      {/* Warm Night Lantern Spill onto Cobblestone Porch & Turf */}
      {alive && isNight && (
        <g className="animate-tos-window">
          <ellipse cx="78" cy="144" rx="44" ry="22" fill={`url(#${uid}-lantern)`} />
          <ellipse cx="144" cy="130" rx="38" ry="20" fill={`url(#${uid}-lantern)`} />
        </g>
      )}

      {/* Flagstone Stepping Path from Door */}
      <g fill={isNight ? '#585c6b' : '#bcae95'} stroke={INK} strokeWidth="1.3">
        <ellipse cx="74" cy="147" rx="10" ry="4.8" />
        <ellipse cx="64" cy="158" rx="9" ry="4.2" />
        <ellipse cx="53" cy="168" rx="7.5" ry="3.5" />
      </g>

      {/* Building Drop Shadow */}
      <ellipse cx="112" cy="132" rx="68" ry="24" fill="#0d0804" opacity={isNight ? 0.56 : 0.34} />

      {/* Optional Cylindrical Stone Tower on Variant 4 */}
      {st.turret && (
        <g>
          <path d="M148 80 V128 Q163 135 176 125 V80 Z" fill="#a29e96" stroke={INK} strokeWidth="2.2" />
          <path d="M150 96 H175 M149 112 H175" stroke={INK} strokeWidth="1.1" opacity="0.32" />
          <polygon points="143,82 162,46 181,82" fill={st.roofDark} stroke={INK} strokeWidth="2.2" />
          <polygon points="162,46 181,82 162,82" fill={st.roofMain} opacity="0.65" />
          <rect x="158" y="90" width="8" height="14" rx="4" fill={winGlow} stroke={INK} strokeWidth="1.6" />
        </g>
      )}

      {/* Stone Chimney + Rising Cozy Smoke in Daytime */}
      <g>
        {alive && !isNight && (
          <g fill="#e7e5e4" opacity="0.62" className="animate-smoke-rise">
            <circle cx="140" cy="22" r="5" />
            <circle cx="145" cy="13" r="6.5" opacity="0.7" />
            <circle cx="139" cy="5" r="7.5" opacity="0.45" />
          </g>
        )}
        <polygon points="130,27 149,27 149,70 130,78" fill="#8b9199" stroke={INK} strokeWidth="2.2" />
        <path d="M131 40 H148 M131 53 H148" stroke={INK} strokeWidth="1.1" opacity="0.35" />
        <rect x="127" y="23" width="25" height="6.5" rx="1.5" fill="#646b75" stroke={INK} strokeWidth="2" />
      </g>

      {/* Main Isometric Walls (Stone Plinth Base + Stucco Upper + Half-Timber Beams) */}
      <g opacity={alive ? 1 : 0.72}>
        {/* Left Front Facade */}
        <polygon points="48,78 110,110 110,152 48,120" fill={st.wallMain} stroke={INK} strokeWidth="2.4" />
        {/* Stone Plinth along bottom of left wall */}
        <polygon points="48,111 110,143 110,152 48,120" fill="#8a8275" stroke={INK} strokeWidth="1.6" />

        {/* Right Side Facade (Shaded) */}
        <polygon points="110,110 172,78 172,120 110,152" fill={st.wallShade} stroke={INK} strokeWidth="2.4" />
        <polygon points="110,143 172,111 172,120 110,152" fill="#6e675c" stroke={INK} strokeWidth="1.6" />

        {/* Half-Timber Oak Framing */}
        <line x1="48" y1="98" x2="110" y2="130" stroke={st.timber} strokeWidth="3.2" />
        <line x1="79" y1="94" x2="79" y2="136" stroke={st.timber} strokeWidth="3" />
        <line x1="110" y1="130" x2="172" y2="98" stroke={st.timber} strokeWidth="2.8" />
        <line x1="141" y1="94" x2="141" y2="136" stroke={st.timber} strokeWidth="2.8" />

        {/* Wooden Side Barrel Decoration */}
        <g transform="translate(170, 108)">
          <ellipse cx="9" cy="14" rx="7" ry="10" fill="#7c4a21" stroke={INK} strokeWidth="1.8" />
          <ellipse cx="9" cy="6" rx="6" ry="2.6" fill="#a86d3b" stroke={INK} strokeWidth="1.4" />
          <path d="M2.5 11 Q9 14 15.5 11 M2.5 17 Q9 20 15.5 17" fill="none" stroke="#374151" strokeWidth="1.4" />
        </g>
      </g>

      {/* Steep Painted 2D Pitched Roof */}
      <g opacity={alive ? 1 : 0.78}>
        <polygon
          points="24,86 110,30 196,86 110,117"
          fill={`url(#${uid}-roof-top)`}
          stroke={INK}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <polygon
          points="24,86 110,30 110,117"
          fill={`url(#${uid}-roof-left)`}
          opacity="0.72"
          stroke={INK}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />

        {/* Roof Shingles or Hand-Drawn Straw Thatch Textures */}
        {st.thatch ? (
          <g stroke={st.roofDark} strokeWidth="2" opacity="0.68" strokeLinecap="round">
            <path d="M52 70 Q110 53 168 70" fill="none" />
            <path d="M68 57 Q110 43 152 57" fill="none" />
            <path d="M37 83 Q110 66 183 83" fill="none" />
          </g>
        ) : (
          <g stroke={INK} strokeWidth="1.4" opacity="0.38">
            <path d="M56 66 Q110 58 164 66" fill="none" />
            <path d="M40 77 Q110 68 180 77" fill="none" />
            <path d="M74 53 Q110 47 146 53" fill="none" />
          </g>
        )}

        {/* Log Ridge Beam or Carved Trim */}
        {st.hasLogBeam ? (
          <g>
            <rect x="103" y="21" width="14" height="101" rx="3" fill="#7a4b25" stroke={INK} strokeWidth="2.2" />
            <ellipse cx="110" cy="122" rx="8.5" ry="5.5" fill="#d9b684" stroke={INK} strokeWidth="2" />
            <circle cx="110" cy="122" r="3" fill="none" stroke="#85582d" strokeWidth="1.3" />
          </g>
        ) : (
          <line x1="110" y1="30" x2="110" y2="117" stroke={st.timber} strokeWidth="3.8" strokeLinecap="round" />
        )}

        {/* Gabled Dormer Window */}
        <polygon points="66,68 79,53 92,68 92,80 66,80" fill={st.wallMain} stroke={INK} strokeWidth="2.1" />
        <rect x="74" y="64" width="10" height="11" rx="1" fill={winGlow} stroke={INK} strokeWidth="1.6" />
        <line x1="79" y1="64" x2="79" y2="75" stroke={INK} strokeWidth="1.1" />
      </g>

      {/* Arched Oak Front Door + Hanging Brass Porch Lantern */}
      <g>
        <path
          d="M65 129 V106 Q75 97 85 106 V139 Z"
          fill={alive ? '#6e4520' : '#3a2b1c'}
          stroke={INK}
          strokeWidth="2.2"
        />
        <line x1="75" y1="102" x2="75" y2="134" stroke={INK} strokeWidth="1.2" opacity="0.5" />
        <circle cx="80" cy="120" r="2.1" fill="#fbbf24" stroke={INK} strokeWidth="0.9" />

        {/* Hanging Porch Lantern beside Door */}
        <path d="M58 100 L64 103" stroke={INK} strokeWidth="2" strokeLinecap="round" />
        <rect
          x="56"
          y="103"
          width="5.5"
          height="7"
          rx="1"
          fill={alive && isNight ? '#fde047' : '#d6b482'}
          stroke={INK}
          strokeWidth="1.4"
        />
      </g>

      {/* Side Mullioned Windows + Flowerbox */}
      <g>
        <g className={alive && isNight ? 'animate-tos-window' : ''}>
          <rect x="122" y="106" width="16" height="18" rx="1.5" fill={winGlow} stroke={winRim} strokeWidth="1.2" />
          <rect x="122" y="106" width="16" height="18" rx="1.5" fill="none" stroke={INK} strokeWidth="2" />
          <line x1="130" y1="106" x2="130" y2="124" stroke={INK} strokeWidth="1.4" />
          <line x1="122" y1="115" x2="138" y2="115" stroke={INK} strokeWidth="1.4" />

          <rect x="146" y="95" width="15" height="17" rx="1.5" fill={winGlow} stroke={winRim} strokeWidth="1.2" />
          <rect x="146" y="95" width="15" height="17" rx="1.5" fill="none" stroke={INK} strokeWidth="2" />
          <line x1="153.5" y1="95" x2="153.5" y2="112" stroke={INK} strokeWidth="1.4" />
        </g>

        {/* Wooden Flowerbox + Blossoms below side window */}
        <polygon points="120,124 141,114 141,121 120,131" fill="#6b4220" stroke={INK} strokeWidth="1.6" />
        <circle cx="125" cy="122" r="2.6" fill="#22c55e" stroke={INK} strokeWidth="0.9" />
        <circle cx="131" cy="119" r="2.6" fill={st.flowerColor} stroke={INK} strokeWidth="0.9" />
        <circle cx="137" cy="116" r="2.6" fill="#fde047" stroke={INK} strokeWidth="0.9" />
      </g>

      {/* Cozy Corner Garden Bushes */}
      <g stroke={INK} strokeWidth="1.6">
        <circle cx="42" cy="128" r="8" fill={isNight ? '#1b3b29' : '#3e7b31'} />
        <circle cx="33" cy="131" r="6" fill={isNight ? '#244b34' : '#539941'} />
        <circle cx="38" cy="126" r="2" fill={st.flowerColor} stroke="none" />
      </g>

      {/* Dead Stone Tombstone & Ghost Wisps when Player Eliminated */}
      {!alive && (
        <g transform="translate(22, 108)">
          <rect x="0" y="25" width="32" height="9" rx="2" fill="#4b5563" stroke={INK} strokeWidth="1.8" />
          <path d="M5 25 V10 Q16 0 27 10 V25 Z" fill="#9ca3af" stroke={INK} strokeWidth="2.1" />
          <path d="M12 13 H20 M16 8 V21" stroke="#374151" strokeWidth="2.4" strokeLinecap="round" />
          {/* Ghost wisps */}
          <circle cx="28" cy="4" r="3" fill="#bae6fd" opacity="0.65" />
          <circle cx="34" cy="-3" r="2" fill="#e0f2fe" opacity="0.5" />
        </g>
      )}
    </svg>
  );
};
