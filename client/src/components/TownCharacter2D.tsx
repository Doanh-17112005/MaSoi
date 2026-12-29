import React, { useMemo } from 'react';
import { AVATAR_CATALOG } from '@shared/werewolfRules';

export type ArchetypeId =
  | 'lantern-villager'
  | 'crimson-fang'
  | 'astral-seer'
  | 'violet-alchemist'
  | 'iron-warden'
  | 'silver-bow'
  | 'rose-oracle'
  | 'raven-mayor';

export interface TownCharacter2DProps {
  avatarId: string;
  username: string;
  seatNumber: number;
  facingCenterAngleDeg: number;
  isBackView: boolean;
  isSelected?: boolean;
  isNight?: boolean;
  isWalking?: boolean;
  idleBreath?: boolean;
  idleDelay?: string;
}

export interface TownCharacterPortrait2DProps {
  avatarId: string;
  username?: string;
  seatNumber?: number;
  isNight?: boolean;
  className?: string;
}

interface PixelRun {
  x: number;
  y: number;
  w: number;
  color: string;
}

interface PixelPalette {
  skin: string;
  skinDark: string;
  hair: string;
  hairDark: string;
  hairLight: string;
  eye: string;
  eyeLight: string;
  blush: string;
  coat: string;
  coatDark: string;
  cape: string;
  capeDark: string;
  hat: string;
  hatDark: string;
  trim: string;
  accent: string;
  accentBright: string;
  boot: string;
  prop: string;
  propLight: string;
  bgTop: string;
  bgBot: string;
}

const OUTLINE = '#120d1a';

