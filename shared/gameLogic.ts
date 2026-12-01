export const MAX_PLAYERS_PER_ROOM = 5;
export const MIN_PLAYERS_TO_START = 2;
export const COUNTDOWN_DURATION_MS = 3500;
export const RECONNECT_GRACE_MS = 30000;
export const NITRO_COMBO_THRESHOLD = 15;

export function calculateWpm(correctChars: number, elapsedMs: number): number {
  if (correctChars <= 0 || elapsedMs <= 0) return 0;
  const minutes = Math.max(elapsedMs, 500) / 60000;
  const words = correctChars / 5;
  return Math.round(words / minutes);
}

export function calculateAccuracy(correctChars: number, totalKeystrokes: number): number {
  if (totalKeystrokes <= 0) return 100;
  const clamped = Math.min(correctChars, totalKeystrokes);
  return Math.max(0, Math.min(100, Math.round((clamped / totalKeystrokes) * 100)));
}

export function calculateProgress(typedLength: number, paragraphLength: number): number {
  if (paragraphLength <= 0) return 0;
  const pct = (Math.max(0, typedLength) / paragraphLength) * 100;
  return Math.min(100, Math.round(pct * 100) / 100);
}

export function countPrefixMatches(target: string, typed: string): number {
  const normTarget = target.normalize('NFC');
  const normTyped = typed.normalize('NFC');
  const len = Math.min(normTarget.length, normTyped.length);
  let matched = 0;
  for (let i = 0; i < len; i++) {
    if (normTarget[i] === normTyped[i]) {
      matched++;
    } else {
      break;
    }
  }
  return matched;
}

export function validateRoomCode(code: string): boolean {
  return /^[A-Z0-9]{4,8}$/.test(code.trim().toUpperCase());
}

export function getRankTierForXp(xp: number): {
  tier: string;
  level: number;
  nextLevelXp: number;
} {
  const level = Math.floor(Math.sqrt(Math.max(0, xp) / 100)) + 1;
  const nextLevelXp = level * level * 100;

  let tier = 'Rookie';
  if (xp >= 25000) tier = 'Legend';
  else if (xp >= 16000) tier = 'Grandmaster';
  else if (xp >= 10000) tier = 'Master';
  else if (xp >= 6000) tier = 'Diamond';
  else if (xp >= 3500) tier = 'Platinum';
  else if (xp >= 1800) tier = 'Gold';
  else if (xp >= 800) tier = 'Silver';
  else if (xp >= 250) tier = 'Bronze';

  return { tier, level, nextLevelXp };
}
