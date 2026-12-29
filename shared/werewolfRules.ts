import type { GameMode, Language, RoleId, RoomSettings, TieRule } from './types.js';
import { ROLE_REGISTRY, buildDefaultComposition } from './roles.js';

export const MIN_ALLOWED_PLAYERS = 4;
export const MAX_ALLOWED_PLAYERS = 20;
export const DEFAULT_MIN_PLAYERS = 6;
export const DEFAULT_MAX_PLAYERS = 12;

export const RECONNECT_GRACE_MS = 60_000;
export const LOBBY_DISCONNECT_GRACE_MS = 10_000;

export const DEFAULT_ROOM_SETTINGS: RoomSettings = {
  mode: 'classic',
  moderatorMode: 'automated',
  isPublic: true,
  minPlayers: DEFAULT_MIN_PLAYERS,
  maxPlayers: DEFAULT_MAX_PLAYERS,
  roleComposition: buildDefaultComposition(DEFAULT_MIN_PLAYERS, 'classic'),
  roleRevealSeconds: 6,
  nightDurationSeconds: 40,
  dawnSeconds: 4,
  discussionDurationSeconds: 90,
  votingDurationSeconds: 45,
  hunterShotSeconds: 15,
  revealRoleOnDeath: true,
  allowSpectators: true,
  allowDeadChat: true,
  allowAbstain: true,
  allowVoteChange: true,
  tieRule: 'no_elimination',
  seerResultMode: 'team',
  wolfTieRule: 'random',
  witchRules: {
    knowsWolfVictim: true,
    canSelfHeal: true,
    canUseBothPotionsSameNight: false,
    canPoisonSameAsHeal: false,
  },
  guardRules: {
    canProtectSelf: true,
    allowConsecutiveSameTarget: false,
  },
  hunterRules: {
    triggerOnNightDeath: true,
    triggerOnDayVoteDeath: true,
    triggerOnWitchPoison: false,
    triggerOnLoverHeartbreak: false,
    targetCanBeProtected: false,
  },
  cupidRules: {
    allowSelfLink: false,
    allowCrossTeamLovers: true,
    loverDeathCascade: true,
    notifyLoversPrivately: true,
    crossTeamLoversWinCondition: true,
  },
  elderPunishVillage: false,
};