const PALETTES: Record<ArchetypeId, PixelPalette> = {
  'lantern-villager': {
    skin: '#fcd5b0',
    skinDark: '#dc9f6e',
    hair: '#7c4520',
    hairDark: '#4a2610',
    hairLight: '#b36b37',
    eye: '#2d1c12',
    eyeLight: '#fde68a',
    blush: '#f18c7e',
    coat: '#f1e4c9',
    coatDark: '#c5b089',
    cape: '#945222',
    capeDark: '#5b2f10',
    hat: '#a16207',
    hatDark: '#6b3e06',
    trim: '#facc15',
    accent: '#f59e0b',
    accentBright: '#fef08a',
    boot: '#432714',
    prop: '#f59e0b',
    propLight: '#fef08a',
    bgTop: '#241b12',
    bgBot: '#0f111d',
  },
  'crimson-fang': {
    skin: '#f9dcd0',
    skinDark: '#d6a08d',
    hair: '#2b1c2d',
    hairDark: '#160d18',
    hairLight: '#5c4160',
    eye: '#991b1b',
    eyeLight: '#fb923c',
    blush: '#ec7c8b',
    coat: '#3f2230',
    coatDark: '#23101a',
    cape: '#b91c1c',
    capeDark: '#731215',
    hat: '#dc2626',
    hatDark: '#7f1d1d',
    trim: '#e2e8f0',
    accent: '#ef4444',
    accentBright: '#fecaca',
    boot: '#1e1318',
    prop: '#cbd5e1',
    propLight: '#f8fafc',
    bgTop: '#2e1118',
    bgBot: '#0e0b16',
  },
  'astral-seer': {
    skin: '#fde9df',
    skinDark: '#d8b4c4',
    hair: '#d5ddf7',
    hairDark: '#8f9ec7',
    hairLight: '#ffffff',
    eye: '#0369a1',
    eyeLight: '#7dd3fc',
    blush: '#ee9cb8',
    coat: '#312e81',
    coatDark: '#1b1750',
    cape: '#1e1b4b',
    capeDark: '#0f0c2e',
    hat: '#4338ca',
    hatDark: '#1e1b4b',
    trim: '#fbbf24',
    accent: '#38bdf8',
    accentBright: '#e0f2fe',
    boot: '#1d1938',
    prop: '#38bdf8',
    propLight: '#e0f2fe',
    bgTop: '#131d3d',
    bgBot: '#0b0e1e',
  },
  'violet-alchemist': {
    skin: '#ffe3d6',
    skinDark: '#daa99e',
    hair: '#241a3d',
    hairDark: '#120b24',
    hairLight: '#5a448e',
    eye: '#6b21a8',
    eyeLight: '#f0abfc',
    blush: '#ef86a4',
    coat: '#6d28d9',
    coatDark: '#43148a',
    cape: '#3b0764',
    capeDark: '#1e0333',
    hat: '#581c87',
    hatDark: '#2e1065',
    trim: '#facc15',
    accent: '#22c55e',
    accentBright: '#bbf7d0',
    boot: '#231338',
    prop: '#22c55e',
    propLight: '#d9f99d',
    bgTop: '#24123c',
    bgBot: '#0d0919',
  },
  'iron-warden': {
    skin: '#f6d4b5',
    skinDark: '#cc976e',
    hair: '#374151',
    hairDark: '#1c2430',
    hairLight: '#6b7280',
    eye: '#065f46',
    eyeLight: '#6ee7b7',
    blush: '#e38b75',
    coat: '#0f766e',
    coatDark: '#0f4c48',
    cape: '#1e3a5f',
    capeDark: '#112238',
    hat: '#94a3b8',
    hatDark: '#475569',
    trim: '#facc15',
    accent: '#10b981',
    accentBright: '#a7f3d0',
    boot: '#334155',
    prop: '#cbd5e1',
    propLight: '#f8fafc',
    bgTop: '#11262e',
    bgBot: '#0a121c',
  },
  'silver-bow': {
    skin: '#ffe0be',
    skinDark: '#dca776',
    hair: '#e0aa3e',
    hairDark: '#9a6814',
    hairLight: '#fde68a',
    eye: '#3f6212',
    eyeLight: '#bef264',
    blush: '#ef8f7a',
    coat: '#15803d',
    coatDark: '#0f4f28',
    cape: '#14532d',
    capeDark: '#0a2d18',
    hat: '#166534',
    hatDark: '#0e3c20',
    trim: '#facc15',
    accent: '#f59e0b',
    accentBright: '#fef08a',
    boot: '#5a3519',
    prop: '#b45309',
    propLight: '#fde68a',
    bgTop: '#12291c',
    bgBot: '#0a1414',
  },
  'rose-oracle': {
    skin: '#ffe7dc',
    skinDark: '#dfaeb0',
    hair: '#db5b8e',
    hairDark: '#942556',
    hairLight: '#fbcfe8',
    eye: '#9d174d',
    eyeLight: '#f9a8d4',
    blush: '#fb7185',
    coat: '#fdf2f8',
    coatDark: '#dec0cf',
    cape: '#9f1239',
    capeDark: '#660822',
    hat: '#f43f5e',
    hatDark: '#9f1239',
    trim: '#fbbf24',
    accent: '#f472b6',
    accentBright: '#fce7f3',
    boot: '#57152c',
    prop: '#f43f5e',
    propLight: '#fbcfe8',
    bgTop: '#301425',
    bgBot: '#110b19',
  },
  'raven-mayor': {
    skin: '#f5d8ba',
    skinDark: '#caa17d',
    hair: '#cbd5e1',
    hairDark: '#64748b',
    hairLight: '#f8fafc',
    eye: '#312e81',
    eyeLight: '#a5b4fc',
    blush: '#df8b7c',
    coat: '#991b1b',
    coatDark: '#570d0d',
    cape: '#1e1b29',
    capeDark: '#0c0a14',
    hat: '#1f2937',
    hatDark: '#090d16',
    trim: '#fbbf24',
    accent: '#fbbf24',
    accentBright: '#fef08a',
    boot: '#111827',
    prop: '#facc15',
    propLight: '#fef9c3',
    bgTop: '#24181f',
    bgBot: '#090a14',
  },
};

