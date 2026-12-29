import type { Language } from '@shared/types';

export interface SkySceneMeta {
  index: number;
  name: Record<Language, string>;
  skyBands: string[];
  cloudDeep: string;
  cloudMid: string;
  cloudBright: string;
  cloudHighlight: string;
  starColor: string;
  hasStars: boolean;
  hasMoon: boolean;
  moonColor: string;
  hasAurora: boolean;
  auroraColor: string;
  seed: number;
}

export const SKY_SCENES: SkySceneMeta[] = [
  {
    index: 0,
    name: { vi: 'Bình Minh Vàng', en: 'Golden Dawn' },
    skyBands: ['#3c5a78', '#527391', '#6e8ba6', '#98a6b4', '#cfa894', '#edb989', '#f7cf96'],
    cloudDeep: '#4a435a',
    cloudMid: '#7d687b',
    cloudBright: '#d49a89',
    cloudHighlight: '#fce2b4',
    starColor: '#fff5d6',
    hasStars: false,
    hasMoon: false,
    moonColor: '#fde68a',
    hasAurora: false,
    auroraColor: '#86efac',
    seed: 101,
  },
  {
    index: 1,
    name: { vi: 'Trưa Xanh Mây Trắng', en: 'Azure Daylight' },
    skyBands: ['#28568a', '#356ea8', '#4888c4', '#63a3da', '#82bdf0', '#a6d4f7', '#cbe6fc'],
    cloudDeep: '#4b688d',
    cloudMid: '#7c9bc0',
    cloudBright: '#c9dff4',
    cloudHighlight: '#ffffff',
    starColor: '#ffffff',
    hasStars: false,
    hasMoon: false,
    moonColor: '#ffffff',
    hasAurora: false,
    auroraColor: '#bae6fd',
    seed: 207,
  },
  {
    index: 2,
    name: { vi: 'Hoàng Hôn Đỏ', en: 'Crimson Sunset' },
    skyBands: ['#261f3c', '#3c294d', '#5d3457', '#863e56', '#b84b4d', '#de6b48', '#f29954'],
    cloudDeep: '#2b1e36',
    cloudMid: '#582f4e',
    cloudBright: '#a64758',
    cloudHighlight: '#f08c65',
    starColor: '#ffdcb8',
    hasStars: true,
    hasMoon: false,
    moonColor: '#fdba74',
    hasAurora: false,
    auroraColor: '#fb7185',
    seed: 313,
  },
  {
    index: 3,
    name: { vi: 'Chạng Vạng Tử Đằng', en: 'Duskwood Twilight' },
    skyBands: ['#121329', '#1b1d3d', '#282752', '#353068', '#43387d', '#544292', '#644da3'],
    cloudDeep: '#0f1024',
    cloudMid: '#242047',
    cloudBright: '#433575',
    cloudHighlight: '#8b5cf6',
    starColor: '#ddd6fe',
    hasStars: true,
    hasMoon: false,
    moonColor: '#c4b5fd',
    hasAurora: false,
    auroraColor: '#a78bfa',
    seed: 404,
  },
  {
    index: 4,
    name: { vi: 'Trăng Máu Ma Sói', en: 'Blood Moon' },
    skyBands: ['#111424', '#1a1b30', '#272038', '#392238', '#4d2334', '#632533', '#752936'],
    cloudDeep: '#161423',
    cloudMid: '#2d1f36',
    cloudBright: '#5c263b',
    cloudHighlight: '#b9384a',
    starColor: '#fecdd3',
    hasStars: true,
    hasMoon: true,
    moonColor: '#ef4444',
    hasAurora: false,
    auroraColor: '#f87171',
    seed: 519,
  },
  {
    index: 5,
    name: { vi: 'Đêm Trăng Bạc', en: 'Silver Moon Forest' },
    skyBands: ['#070b14', '#0d1529', '#13203d', '#192b52', '#213866', '#2b477c', '#365692'],
    cloudDeep: '#090e1c',
    cloudMid: '#15203d',
    cloudBright: '#293e6b',
    cloudHighlight: '#7c9ed4',
    starColor: '#f8fafc',
    hasStars: true,
    hasMoon: true,
    moonColor: '#e2e8f0',
    hasAurora: false,
    auroraColor: '#93c5fd',
    seed: 623,
  },
  {
    index: 6,
    name: { vi: 'Cực Quang Lục Bảo', en: 'Emerald Aurora' },
    skyBands: ['#081521', '#0d2230', '#12313c', '#18424a', '#215557', '#2b6761', '#387a6b'],
    cloudDeep: '#0d1a26',
    cloudMid: '#193242',
    cloudBright: '#2c5c63',
    cloudHighlight: '#5eead4',
    starColor: '#d1fae5',
    hasStars: true,
    hasMoon: false,
    moonColor: '#a7f3d0',
    hasAurora: true,
    auroraColor: '#34d399',
    seed: 731,
  },
  {
    index: 7,
    name: { vi: 'Sương Mù Hoàng Hôn', en: 'Misty Dusk' },
    skyBands: ['#282c3d', '#383d54', '#4a506b', '#606680', '#7c7d94', '#9e95a6', '#c2aec0'],
    cloudDeep: '#25283a',
    cloudMid: '#434663',
    cloudBright: '#726c8c',
    cloudHighlight: '#b59db8',
    starColor: '#e2e8f0',
    hasStars: true,
    hasMoon: false,
    moonColor: '#e2e8f0',
    hasAurora: false,
    auroraColor: '#cbd5e1',
    seed: 842,
  },
];