function clampInt(val: unknown, fallback: number, min: number, max: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

export function sanitizeRoomSettings(
  current: RoomSettings,
  patch?: Partial<RoomSettings>
): RoomSettings {
  if (!patch) return { ...current };

  const validModes: GameMode[] = ['classic', 'beginner', 'advanced', 'chaos', 'custom'];
  const mode: GameMode = patch.mode && validModes.includes(patch.mode) ? patch.mode : current.mode;

  const moderatorMode =
    patch.moderatorMode === 'human' || patch.moderatorMode === 'automated'
      ? patch.moderatorMode
      : current.moderatorMode;

  const minPlayers = clampInt(
    patch.minPlayers ?? current.minPlayers,
    current.minPlayers,
    MIN_ALLOWED_PLAYERS,
    MAX_ALLOWED_PLAYERS
  );
  const maxPlayers = clampInt(
    patch.maxPlayers ?? current.maxPlayers,
    current.maxPlayers,
    minPlayers,
    MAX_ALLOWED_PLAYERS
  );

  const validTieRules: TieRule[] = ['no_elimination', 'revote', 'host_decides'];
  let tieRule: TieRule =
    patch.tieRule && validTieRules.includes(patch.tieRule) ? patch.tieRule : current.tieRule;
  if (tieRule === 'host_decides' && moderatorMode !== 'human') {
    tieRule = 'no_elimination';
  }

  let roleComposition: Partial<Record<RoleId, number>> = { ...current.roleComposition };
  if (patch.mode && patch.mode !== current.mode && patch.mode !== 'custom' && !patch.roleComposition) {
    roleComposition = buildDefaultComposition(minPlayers, mode);
  } else if (patch.roleComposition && typeof patch.roleComposition === 'object') {
    const cleanComp: Partial<Record<RoleId, number>> = {};
    for (const [key, rawCount] of Object.entries(patch.roleComposition)) {
      if (key in ROLE_REGISTRY) {
        const count = clampInt(rawCount, 0, 0, MAX_ALLOWED_PLAYERS);
        if (count > 0) cleanComp[key as RoleId] = count;
      }
    }
    roleComposition = cleanComp;
  }

  return {
    mode,
    moderatorMode,
    isPublic: typeof patch.isPublic === 'boolean' ? patch.isPublic : current.isPublic,
    minPlayers,
    maxPlayers,
    roleComposition,
    roleRevealSeconds: clampInt(patch.roleRevealSeconds, current.roleRevealSeconds, 1, 30),
    nightDurationSeconds: clampInt(patch.nightDurationSeconds, current.nightDurationSeconds, 5, 180),
    dawnSeconds: clampInt(patch.dawnSeconds, current.dawnSeconds, 1, 20),
    discussionDurationSeconds: clampInt(patch.discussionDurationSeconds, current.discussionDurationSeconds, 5, 300),
    votingDurationSeconds: clampInt(patch.votingDurationSeconds, current.votingDurationSeconds, 5, 180),
    hunterShotSeconds: clampInt(patch.hunterShotSeconds, current.hunterShotSeconds, 5, 60),
    revealRoleOnDeath:
      typeof patch.revealRoleOnDeath === 'boolean'
        ? patch.revealRoleOnDeath
        : current.revealRoleOnDeath,
    allowSpectators:
      typeof patch.allowSpectators === 'boolean' ? patch.allowSpectators : current.allowSpectators,
    allowDeadChat:
      typeof patch.allowDeadChat === 'boolean' ? patch.allowDeadChat : current.allowDeadChat,
    allowAbstain:
      typeof patch.allowAbstain === 'boolean' ? patch.allowAbstain : current.allowAbstain,
    allowVoteChange:
      typeof patch.allowVoteChange === 'boolean' ? patch.allowVoteChange : current.allowVoteChange,
    tieRule,
    seerResultMode:
      patch.seerResultMode === 'exact_role' || patch.seerResultMode === 'team'
        ? patch.seerResultMode
        : current.seerResultMode,
    wolfTieRule:
      patch.wolfTieRule === 'no_kill' || patch.wolfTieRule === 'random'
        ? patch.wolfTieRule
        : current.wolfTieRule,
    witchRules: {
      knowsWolfVictim:
        typeof patch.witchRules?.knowsWolfVictim === 'boolean'
          ? patch.witchRules.knowsWolfVictim
          : current.witchRules.knowsWolfVictim,
      canSelfHeal:
        typeof patch.witchRules?.canSelfHeal === 'boolean'
          ? patch.witchRules.canSelfHeal
          : current.witchRules.canSelfHeal,
      canUseBothPotionsSameNight:
        typeof patch.witchRules?.canUseBothPotionsSameNight === 'boolean'
          ? patch.witchRules.canUseBothPotionsSameNight
          : current.witchRules.canUseBothPotionsSameNight,
      canPoisonSameAsHeal:
        typeof patch.witchRules?.canPoisonSameAsHeal === 'boolean'
          ? patch.witchRules.canPoisonSameAsHeal
          : current.witchRules.canPoisonSameAsHeal,
    },
    guardRules: {
      canProtectSelf:
        typeof patch.guardRules?.canProtectSelf === 'boolean'
          ? patch.guardRules.canProtectSelf
          : current.guardRules.canProtectSelf,
      allowConsecutiveSameTarget:
        typeof patch.guardRules?.allowConsecutiveSameTarget === 'boolean'
          ? patch.guardRules.allowConsecutiveSameTarget
          : current.guardRules.allowConsecutiveSameTarget,
    },
    hunterRules: {
      triggerOnNightDeath:
        typeof patch.hunterRules?.triggerOnNightDeath === 'boolean'
          ? patch.hunterRules.triggerOnNightDeath
          : current.hunterRules.triggerOnNightDeath,
      triggerOnDayVoteDeath:
        typeof patch.hunterRules?.triggerOnDayVoteDeath === 'boolean'
          ? patch.hunterRules.triggerOnDayVoteDeath
          : current.hunterRules.triggerOnDayVoteDeath,
      triggerOnWitchPoison:
        typeof patch.hunterRules?.triggerOnWitchPoison === 'boolean'
          ? patch.hunterRules.triggerOnWitchPoison
          : current.hunterRules.triggerOnWitchPoison,
      triggerOnLoverHeartbreak:
        typeof patch.hunterRules?.triggerOnLoverHeartbreak === 'boolean'
          ? patch.hunterRules.triggerOnLoverHeartbreak
          : current.hunterRules.triggerOnLoverHeartbreak,
      targetCanBeProtected:
        typeof patch.hunterRules?.targetCanBeProtected === 'boolean'
          ? patch.hunterRules.targetCanBeProtected
          : current.hunterRules.targetCanBeProtected,
    },
    cupidRules: {
      allowSelfLink:
        typeof patch.cupidRules?.allowSelfLink === 'boolean'
          ? patch.cupidRules.allowSelfLink
          : current.cupidRules.allowSelfLink,
      allowCrossTeamLovers:
        typeof patch.cupidRules?.allowCrossTeamLovers === 'boolean'
          ? patch.cupidRules.allowCrossTeamLovers
          : current.cupidRules.allowCrossTeamLovers,
      loverDeathCascade:
        typeof patch.cupidRules?.loverDeathCascade === 'boolean'
          ? patch.cupidRules.loverDeathCascade
          : current.cupidRules.loverDeathCascade,
      notifyLoversPrivately:
        typeof patch.cupidRules?.notifyLoversPrivately === 'boolean'
          ? patch.cupidRules.notifyLoversPrivately
          : current.cupidRules.notifyLoversPrivately,
      crossTeamLoversWinCondition:
        typeof patch.cupidRules?.crossTeamLoversWinCondition === 'boolean'
          ? patch.cupidRules.crossTeamLoversWinCondition
          : current.cupidRules.crossTeamLoversWinCondition,
    },
    elderPunishVillage:
      typeof patch.elderPunishVillage === 'boolean'
        ? patch.elderPunishVillage
        : current.elderPunishVillage,
  };
}

export function createSettingsForMode(
  mode: GameMode,
  overrides?: Partial<RoomSettings>
): RoomSettings {
  const base: RoomSettings = {
    ...DEFAULT_ROOM_SETTINGS,
    mode,
    witchRules: { ...DEFAULT_ROOM_SETTINGS.witchRules },
    guardRules: { ...DEFAULT_ROOM_SETTINGS.guardRules },
    hunterRules: { ...DEFAULT_ROOM_SETTINGS.hunterRules },
    cupidRules: { ...DEFAULT_ROOM_SETTINGS.cupidRules },
    roleComposition: buildDefaultComposition(
      overrides?.minPlayers ?? DEFAULT_ROOM_SETTINGS.minPlayers,
      mode
    ),
  };

  if (mode === 'beginner') {
    base.seerResultMode = 'team';
    base.revealRoleOnDeath = true;
    base.discussionDurationSeconds = 110;
    base.nightDurationSeconds = 45;
  } else if (mode === 'chaos') {
    base.seerResultMode = 'exact_role';
    base.revealRoleOnDeath = true;
    base.elderPunishVillage = true;
  }

  return sanitizeRoomSettings(base, overrides);
}

export function validateRoomCode(code: string): boolean {
  return /^[A-Z0-9]{6}$/.test(code.trim().toUpperCase());
}

export function getLevelForXp(xp: number): { level: number; nextLevelXp: number } {
  const safeXp = Math.max(0, Math.floor(xp));
  const level = Math.floor(Math.sqrt(safeXp / 100)) + 1;
  const nextLevelXp = level * level * 100;
  return { level, nextLevelXp };
}

export interface AvatarDefinition {
  id: string;
  label: Record<Language, string>;
  bg: string;
  accent: string;
}

export const AVATAR_CATALOG: AvatarDefinition[] = [
  { id: 'lantern-villager', label: { en: 'Lantern Keeper', vi: 'Người Giữ Đèn' }, bg: '#1e293b', accent: '#f59e0b' },
  { id: 'crimson-fang', label: { en: 'Crimson Fang', vi: 'Nanh Đỏ' }, bg: '#2a0f18', accent: '#ef4444' },
  { id: 'astral-seer', label: { en: 'Astral Seer', vi: 'Nhà Tiên Tri' }, bg: '#0f1c33', accent: '#38bdf8' },
  { id: 'violet-alchemist', label: { en: 'Night Alchemist', vi: 'Phù Thủy Đêm' }, bg: '#221238', accent: '#a855f7' },
  { id: 'iron-warden', label: { en: 'Iron Warden', vi: 'Vệ Binh Thép' }, bg: '#0f2822', accent: '#10b981' },
  { id: 'silver-bow', label: { en: 'Silver Marksman', vi: 'Xạ Thủ Bạc' }, bg: '#271e10', accent: '#fbbf24' },
  { id: 'rose-oracle', label: { en: 'Velvet Heart', vi: 'Trái Tim Hồng' }, bg: '#2b1024', accent: '#ec4899' },
  { id: 'raven-mayor', label: { en: 'Raven Noble', vi: 'Quý Tộc Quạ' }, bg: '#181826', accent: '#e2e8f0' },
];

export interface QuickChatPreset {
  id: string;
  text: Record<Language, string>;
}

export const QUICK_CHAT_PRESETS: QuickChatPreset[] = [
  { id: 'trust_me', text: { en: 'I am Village, trust my vote!', vi: 'Tôi phe Dân, hãy tin phiếu của tôi!' } },
  { id: 'need_info', text: { en: 'Any Seer info from last night?', vi: 'Đêm qua Tiên Tri có thông tin gì không?' } },
  { id: 'sus_quiet', text: { en: 'Quiet players seem suspicious.', vi: 'Những người im lặng rất đáng nghi.' } },
  { id: 'skip_vote', text: { en: 'Let us abstain / skip this vote.', vi: 'Ván này nên bỏ phiếu trắng / bỏ qua.' } },
  { id: 'protect_seer', text: { en: 'Guard, please watch the Seer!', vi: 'Bảo Vệ nhớ che chắn cho Tiên Tri nhé!' } },
  { id: 'gg', text: { en: 'Well played everyone!', vi: 'Mọi người chơi hay lắm!' } },
];

export const REACTION_EMOJIS = ['🐺', '🌕', '🕯️', '🛡️', '🔍', '⚖️', '💀', '👀'];

export interface AchievementDefinition {
  id: string;
  name: Record<Language, string>;
  description: Record<Language, string>;
  icon: string;
}

export const ACHIEVEMENT_DEFINITIONS: AchievementDefinition[] = [
  {
    id: 'first_blood_moon',
    name: { en: 'First Blood Moon', vi: 'Đêm Trăng Máu Đầu Tiên' },
    description: { en: 'Complete your first online match.', vi: 'Hoàn thành ván Ma Sói trực tuyến đầu tiên.' },
    icon: 'moon',
  },
  {
    id: 'village_savior',
    name: { en: 'Savior of the Village', vi: 'Người Bảo Vệ Ngôi Làng' },
    description: { en: 'Win a match on the Village team.', vi: 'Giành chiến thắng cùng phe Dân Làng.' },
    icon: 'shield',
  },
  {
    id: 'apex_predator',
    name: { en: 'Apex Predator', vi: 'Thủ Lĩnh Bầy Sói' },
    description: { en: 'Win a match as a Werewolf.', vi: 'Giành chiến thắng trong vai Ma Sói.' },
    icon: 'wolf',
  },
  {
    id: 'true_sight',
    name: { en: 'Oracle’s True Sight', vi: 'Con Mắt Sự Thật' },
    description: { en: 'Win a match as the Seer.', vi: 'Chiến thắng trong vai Tiên Tri.' },
    icon: 'eye',
  },
  {
    id: 'master_brewer',
    name: { en: 'Master Alchemist', vi: 'Bậc Thầy Dược Sư' },
    description: { en: 'Win a match as the Witch.', vi: 'Chiến thắng trong vai Phù Thủy.' },
    icon: 'flask',
  },
  {
    id: 'last_survivor',
    name: { en: 'Lone Survivor', vi: 'Kẻ Sống Sót Đơn Độc' },
    description: { en: 'Win a match as a Solo/Lovers faction.', vi: 'Giành chiến thắng cùng phe Đơn Độc hoặc Cặp Đôi.' },
    icon: 'crown',
  },
  {
    id: 'veteran_5',
    name: { en: 'Moonlit Veteran', vi: 'Cựu Chiến Binh Ánh Trăng' },
    description: { en: 'Play 5 complete matches.', vi: 'Tham gia hoàn chỉnh 5 ván đấu.' },
    icon: 'award',
  },
  {
    id: 'champion_10',
    name: { en: 'Legend of Duskwood', vi: 'Huyền Thoại Rừng Đêm' },
    description: { en: 'Achieve 10 career victories.', vi: 'Đạt 10 chiến thắng trong sự nghiệp.' },
    icon: 'trophy',
  },
];