function hashSeed(username: string, seat: number): number {
  let h = seat * 19 + 7;
  for (let i = 0; i < username.length; i++) {
    h = (h * 31 + username.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function getCharacterArchetypeId(
  avatarId: string,
  username: string,
  seatNumber: number
): ArchetypeId {
  const valid = AVATAR_CATALOG.some((a) => a.id === avatarId);
  if (valid && avatarId !== 'lantern-villager') {
    return avatarId as ArchetypeId;
  }
  if (seatNumber > 0) {
    return AVATAR_CATALOG[(seatNumber - 1) % AVATAR_CATALOG.length].id as ArchetypeId;
  }
  const idx = hashSeed(username, Math.max(1, seatNumber)) % AVATAR_CATALOG.length;
  return AVATAR_CATALOG[idx].id as ArchetypeId;
}

/**
 * Color-code legend for 24x28 pixel sprite matrices:
 * '.' transparent | 'o' outline | 's' skin | 'd' skinDark | 'h' hair | 'H' hairDark | 'L' hairLight
 * 'e' eye | 'E' eyeLight | 'b' blush | 'c' coat | 'C' coatDark | 'p' cape | 'P' capeDark
 * 'a' hat | 'A' hatDark | 't' trim | 'x' accent | 'X' accentBright | 'u' boot | 'r' prop | 'R' propLight
 * 'w' white glint
 */
function resolveColor(ch: string, pal: PixelPalette): string | null {
  switch (ch) {
    case 'o':
      return OUTLINE;
    case 's':
      return pal.skin;
    case 'd':
      return pal.skinDark;
    case 'h':
      return pal.hair;
    case 'H':
      return pal.hairDark;
    case 'L':
      return pal.hairLight;
    case 'e':
      return pal.eye;
    case 'E':
      return pal.eyeLight;
    case 'b':
      return pal.blush;
    case 'c':
      return pal.coat;
    case 'C':
      return pal.coatDark;
    case 'p':
      return pal.cape;
    case 'P':
      return pal.capeDark;
    case 'a':
      return pal.hat;
    case 'A':
      return pal.hatDark;
    case 't':
      return pal.trim;
    case 'x':
      return pal.accent;
    case 'X':
      return pal.accentBright;
    case 'u':
      return pal.boot;
    case 'r':
      return pal.prop;
    case 'R':
      return pal.propLight;
    case 'w':
      return '#ffffff';
    default:
      return null;
  }
}

function buildGrid(rows: string[], pal: PixelPalette, yOffset = 0): PixelRun[] {
  const runs: PixelRun[] = [];
  for (let ry = 0; ry < rows.length; ry++) {
    const row = rows[ry];
    let x = 0;
    while (x < row.length) {
      const color = resolveColor(row[x], pal);
      if (!color) {
        x += 1;
        continue;
      }
      let w = 1;
      while (x + w < row.length && resolveColor(row[x + w], pal) === color) {
        w += 1;
      }
      runs.push({ x, y: ry + yOffset, w, color });
      x += w;
    }
  }
  return runs;
}

// Shared chibi 24-wide hero torso/head bases (rows 0..17), legs placed separately (rows 18..25)
const HEAD_TOP_BY_ARCHETYPE: Record<ArchetypeId, string[]> = {
  'lantern-villager': [
    '........................',
    '........oooooooo........',
    '.......oaaaaaaaaAo......',
    '......oaAAAAAAAAAoo.....',
    '.....ooatttttttttaAo....',
    '....oAAooooooooooAAo....',
    '.....oohLLLLLLhhooo.....',
  ],
  'crimson-fang': [
    '.....oo..........oo.....',
    '....oaaooooooooooaao....',
    '...oaAAaAAAAAAAaAAaao...',
    '...oAoaAaaaaaaaAAoAo....',
    '....oaaAttttttaaAAo.....',
    '....oahLLLLLLLLhhao.....',
    '....oahhHHHHHHhhhao.....',
  ],
  'astral-seer': [
    '........................',
    '.........oo..oo.........',
    '........otttttoo........',
    '.......ohLttwLLho.......',
    '......oLhhhhhhhLho......',
    '.....oLhhHHHHhhhLho.....',
    '....oLhhssLLsshhhLho....',
  ],
  'violet-alchemist': [
    '...........oo...........',
    '..........oaoo..........',
    '.........oaAAo..........',
    '........oaaAAAo.........',
    '.......oaaAAtAAo........',
    '....ooooattttttaoooo....',
    '...oAAAAooooooooAAAAo...',
  ],
  'iron-warden': [
    '..........ooxo..........',
    '.........ooxXXo.........',
    '........oaaaaaaao.......',
    '.......oaAAAAaaaAo......',
    '......oaaAtwwtAAaAo.....',
    '.....oaaAAaaaaAAAaAo....',
    '.....ooAAAAAAAAAAAAo....',
  ],
  'silver-bow': [
    '.................oo.....',
    '........oooooooooXo.....',
    '.......oaaaaaaaaxXo.....',
    '......oaaAAAAAAaao......',
    '.....oaaatttttaaaAo.....',
    '....oAAooooooooooo......',
    '.....oohLLLLLLhhooo.....',
  ],
  'rose-oracle': [
    '........................',
    '.......oo..oo..oo.......',
    '......oaXoohoooaXo......',
    '.....oLhhhhhhhhhhLo.....',
    '....oLhLLhhhhhLLhhLo....',
    '....oLhhhHHHHhhhhhLo....',
    '....oLhhsshhhsshhhLo....',
  ],
  'raven-mayor': [
    '.......oooooooooo.......',
    '.......oaaaaaaaaao......',
    '.......oaAAAAAAAao......',
    '.......oaAAAAAAAao......',
    '.......oatttttttao......',
    '....oooAAAAAAAAAAooo....',
    '....oAAAAAAAAAAAAAAo....',
  ],
};

function getFaceRows(archetype: ArchetypeId, isBack: boolean): string[] {
  const longHair =
    archetype === 'astral-seer' || archetype === 'violet-alchemist' || archetype === 'rose-oracle';

  if (isBack) {
    return longHair
      ? [
          '.....oLhhhhhhhhhhLo.....',
          '....oLhhHHHHHHHHhhLo....',
          '....oLhhHHHHHHHHhhLo....',
          '....oLhhHHHHHHHHhhLo....',
          '....oLhhHHHHHHHHhhLo....',
          '.....oLHHHHHHHHHHLoo....',
        ]
      : [
          '.....oHhhhhhhhhhhHo.....',
          '.....ohhhHHHHHHhhho.....',
          '.....ohhhHHHHHHhhho.....',
          '.....ohHHHHHHHHHHho.....',
          '......oHHHHHHHHHHo......',
          '.......oooooooooo.......',
        ];
  }

  if (archetype === 'raven-mayor') {
    return [
      '.....oHsshhhhhhssHo.....',
      '.....osssssssssssso.....',
      '.....osoewo..oewtto.....',
      '.....osoeEo..oeEtto.....',
      '.....odbs..oo..sbdo.....',
      '......ooodssssdooo......',
    ];
  }

  if (archetype === 'iron-warden') {
    return [
      '.....oAossAAAAssoAo.....',
      '.....oAssssssssssAo.....',
      '.....oAsoewo.oewsoAo....',
      '.....oAsoeEo.oeEsoAo....',
      '.....oAsb..oo..bsAo.....',
      '......oooAAAAAAooo......',
    ];
  }

  return [
    longHair ? '....oLssshhhhhhsssLo....' : '.....oHsshhhhhhssHo.....',
    longHair ? '....oLssssssssssssLo....' : '.....osssssssssssso.....',
    longHair ? '....oLsoewo..oewsoLo....' : '.....osoewo..oewso......',
    longHair ? '....oLsoeEo..oeEsoLo....' : '.....osoeEo..oeEso......',
    longHair ? '....oLdb...oo...bdLo....' : '.....odb...oo...bdo.....',
    longHair ? '.....oLoodssssdooLo.....' : '......ooodssssdooo......',
  ];
}

function getBodyAndPropRows(archetype: ArchetypeId, isBack: boolean): string[] {
  if (isBack) {
    return [
      '.....oopttttttttpoo.....',
      '....opppPPPPPPPPpppo....',
      '...opppPccccccccPpppo...',
      '...osopPccCCCCccPposo...',
      '...ooopPPPPPPPPPPpooo...',
      '....oopPppppppppPpoo....',
    ];
  }

  switch (archetype) {
    case 'lantern-villager':
      return [
        '.....oopcttttttcpoo.....',
        '....opppccccccccpppo....',
        '...opppCccCCCCccCpppo...',
        '...osopCcttttttcCpooroo.',
        '...ooopCccCCCCccCoporRo.',
        '....oCCCttttttttCCoooro.',
      ];
    case 'crimson-fang':
      return [
        '.....oopttttttttpoo.....',
        '....opppccccccccpppo....',
        '...opppCccCxxCccCppoo...',
        '...osopCcttttttcCoporwo.',
        '...ooopCccCCCCccCoporo..',
        '....oPPPCCCCCCCCPPooo...',
      ];
    case 'astral-seer':
      return [
        '.....oopcttttttcpoo.....',
        '....opppcccttcccpppo....',
        '...opppCccCttCccCpoorRo.',
        '...osopCcttttttcCoporXo.',
        '...ooopCccCCCCccCoporoo.',
        '....oCCCccCttCccCCCooo..',
      ];
    case 'violet-alchemist':
      return [
        '.....oopcttttttcpoo.....',
        '....opppccccccccpppo....',
        '...opppCccCxxCccCpoorXo.',
        '...osopCcttttttcCopoRxo.',
        '...ooopCccCCCCccCopooxo.',
        '....oCCCttttttttCCoooo..',
      ];
    case 'iron-warden':
      return [
        '....oooxttttttttxooo....',
        '...oCCCoccccccccoCCCo...',
        '...orRRoCcCttCcCoCCCo...',
        '...oRtroCcttttcCoCoso...',
        '...ortroCcCCCCcCoCCoo...',
        '....oooocccCCcccCooo....',
      ];
    case 'silver-bow':
      return [
        '.....oopcttttttcpoo..oo.',
        '....opppccctccccpppo.oro',
        '...opppCccCttCccCpporwRo',
        '...osopCcttttttcCppo.oro',
        '...ooopCccCCCCccCppo.oo.',
        '....oCCCccCCCCccCCCoo...',
      ];
    case 'rose-oracle':
      return [
        '.....oopcttttttcpoo.....',
        '....opppccctccccpppo....',
        '...opppCccCRRCccCpoorRo.',
        '...osopCcttttttcCoporxo.',
        '...ooopCccCCCCccCopooo..',
        '....oCCCcttttttcCCCoo...',
      ];
    case 'raven-mayor':
      return [
        '.....oopcwwttwwcpoo..oo.',
        '....opppccctccccpppo.oto',
        '...opppCccCttCccCppo.oto',
        '...osopCcttttttcCppo.oro',
        '...ooopCccCCCCccCppo.oro',
        '....oPPPttttttttPPPoo...',
      ];
  }
}

const LEGS_IDLE: string[] = [
  '......oCCCo..oCCCo......',
  '......oCCCo..oCCCo......',
  '......ouuuo..ouuuo......',
  '.....ouuuuo..ouuuuo.....',
  '......oooo....oooo......',
];

const LEGS_WALK_A: string[] = [
  '.....oCCCo....oCCCo.....',
  '.....oCCCo....oCCCo.....',
  '....ouuuo......ouuuo....',
  '....ooooo......ouuuo....',
  '................oooo....',
];

const LEGS_WALK_B: string[] = [
  '.....oCCCo....oCCCo.....',
  '.....oCCCo....oCCCo.....',
  '....ouuuo......ouuuo....',
  '....ouuuo......ooooo....',
  '....oooo................',
];

const PixelGlowDot: React.FC<{
  archetype: ArchetypeId;
  isNight: boolean;
  isBack: boolean;
}> = ({ archetype, isNight, isBack }) => {
  if (isBack) return null;
  if (archetype === 'lantern-villager') {
    return (
      <rect
        x="18"
        y="14"
        width="6"
        height="6"
        fill="#fde047"
        opacity={isNight ? 0.34 : 0.14}
        className={isNight ? 'animate-pixel-rune' : undefined}
      />
    );
  }
  if (archetype === 'astral-seer') {
    return (
      <rect
        x="18"
        y="13"
        width="6"
        height="6"
        fill="#38bdf8"
        opacity={isNight ? 0.34 : 0.16}
        className={isNight ? 'animate-pixel-rune' : undefined}
      />
    );
  }
  if (archetype === 'violet-alchemist') {
    return (
      <rect
        x="18"
        y="14"
        width="6"
        height="6"
        fill="#4ade80"
        opacity={isNight ? 0.34 : 0.16}
        className={isNight ? 'animate-pixel-rune' : undefined}
      />
    );
  }
  if (archetype === 'rose-oracle') {
    return (
      <rect
        x="18"
        y="13"
        width="6"
        height="5"
        fill="#f472b6"
        opacity={isNight ? 0.28 : 0.12}
        className={isNight ? 'animate-pixel-rune' : undefined}
      />
    );
  }
  return null;
};

export const TownCharacter2D: React.FC<TownCharacter2DProps> = ({
  avatarId,
  username,
  seatNumber,
  isBackView,
  isSelected = false,
  isNight = false,
  isWalking = false,
  idleBreath = false,
  idleDelay = '0ms',
}) => {
  const archetype = getCharacterArchetypeId(avatarId, username, seatNumber);
  const pal = PALETTES[archetype];

  const { upperRuns, legsIdleRuns, legsWalkARuns, legsWalkBRuns } = useMemo(() => {
    const upperRows = [
      ...HEAD_TOP_BY_ARCHETYPE[archetype],
      ...getFaceRows(archetype, isBackView),
      ...getBodyAndPropRows(archetype, isBackView),
    ];
    return {
      upperRuns: buildGrid(upperRows, pal, 1),
      legsIdleRuns: buildGrid(LEGS_IDLE, pal, 20),
      legsWalkARuns: buildGrid(LEGS_WALK_A, pal, 20),
      legsWalkBRuns: buildGrid(LEGS_WALK_B, pal, 20),
    };
  }, [archetype, pal, isBackView]);

  return (
    <svg
      viewBox="0 0 24 28"
      shapeRendering="crispEdges"
      className="w-full h-full overflow-visible pixel-art drop-shadow-[0_3px_4px_rgba(0,0,0,0.65)]"
      aria-hidden="true"
    >
      {/* Crisp Pixel Ground Shadow */}
      <rect x="6" y="24" width="12" height="2" fill="#09070d" opacity="0.55" />
      <rect x="8" y="23" width="8" height="4" fill="#09070d" opacity="0.32" />

      {/* Selected Stepped Pixel Ring & Overhead Pointer Arrow */}
      {isSelected && (
        <g>
          <rect x="3" y="24" width="18" height="1" fill="#fde047" />
          <rect x="4" y="23" width="16" height="1" fill="#facc15" opacity="0.5" />
          <rect x="4" y="25" width="16" height="2" fill="#facc15" opacity="0.45" />
          <g className="animate-pixel-bob">
            <rect x="10" y="-4" width="4" height="1" fill="#fde047" />
            <rect x="11" y="-3" width="2" height="2" fill="#facc15" />
            <rect x="11" y="-5" width="2" height="1" fill="#fffbeb" />
          </g>
        </g>
      )}

      {/* Ambient Night Pixel Glow */}
      <PixelGlowDot archetype={archetype} isNight={isNight} isBack={isBackView} />

      {/* Walking / Idle Character Layers */}
      <g
        style={{ animationDelay: idleDelay }}
        className={idleBreath && !isWalking ? 'animate-pixel-bob' : undefined}
      >
        {/* Legs */}
        {isWalking ? (
          <>
            <g className="animate-pixel-walk-a">
              {legsWalkARuns.map((r, i) => (
                <rect key={`wa-${i}`} x={r.x} y={r.y} width={r.w} height={1} fill={r.color} />
              ))}
            </g>
            <g className="animate-pixel-walk-b" style={{ opacity: 0.92 }}>
              {legsWalkBRuns.map((r, i) => (
                <rect key={`wb-${i}`} x={r.x} y={r.y} width={r.w} height={1} fill={r.color} />
              ))}
            </g>
          </>
        ) : (
          legsIdleRuns.map((r, i) => (
            <rect key={`li-${i}`} x={r.x} y={r.y} width={r.w} height={1} fill={r.color} />
          ))
        )}

        {/* Head, Hat, Cape, Coat & Held Pixel Prop */}
        {upperRuns.map((r, i) => (
          <rect key={`up-${i}`} x={r.x} y={r.y} width={r.w} height={1} fill={r.color} />
        ))}
      </g>
    </svg>
  );
};

export const TownCharacterPortrait2D: React.FC<TownCharacterPortrait2DProps> = ({
  avatarId,
  username = '',
  seatNumber = 1,
  isNight = true,
  className = 'w-full h-full',
}) => {
  const archetype = getCharacterArchetypeId(avatarId, username, seatNumber);
  const pal = PALETTES[archetype];

  const runs = useMemo(() => {
    const rows = [
      ...HEAD_TOP_BY_ARCHETYPE[archetype],
      ...getFaceRows(archetype, false),
      ...getBodyAndPropRows(archetype, false),
    ];
    return buildGrid(rows, pal, 1);
  }, [archetype, pal]);

  return (
    <svg
      viewBox="3 0 18 18"
      shapeRendering="crispEdges"
      className={`${className} pixel-art`}
      aria-hidden="true"
    >
      {/* Rich Stepped Pixel Backdrop */}
      <rect x="3" y="0" width="18" height="18" fill={pal.bgTop} />
      <rect x="3" y="10" width="18" height="8" fill={pal.bgBot} opacity="0.88" />
      <rect x="3" y="9" width="18" height="1" fill={pal.accent} opacity="0.22" />
      {isNight && (
        <g fill="#f8fafc">
          <rect x="4" y="2" width="1" height="1" opacity="0.65" />
          <rect x="19" y="3" width="1" height="1" opacity="0.7" />
          <rect x="17" y="1" width="1" height="1" opacity="0.45" />
          <rect x="5" y="5" width="1" height="1" opacity="0.35" />
        </g>
      )}
      {runs.map((r, i) => (
        <rect key={`p-${i}`} x={r.x} y={r.y} width={r.w} height={1} fill={r.color} />
      ))}
    </svg>
  );
};
