export type Language = 'vi' | 'en';

export type RoleId =
  | 'villager'
  | 'werewolf'
  | 'seer'
  | 'witch'
  | 'hunter'
  | 'guard'
  | 'cupid'
  | 'elder'
  | 'mayor'
  | 'jester'
  | 'serial_killer'
  | 'white_werewolf'
  | 'bodyguard';

export type TeamId = 'village' | 'werewolf' | 'lovers' | 'solo';

export type WinnerTeam =
  | 'village'
  | 'werewolf'
  | 'lovers'
  | 'jester'
  | 'serial_killer'
  | 'white_werewolf'
  | 'draw';

export type GamePhase =
  | 'LOBBY'
  | 'ROLE_ASSIGNMENT'
  | 'NIGHT'
  | 'NIGHT_RESOLUTION'
  | 'HUNTER_SHOT'
  | 'DAY_ANNOUNCEMENT'
  | 'DISCUSSION'
  | 'VOTING'
  | 'VOTE_RESOLUTION'
  | 'WIN_CHECK'
  | 'GAME_FINISHED';

export type NightStage = 'PACK_AND_ROLES' | 'WITCH_DECISION';

export type GameMode = 'classic' | 'beginner' | 'advanced' | 'chaos' | 'custom';

export type ModeratorMode = 'automated' | 'human';

export type TieRule = 'no_elimination' | 'revote' | 'host_decides';

export type ChatChannel = 'lobby' | 'public' | 'werewolf' | 'dead' | 'system';

export type DeathCause =
  | 'werewolf_attack'
  | 'white_werewolf_attack'
  | 'serial_killer_attack'
  | 'witch_poison'
  | 'day_vote'
  | 'hunter_shot'
  | 'lover_heartbreak'
  | 'bodyguard_sacrifice'
  | 'disconnect_forfeit';

export type NightActionType =
  | 'werewolf_kill'
  | 'white_wolf_kill'
  | 'seer_investigate'
  | 'guard_protect'
  | 'bodyguard_protect'
  | 'witch_heal'
  | 'witch_poison'
  | 'witch_skip'
  | 'cupid_link'
  | 'sk_kill'
  | 'skip';

export interface WitchRules {
  knowsWolfVictim: boolean;
  canSelfHeal: boolean;
  canUseBothPotionsSameNight: boolean;
  canPoisonSameAsHeal: boolean;
}

export interface GuardRules {
  canProtectSelf: boolean;
  allowConsecutiveSameTarget: boolean;
}

export interface HunterRules {
  triggerOnNightDeath: boolean;
  triggerOnDayVoteDeath: boolean;
  triggerOnWitchPoison: boolean;
  triggerOnLoverHeartbreak: boolean;
  targetCanBeProtected: boolean;
}

export interface CupidRules {
  allowSelfLink: boolean;
  allowCrossTeamLovers: boolean;
  loverDeathCascade: boolean;
  notifyLoversPrivately: boolean;
  crossTeamLoversWinCondition: boolean;
}

export interface RoomSettings {
  mode: GameMode;
  moderatorMode: ModeratorMode;
  isPublic: boolean;
  minPlayers: number;
  maxPlayers: number;
  roleComposition: Partial<Record<RoleId, number>>;
  roleRevealSeconds: number;
  nightDurationSeconds: number;
  dawnSeconds: number;
  discussionDurationSeconds: number;
  votingDurationSeconds: number;
  hunterShotSeconds: number;
  revealRoleOnDeath: boolean;
  allowSpectators: boolean;
  allowDeadChat: boolean;
  allowAbstain: boolean;
  allowVoteChange: boolean;
  tieRule: TieRule;
  seerResultMode: 'team' | 'exact_role';
  wolfTieRule: 'random' | 'no_kill';
  witchRules: WitchRules;
  guardRules: GuardRules;
  hunterRules: HunterRules;
  cupidRules: CupidRules;
  elderPunishVillage: boolean;
}

export interface RoleDefinition {
  id: RoleId;
  category: 'core' | 'expansion';
  team: TeamId;
  aura: 'good' | 'evil';
  nightPriority: number;
  hasNightAction: boolean;
  firstNightOnly?: boolean;
  accentColor: string;
  icon: string;
  name: Record<Language, string>;
  shortDescription: Record<Language, string>;
  description: Record<Language, string>;
  abilitySummary: Record<Language, string>;
  tips: Record<Language, string>;
}

