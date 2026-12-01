export type RoomState = 'WAITING' | 'COUNTDOWN' | 'RACING' | 'FINISHED';

export type DifficultyMode = 'beginner' | 'normal' | 'advanced' | 'expert';
export type LanguageMode = 'en' | 'vi' | 'bilingual';
export type GraphicsQuality = 'low' | 'medium' | 'high';
export type BattleStyle = 'competitive' | 'arcade';
export type GameMode =
  | 'quick_race'
  | 'duel_1v1'
  | 'survival'
  | 'relay'
  | 'boss_battle'
  | 'precision'
  | 'sprint'
  | 'marathon'
  | 'custom';

export type PowerUpType =
  | 'turbo_boost'
  | 'perfect_streak'
  | 'shield'
  | 'overdrive'
  | 'lucky_boost'
  | 'combo_multiplier';

export type VehicleRarity = 'common' | 'rare' | 'epic' | 'legendary';

export type VehicleCategory =
  | 'starter'
  | 'sports'
  | 'muscle'
  | 'supercar'
  | 'hypercar'
  | 'futuristic';

export interface VehicleCustomization {
  vehicleId: string;
  bodyColor: string;
  wheelStyle: string;
  decalId: string;
  stripeStyle: string;
  effectId: string;
  bodyKit?: string;
  spoiler?: string;
  underglow?: string;
  plateText?: string;
}

export interface PlayerPublicState {
  id: string;
  username: string;
  isHost: boolean;
  isReady: boolean;
  connected: boolean;
  typedLength: number;
  correctChars: number;
  totalKeystrokes: number;
  progress: number; // 0..100
  wpm: number;
  accuracy: number;
  combo: number;
  maxCombo: number;
  nitroActive: boolean;
  finished: boolean;
  finishTimeMs: number | null;
  rank: number | null;
  vehicle: VehicleCustomization;
  role?: 'player' | 'spectator';
  team?: 'A' | 'B' | null;
  eliminated?: boolean;
  powerUpCharges?: number;
  activePowerUp?: PowerUpType | null;
  powerUpExpiresAt?: number | null;
}

export interface RoomChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  isPreset: boolean;
  timestamp: number;
}

export interface RoomPublicState {
  code: string;
  name: string;
  isPublic: boolean;
  state: RoomState;
  hostId: string;
  maxPlayers: number;
  mapId: string;
  difficulty: DifficultyMode;
  language: LanguageMode;
  gameMode: GameMode;
  battleStyle: BattleStyle;
  durationSeconds?: number;
  endsAt?: number | null;
  isRanked?: boolean;
  survivalRound?: number;
  bossHp?: number;
  bossMaxHp?: number;
  raceId: string | null;
  paragraph: string;
  countdownEndsAt: number | null;
  startedAt: number | null;
  players: PlayerPublicState[];
  spectatorCount?: number;
  chatMessages: RoomChatMessage[];
}

export interface PublicRoomSummary {
  code: string;
  name: string;
  state: RoomState;
  playerCount: number;
  maxPlayers: number;
  mapId: string;
  difficulty: DifficultyMode;
  language: LanguageMode;
  gameMode: GameMode;
  battleStyle: BattleStyle;
  hostName: string;
}

export interface RaceResultEntry {
  playerId: string;
  username: string;
  rank: number;
  wpm: number;
  accuracy: number;
  finishTimeMs: number | null;
  finished: boolean;
  maxCombo: number;
  coinsEarned: number;
  xpEarned: number;
  vehicle: VehicleCustomization;
}

// Client -> Server WebSocket messages
export type ClientWsMessage =
  | { type: 'AUTH'; token: string }
  | { type: 'PING'; clientTime: number }
  | { type: 'LIST_ROOMS' }
  | {
      type: 'CREATE_ROOM';
      name?: string;
      isPublic?: boolean;
      mapId?: string;
      difficulty?: DifficultyMode;
      language?: LanguageMode;
      gameMode?: GameMode;
      battleStyle?: BattleStyle;
      durationSeconds?: number;
      maxPlayers?: number;
      isRanked?: boolean;
    }
  | { type: 'QUICK_MATCH'; gameMode?: GameMode; isRanked?: boolean }
  | { type: 'JOIN_ROOM'; code: string; asSpectator?: boolean }
  | { type: 'LEAVE_ROOM' }
  | { type: 'SET_READY'; ready: boolean }
  | {
      type: 'UPDATE_ROOM_SETTINGS';
      mapId?: string;
      difficulty?: DifficultyMode;
      language?: LanguageMode;
      gameMode?: GameMode;
      battleStyle?: BattleStyle;
      durationSeconds?: number;
      maxPlayers?: number;
      isPublic?: boolean;
    }
  | { type: 'START_RACE' }
  | { type: 'ACTIVATE_POWERUP'; powerUp: PowerUpType }
  | {
      type: 'TYPE_UPDATE';
      raceId: string;
      typedText: string;
      seq?: number;
      keystrokeDelta?: number;
      hadError?: boolean;
    }
  | { type: 'REMATCH' }
  | { type: 'ROOM_CHAT'; text: string; isPreset?: boolean }
  | { type: 'KICK_PLAYER'; targetUserId: string };

// Server -> Client WebSocket messages
export type ServerWsMessage =
  | {
      type: 'AUTH_OK';
      user: {
        id: string;
        username: string;
        coins: number;
        xp: number;
        level: number;
        rankTier: string;
      };
      serverTime: number;
    }
  | { type: 'PONG'; clientTime: number; serverTime: number }
  | { type: 'ROOM_LIST'; rooms: PublicRoomSummary[] }
  | { type: 'ROOM_STATE'; room: RoomPublicState; serverTime: number }
  | {
      type: 'RACE_COUNTDOWN';
      raceId: string;
      countdownEndsAt: number;
      serverTime: number;
      paragraph: string;
      mapId: string;
    }
  | {
      type: 'RACE_STARTED';
      raceId: string;
      startedAt: number;
      endsAt?: number | null;
      serverTime: number;
    }
  | {
      type: 'RACE_PROGRESS';
      raceId: string;
      paragraph?: string;
      players: Array<{
        id: string;
        typedLength: number;
        progress: number;
        wpm: number;
        accuracy: number;
        combo: number;
        nitroActive: boolean;
        finished: boolean;
        finishTimeMs: number | null;
        rank: number | null;
        eliminated?: boolean;
        powerUpCharges?: number;
        activePowerUp?: PowerUpType | null;
        powerUpExpiresAt?: number | null;
      }>;
      bossHp?: number;
      serverTime: number;
    }
  | {
      type: 'RACE_FINISHED';
      raceId: string;
      results: RaceResultEntry[];
      serverTime: number;
    }
  | { type: 'ROOM_CHAT_MESSAGE'; message: RoomChatMessage }
  | { type: 'LEFT_ROOM' }
  | { type: 'ERROR'; code: string; message: string };