export interface ClientPrefs {
  skyIndex: number;
  uiScale: number;
  autoScale: boolean;
  musicMuted: boolean;
  pauseMusicOnBlur: boolean;
  customAvatarDataUrl: string | null;
}

export const DEFAULT_CLIENT_PREFS: ClientPrefs = {
  skyIndex: 5, // Silver Moon Forest (Moonlit Indigo matching Werewolf sanctuary)
  uiScale: 100,
  autoScale: true,
  musicMuted: false,
  pauseMusicOnBlur: true,
  customAvatarDataUrl: null,
};

const PREFS_KEY = 'werewolf_client_prefs';

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

export function loadClientPrefs(): ClientPrefs {
  if (typeof window === 'undefined') return { ...DEFAULT_CLIENT_PREFS };
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_CLIENT_PREFS };
    const parsed = JSON.parse(raw) as Partial<ClientPrefs>;
    return {
      skyIndex: clampInt(parsed.skyIndex, 0, SKY_SCENES.length - 1, DEFAULT_CLIENT_PREFS.skyIndex),
      uiScale: clampInt(parsed.uiScale, 80, 120, DEFAULT_CLIENT_PREFS.uiScale),
      autoScale: typeof parsed.autoScale === 'boolean' ? parsed.autoScale : DEFAULT_CLIENT_PREFS.autoScale,
      musicMuted: typeof parsed.musicMuted === 'boolean' ? parsed.musicMuted : DEFAULT_CLIENT_PREFS.musicMuted,
      pauseMusicOnBlur:
        typeof parsed.pauseMusicOnBlur === 'boolean'
          ? parsed.pauseMusicOnBlur
          : DEFAULT_CLIENT_PREFS.pauseMusicOnBlur,
      customAvatarDataUrl:
        typeof parsed.customAvatarDataUrl === 'string' && parsed.customAvatarDataUrl.startsWith('data:image/')
          ? parsed.customAvatarDataUrl
          : null,
    };
  } catch {
    return { ...DEFAULT_CLIENT_PREFS };
  }
}

export function saveClientPrefs(next: ClientPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function applyUiScale(prefs: Pick<ClientPrefs, 'uiScale' | 'autoScale'>): void {
  if (typeof document === 'undefined') return;
  if (prefs.autoScale || prefs.uiScale === 100) {
    document.documentElement.style.fontSize = '';
  } else {
    const clamped = clampInt(prefs.uiScale, 80, 120, 100);
    document.documentElement.style.fontSize = `${((16 * clamped) / 100).toFixed(2)}px`;
  }
}

export async function resizeImageFileToAvatarDataUrl(file: File): Promise<string> {
  if (!file || !file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file.');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Invalid image content.'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
      img.onload = () => {
        try {
          const size = 160;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Canvas context unavailable.'));
            return;
          }
          const side = Math.min(img.width, img.height);
          const sx = Math.max(0, Math.floor((img.width - side) / 2));
          const sy = Math.max(0, Math.floor((img.height - side) / 2));
          ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          resolve(dataUrl);
        } catch {
          reject(new Error('Failed to process image.'));
        }
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

export interface ServerHealthSnapshot {
  online: boolean;
  pingMs: number | null;
  host: string;
  port: string;
  hostLabel: string;
}

export function getHostAndPort(): { host: string; port: string; hostLabel: string } {
  if (typeof window === 'undefined') {
    return { host: 'localhost', port: '3001', hostLabel: 'localhost:3001' };
  }
  const host = window.location.hostname || 'localhost';
  const port = window.location.port || (window.location.protocol === 'https:' ? '443' : '80');
  const hostLabel = window.location.port ? `${host}:${port}` : host;
  return { host, port, hostLabel };
}

export async function measureServerHealth(): Promise<ServerHealthSnapshot> {
  const { host, port, hostLabel } = getHostAndPort();
  const started = typeof performance !== 'undefined' ? performance.now() : Date.now();
  try {
    const res = await fetch('/api/health', { cache: 'no-store' });
    const ended = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const pingMs = Math.max(1, Math.round(ended - started));
    return {
      online: res.ok,
      pingMs: res.ok ? pingMs : null,
      host,
      port,
      hostLabel,
    };
  } catch {
    return {
      online: false,
      pingMs: null,
      host,
      port,
      hostLabel,
    };
  }
}