export interface PublicPlayerView {
  id: string;
  username: string;
  displayName: string;
  avatarId: string;
  seatNumber: number;
  isHost: boolean;
  isModerator: boolean;
  isReady: boolean;
  connected: boolean;
  alive: boolean;
  role: RoleId | null;
  diedRound: number | null;
  deathCause: DeathCause | null;
  mayorRevealed: boolean;
  voteCount: number;
  votedForId: string | null;
  hasSubmittedVote: boolean;
}

export interface SeerInvestigationResult {
  round: number;
  targetId: string;
  targetName: string;
  resultType: 'team' | 'exact_role';
  resultValue: string;
}

export interface SubmittedNightActionView {
  actionType: NightActionType;
  targetId: string | null;
  secondTargetId: string | null;
}

export interface PrivatePlayerState {
  myRole: RoleId | null;
  myTeam: TeamId | null;
  teammateIds: string[];
  loverId: string | null;
  loverName: string | null;
  seerResults: SeerInvestigationResult[];
  witchPotions: {
    healRemaining: boolean;
    poisonRemaining: boolean;
  } | null;
  tonightWolfVictimId: string | null;
  lastGuardTargetId: string | null;
  lastBodyguardTargetId: string | null;
  elderLives: number | null;
  villagePowersDisabled: boolean;
  wolfVotes: Record<string, string | null>;
  myNightActions: SubmittedNightActionView[];
  myVote: string | null | undefined;
  canActNow: boolean;
  allowedActions: NightActionType[];
  validTargetIds: string[];
  pendingHunterShot: boolean;
  moderatorRoles?: Record<string, RoleId>;
}

export interface GameAnnouncement {
  id: string;
  round: number;
  phase: GamePhase;
  severity: 'info' | 'danger' | 'success' | 'warning';
  key: string;
  params: Record<string, string | number | boolean>;
  customText?: string;
  timestamp: number;
}

export interface GameLogEvent {
  id: string;
  round: number;
  phase: GamePhase;
  visibility: 'public' | 'werewolf' | 'private' | 'result_only';
  type: string;
  actorId?: string | null;
  targetId?: string | null;
  summaryKey: string;
  params: Record<string, string | number | boolean>;
  timestamp: number;
}

export interface ChatMessage {
  id: string;
  channel: ChatChannel;
  senderId: string;
  senderName: string;
  text: string;
  isPreset: boolean;
  timestamp: number;
}

export interface VoteTallyEntry {
  targetId: string | null;
  count: number;
  voterIds: string[];
}

export interface GameResultPlayer {
  playerId: string;
  username: string;
  displayName: string;
  avatarId: string;
  role: RoleId;
  team: TeamId;
  alive: boolean;
  won: boolean;
  diedRound: number | null;
  deathCause: DeathCause | null;
  isLover: boolean;
  killsInvolved: number;
  votesCast: number;
  xpEarned: number;
}

export interface RoundHistorySummary {
  round: number;
  nightDeaths: Array<{ playerId: string; username: string; role: RoleId; cause: DeathCause }>;
  dayElimination: { playerId: string; username: string; role: RoleId; cause: DeathCause } | null;
  dayExtraDeaths?: Array<{ playerId: string; username: string; role: RoleId; cause: DeathCause }>;
  votes: Array<{ voterId: string; voterName: string; targetId: string | null; targetName: string | null; weight: number }>;
  nightActions: Array<{ actorId: string; actorName: string; role: RoleId; actionType: NightActionType; targetName: string | null; secondTargetName?: string | null }>;
}

export interface GameResultSummary {
  gameId: string;
  roomCode: string;
  mode: GameMode;
  winningTeam: WinnerTeam;
  winReasonKey: string;
  roundsPlayed: number;
  startedAt: number;
  endedAt: number;
  players: GameResultPlayer[];
  roundHistory: RoundHistorySummary[];
  events: GameLogEvent[];
}

export interface RoomView {
  code: string;
  name: string;
  isPublic: boolean;
  phase: GamePhase;
  nightStage: NightStage | null;
  round: number;
  phaseEndsAt: number | null;
  paused: boolean;
  hostId: string;
  moderatorId: string | null;
  settings: RoomSettings;
  players: PublicPlayerView[];
  spectatorCount: number;
  isSpectator: boolean;
  announcements: GameAnnouncement[];
  publicEvents: GameLogEvent[];
  chatMessages: ChatMessage[];
  voteTallies: VoteTallyEntry[];
  revoteCandidateIds: string[] | null;
  pendingTieForModerator: string[] | null;
  hunterShooterId: string | null;
  skipDiscussionVoterIds: string[];
  privateState: PrivatePlayerState;
  gameId: string | null;
  result: GameResultSummary | null;
}

export interface PublicRoomSummary {
  code: string;
  name: string;
  phase: GamePhase;
  mode: GameMode;
  moderatorMode: ModeratorMode;
  playerCount: number;
  minPlayers: number;
  maxPlayers: number;
  spectatorCount: number;
  hostName: string;
}

export interface UserProfile {
  id: string;
  username: string;
  displayName: string;
  avatarId: string;
  bio: string;
  preferredLang: Language;
  xp: number;
  level: number;
  gamesPlayed: number;
  wins: number;
  losses: number;
  winRate: number;
  favoriteRoles: Array<{ roleId: RoleId; games: number; wins: number; winRate: number }>;
  roleStats: Array<{ roleId: RoleId; games: number; wins: number; winRate: number }>;
  achievements: Array<{ id: string; unlockedAt: number }>;
  recentMatches: Array<{
    gameId: string;
    roomCode: string | null;
    mode: GameMode;
    role: RoleId;
    winningTeam: WinnerTeam;
    won: boolean;
    roundsPlayed: number;
    endedAt: number;
  }>;
}

export interface FriendEntry {
  id: string;
  username: string;
  displayName: string;
  avatarId: string;
  status: 'accepted' | 'pending';
  online: boolean;
}

export interface RoomInvitationEntry {
  id: string;
  roomCode: string;
  roomName: string;
  fromUserId: string;
  fromUsername: string;
  createdAt: number;
}

export interface EmojiReactionPayload {
  id: string;
  senderId: string;
  senderName: string;
  targetId: string | null;
  emoji: string;
  timestamp: number;
}

export type ClientWsMessage =
  | { type: 'AUTH'; token: string }
  | { type: 'PING'; clientTime: number }
  | { type: 'LIST_ROOMS' }
  | { type: 'CREATE_ROOM'; name?: string; settings?: Partial<RoomSettings>; moderatorPlays?: boolean }
  | { type: 'QUICK_MATCH'; mode?: GameMode }
  | { type: 'JOIN_ROOM'; code: string; asSpectator?: boolean }
  | { type: 'LEAVE_ROOM' }
  | { type: 'SET_READY'; ready: boolean }
  | { type: 'UPDATE_SETTINGS'; settings: Partial<RoomSettings>; moderatorPlays?: boolean }
  | { type: 'KICK_PLAYER'; targetUserId: string }
  | { type: 'TRANSFER_HOST'; targetUserId: string }
  | { type: 'START_GAME' }
  | { type: 'SUBMIT_NIGHT_ACTION'; actionType: NightActionType; targetId: string | null; secondTargetId?: string | null }
  | { type: 'CAST_VOTE'; targetId: string | null }
  | { type: 'HUNTER_SHOOT'; targetId: string | null }
  | { type: 'SKIP_DISCUSSION' }
  | { type: 'SEND_CHAT'; channel: ChatChannel; text: string; isPreset?: boolean }
  | { type: 'SEND_REACTION'; emoji: string; targetId?: string | null }
  | { type: 'MOD_ADVANCE_PHASE' }
  | { type: 'MOD_TOGGLE_PAUSE' }
  | { type: 'MOD_ANNOUNCE'; text: string }
  | { type: 'MOD_RESOLVE_TIE'; targetId: string | null }
  | { type: 'REMATCH' }
  | { type: 'SEND_ROOM_INVITE'; targetUserId: string };

export type ServerWsMessage =
  | { type: 'AUTH_OK'; user: { id: string; username: string; displayName: string; avatarId: string; preferredLang: Language }; serverTime: number }
  | { type: 'PONG'; clientTime: number; serverTime: number }
  | { type: 'ROOM_LIST'; rooms: PublicRoomSummary[] }
  | { type: 'ROOM_STATE'; room: RoomView; serverTime: number }
  | { type: 'CHAT_MESSAGE'; message: ChatMessage }
  | { type: 'REACTION'; reaction: EmojiReactionPayload }
  | { type: 'ROOM_INVITE_RECEIVED'; invite: RoomInvitationEntry }
  | { type: 'LEFT_ROOM'; reason?: string }
  | { type: 'ERROR'; code: string; message: string };
