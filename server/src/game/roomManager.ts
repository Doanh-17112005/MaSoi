import crypto from 'node:crypto';
import type { WebSocket } from 'ws';
import {
  COUNTDOWN_DURATION_MS,
  MAX_PLAYERS_PER_ROOM,
  MIN_PLAYERS_TO_START,
  NITRO_COMBO_THRESHOLD,
  RECONNECT_GRACE_MS,
  calculateAccuracy,
  calculateProgress,
  calculateWpm,
  countPrefixMatches,
} from '../../../shared/gameLogic.js';
import { RACING_MAPS, POWERUPS, generateRandomChunk, pickParagraph } from '../../../shared/catalog.js';
import type {
  BattleStyle,
  DifficultyMode,
  GameMode,
  LanguageMode,
  PlayerPublicState,
  PowerUpType,
  PublicRoomSummary,
  RaceResultEntry,
  RoomChatMessage,
  RoomPublicState,
  RoomState,
  ServerWsMessage,
  VehicleCustomization,
} from '../../../shared/types.js';
import type { AppDatabase } from '../db.js';

interface InternalPlayer extends PlayerPublicState {
  ws: WebSocket | null;
  disconnectTimer: NodeJS.Timeout | null;
  lastUpdateAt: number;
  lastSeq: number;
  lastPowerUpAt: number;
  luckyCoinBonus: number;
  scoreMultiplier: number;
}

interface InternalRoom {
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
  durationSeconds: number;
  endsAt: number | null;
  raceTimer: NodeJS.Timeout | null;
  isRanked: boolean;
  survivalRound: number;
  bossHp: number;
  bossMaxHp: number;
  raceId: string | null;
  paragraph: string;
  countdownEndsAt: number | null;
  startedAt: number | null;
  countdownTimer: NodeJS.Timeout | null;
  finishOrderCounter: number;
  players: Map<string, InternalPlayer>;
  spectators: Map<string, WebSocket>;
  chatMessages: RoomChatMessage[];
}

export class RoomManager {
  private rooms = new Map<string, InternalRoom>();
  private userToRoom = new Map<string, string>();

  constructor(private readonly db: AppDatabase) { }

  private generateRoomCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for (let attempt = 0; attempt < 20; attempt++) {
      let code = '';
      for (let i = 0; i < 6; i++) {
        code += chars[Math.floor(Math.random() * chars.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    return crypto.randomBytes(3).toString('hex').toUpperCase();
  }

  private send(ws: WebSocket | null, msg: ServerWsMessage): void {
    if (!ws || ws.readyState !== 1) return;
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // Ignore send errors on closing sockets
    }
  }

  private broadcast(room: InternalRoom, msg: ServerWsMessage): void {
    const payload = JSON.stringify(msg);
    for (const p of room.players.values()) {
      if (p.ws && p.ws.readyState === 1) {
        try {
          p.ws.send(payload);
        } catch {
          // Ignore
        }
      }
    }
    for (const sws of room.spectators.values()) {
      if (sws.readyState === 1) {
        try {
          sws.send(payload);
        } catch {
          // Ignore
        }
      }
    }
  }

  private toPublicPlayer(p: InternalPlayer): PlayerPublicState {
    return {
      id: p.id,
      username: p.username,
      isHost: p.isHost,
      isReady: p.isReady,
      connected: p.connected,
      typedLength: p.typedLength,
      correctChars: p.correctChars,
      totalKeystrokes: p.totalKeystrokes,
      progress: p.progress,
      wpm: p.wpm,
      accuracy: p.accuracy,
      combo: p.combo,
      maxCombo: p.maxCombo,
      nitroActive: p.nitroActive,
      finished: p.finished,
      finishTimeMs: p.finishTimeMs,
      rank: p.rank,
      vehicle: p.vehicle,
      team: p.team ?? null,
      eliminated: p.eliminated ?? false,
      powerUpCharges: p.powerUpCharges ?? 0,
      activePowerUp: p.activePowerUp ?? null,
      powerUpExpiresAt: p.powerUpExpiresAt ?? null,
    };
  }

  public toPublicRoom(room: InternalRoom): RoomPublicState {
    return {
      code: room.code,
      name: room.name,
      isPublic: room.isPublic,
      state: room.state,
      hostId: room.hostId,
      maxPlayers: room.maxPlayers,
      mapId: room.mapId,
      difficulty: room.difficulty,
      language: room.language,
      gameMode: room.gameMode,
      battleStyle: room.battleStyle,
      durationSeconds: room.durationSeconds,
      endsAt: room.endsAt,
      isRanked: room.isRanked,
      survivalRound: room.survivalRound,
      bossHp: room.bossHp,
      bossMaxHp: room.bossMaxHp,
      raceId: room.raceId,
      paragraph: room.paragraph,
      countdownEndsAt: room.countdownEndsAt,
      startedAt: room.startedAt,
      players: Array.from(room.players.values()).map((p) => this.toPublicPlayer(p)),
      spectatorCount: room.spectators.size,
      chatMessages: room.chatMessages.slice(-30),
    };
  }

  public listPublicRooms(): PublicRoomSummary[] {
    const list: PublicRoomSummary[] = [];
    for (const room of this.rooms.values()) {
      if (!room.isPublic) continue;
      const host = room.players.get(room.hostId);
      list.push({
        code: room.code,
        name: room.name,
        state: room.state,
        playerCount: room.players.size,
        maxPlayers: room.maxPlayers,
        mapId: room.mapId,
        difficulty: room.difficulty,
        language: room.language,
        gameMode: room.gameMode,
        battleStyle: room.battleStyle,
        hostName: host?.username || 'Host',
      });
    }
    return list;
  }

  public getRoomCount(): number {
    return this.rooms.size;
  }

  public getConnectedPlayerCount(): number {
    let count = 0;
    for (const room of this.rooms.values()) {
      for (const p of room.players.values()) {
        if (p.connected) count++;
      }
    }
    return count;
  }

  public getUserRoom(userId: string): RoomPublicState | null {
    const code = this.userToRoom.get(userId);
    if (!code) return null;
    const room = this.rooms.get(code);
    return room ? this.toPublicRoom(room) : null;
  }

  public createRoom(
    userId: string,
    username: string,
    ws: WebSocket,
    opts?: {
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
  ): RoomPublicState {
    // Leave existing room if any
    this.leaveRoom(userId);

    const code = this.generateRoomCode();
    const mapId = RACING_MAPS.some((m) => m.id === opts?.mapId) ? opts!.mapId! : 'neon-city';
    const difficulty: DifficultyMode =
      opts?.difficulty && ['beginner', 'normal', 'advanced', 'expert'].includes(opts.difficulty)
        ? opts.difficulty
        : 'normal';
    const language: LanguageMode =
      opts?.language && ['en', 'vi', 'bilingual'].includes(opts.language) ? opts.language : 'en';
    const gameMode: GameMode =
      opts?.gameMode &&
      ['quick_race', 'duel_1v1', 'survival', 'relay', 'boss_battle', 'precision', 'sprint', 'marathon', 'custom'].includes(opts.gameMode)
        ? opts.gameMode
        : 'quick_race';
    const battleStyle: BattleStyle = opts?.battleStyle === 'arcade' ? 'arcade' : 'competitive';
    const maxPlayers =
      gameMode === 'duel_1v1'
        ? 2
        : Math.max(2, Math.min(MAX_PLAYERS_PER_ROOM, Number(opts?.maxPlayers || MAX_PLAYERS_PER_ROOM)));
    const roomName = (opts?.name || `${username}'s Race`).trim().slice(0, 32) || `${username}'s Race`;
    const vehicle = this.db.getUserCustomization(userId);

    const durationSeconds =
      typeof opts?.durationSeconds === 'number' && [0, 30, 60, 120].includes(opts.durationSeconds)
        ? opts.durationSeconds
        : 0;
    const room: InternalRoom = {
      code,
      name: roomName,
      isPublic: opts?.isPublic !== false,
      state: 'WAITING',
      hostId: userId,
      maxPlayers,
      mapId,
      difficulty,
      language,
      gameMode,
      battleStyle,
      durationSeconds,
      endsAt: null,
      raceTimer: null,
      isRanked: Boolean(opts?.isRanked),
      survivalRound: 1,
      bossHp: 1000,
      bossMaxHp: 1000,
      raceId: null,
      paragraph: '',
      countdownEndsAt: null,
      startedAt: null,
      countdownTimer: null,
      finishOrderCounter: 0,
      players: new Map(),
      spectators: new Map(),
      chatMessages: [],
    };

    const hostPlayer: InternalPlayer = this.createInternalPlayer(userId, username, true, ws, vehicle);
    room.players.set(userId, hostPlayer);
    this.rooms.set(code, room);
    this.userToRoom.set(userId, code);

    const pub = this.toPublicRoom(room);
    this.send(ws, { type: 'ROOM_STATE', room: pub, serverTime: Date.now() });
    return pub;
  }

  private createInternalPlayer(
    id: string,
    username: string,
    isHost: boolean,
    ws: WebSocket | null,
    vehicle: VehicleCustomization
  ): InternalPlayer {
    return {
      id,
      username,
      isHost,
      isReady: isHost, // Host is ready by default
      connected: true,
      typedLength: 0,
      correctChars: 0,
      totalKeystrokes: 0,
      progress: 0,
      wpm: 0,
      accuracy: 100,
      combo: 0,
      maxCombo: 0,
      nitroActive: false,
      finished: false,
      finishTimeMs: null,
      rank: null,
      vehicle,
      ws,
      disconnectTimer: null,
      lastUpdateAt: Date.now(),
      lastSeq: 0,
      lastPowerUpAt: 0,
      luckyCoinBonus: 0,
      scoreMultiplier: 1,
      team: null,
      eliminated: false,
      powerUpCharges: 0,
      activePowerUp: null,
      powerUpExpiresAt: null,
    };
  }

  public quickMatch(
    userId: string,
    username: string,
    ws: WebSocket,
    opts?: { gameMode?: GameMode; isRanked?: boolean }
  ): RoomPublicState {
    const desiredMode = opts?.gameMode || 'quick_race';
    const desiredRanked = Boolean(opts?.isRanked);
    for (const room of this.rooms.values()) {
      if (
        room.isPublic &&
        room.state === 'WAITING' &&
        room.players.size < room.maxPlayers &&
        room.gameMode === desiredMode &&
        room.isRanked === desiredRanked &&
        !room.players.has(userId)
      ) {
        const res = this.joinRoom(userId, username, room.code, ws);
        if (res.ok && res.room) return res.room;
      }
    }
    return this.createRoom(userId, username, ws, {
      name: desiredRanked ? `Ranked ${desiredMode}` : `Quick ${desiredMode}`,
      isPublic: true,
      gameMode: desiredMode,
      isRanked: desiredRanked,
    });
  }

  public joinRoom(
    userId: string,
    username: string,
    codeRaw: string,
    ws: WebSocket,
    asSpectator = false
  ): { ok: boolean; error?: string; room?: RoomPublicState } {
    const code = codeRaw.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: 'Room not found' };
    }

    if (asSpectator) {
      this.leaveRoom(userId);
      room.spectators.set(userId, ws);
      this.userToRoom.set(userId, code);
      const pub = this.toPublicRoom(room);
      this.send(ws, { type: 'ROOM_STATE', room: pub, serverTime: Date.now() });
      return { ok: true, room: pub };
    }

    // Reconnecting player already in this room
    const existing = room.players.get(userId);
    if (existing) {
      if (existing.disconnectTimer) {
        clearTimeout(existing.disconnectTimer);
        existing.disconnectTimer = null;
      }
      existing.ws = ws;
      existing.connected = true;
      existing.vehicle = this.db.getUserCustomization(userId);
      this.userToRoom.set(userId, code);
      const pub = this.toPublicRoom(room);
      this.broadcast(room, { type: 'ROOM_STATE', room: pub, serverTime: Date.now() });
      return { ok: true, room: pub };
    }

    if (room.state !== 'WAITING') {
      return { ok: false, error: 'Race already in progress' };
    }

    if (room.players.size >= room.maxPlayers) {
      return { ok: false, error: 'Room is full (max 5 players)' };
    }

    // Leave any previous room first
    const prevCode = this.userToRoom.get(userId);
    if (prevCode && prevCode !== code) {
      this.leaveRoom(userId);
    }

    const vehicle = this.db.getUserCustomization(userId);
    const player = this.createInternalPlayer(userId, username, false, ws, vehicle);
    room.players.set(userId, player);
    this.userToRoom.set(userId, code);

    const pub = this.toPublicRoom(room);
    this.broadcast(room, { type: 'ROOM_STATE', room: pub, serverTime: Date.now() });
    return { ok: true, room: pub };
  }

  public reconnectIfInRoom(userId: string, ws: WebSocket): RoomPublicState | null {
    const code = this.userToRoom.get(userId);
    if (!code) return null;
    const room = this.rooms.get(code);
    if (!room) {
      this.userToRoom.delete(userId);
      return null;
    }
    const player = room.players.get(userId);
    if (!player) {
      this.userToRoom.delete(userId);
      return null;
    }
    if (player.disconnectTimer) {
      clearTimeout(player.disconnectTimer);
      player.disconnectTimer = null;
    }
    player.ws = ws;
    player.connected = true;
    const pub = this.toPublicRoom(room);
    this.broadcast(room, { type: 'ROOM_STATE', room: pub, serverTime: Date.now() });
    return pub;
  }

  public leaveRoom(userId: string): void {
    const code = this.userToRoom.get(userId);
    if (!code) return;
    const room = this.rooms.get(code);
    this.userToRoom.delete(userId);
    if (!room) return;

    if (room.spectators.has(userId)) {
      const sws = room.spectators.get(userId) ?? null;
      room.spectators.delete(userId);
      this.send(sws, { type: 'LEFT_ROOM' });
      this.broadcast(room, {
        type: 'ROOM_STATE',
        room: this.toPublicRoom(room),
        serverTime: Date.now(),
      });
      return;
    }

    const player = room.players.get(userId);
    if (!player) return;

    if (player.disconnectTimer) {
      clearTimeout(player.disconnectTimer);
      player.disconnectTimer = null;
    }
    const leavingWs = player.ws;
    room.players.delete(userId);
    this.send(leavingWs, { type: 'LEFT_ROOM' });

    if (room.players.size === 0) {
      this.cleanupRoom(room);
      return;
    }

    // Transfer host if needed
    if (room.hostId === userId) {
      const nextHost = Array.from(room.players.values())[0];
      if (nextHost) {
        room.hostId = nextHost.id;
        nextHost.isHost = true;
        nextHost.isReady = true;
      }
    }

    this.broadcast(room, {
      type: 'ROOM_STATE',
      room: this.toPublicRoom(room),
      serverTime: Date.now(),
    });

    if (room.state === 'RACING') {
      this.checkRaceCompletion(room);
    }
  }

  public handleDisconnect(userId: string, ws: WebSocket): void {
    const code = this.userToRoom.get(userId);
    if (!code) return;
    const room = this.rooms.get(code);
    if (!room) return;
    const player = room.players.get(userId);
    if (!player || player.ws !== ws) return;

    player.ws = null;
    player.connected = false;

    if (room.state === 'WAITING' || room.state === 'FINISHED') {
      // Short grace period in lobby so page refresh can reconnect, or remove after 8s
      player.disconnectTimer = setTimeout(() => {
        if (!player.connected) {
          this.leaveRoom(userId);
        }
      }, 8000);
    } else {
      // Active race: 30s reconnect grace window
      player.disconnectTimer = setTimeout(() => {
        if (!player.connected) {
          this.leaveRoom(userId);
        }
      }, RECONNECT_GRACE_MS);
    }

    this.broadcast(room, {
      type: 'ROOM_STATE',
      room: this.toPublicRoom(room),
      serverTime: Date.now(),
    });
  }

  public setReady(userId: string, ready: boolean): { ok: boolean; error?: string } {
    const room = this.getRoomForUser(userId);
    if (!room) return { ok: false, error: 'Not in a room' };
    if (room.state !== 'WAITING') return { ok: false, error: 'Cannot change ready state now' };
    const player = room.players.get(userId);
    if (!player) return { ok: false, error: 'Player not found' };

    player.isReady = player.isHost ? true : Boolean(ready);
    player.vehicle = this.db.getUserCustomization(userId);
    this.broadcast(room, {
      type: 'ROOM_STATE',
      room: this.toPublicRoom(room),
      serverTime: Date.now(),
    });
    return { ok: true };
  }

  public updateSettings(
    userId: string,
    settings: {
      mapId?: string;
      difficulty?: DifficultyMode;
      language?: LanguageMode;
      gameMode?: GameMode;
      battleStyle?: BattleStyle;
      durationSeconds?: number;
      maxPlayers?: number;
      isPublic?: boolean;
    }
  ): { ok: boolean; error?: string } {
    const room = this.getRoomForUser(userId);
    if (!room) return { ok: false, error: 'Not in a room' };
    if (room.hostId !== userId) return { ok: false, error: 'Only host can change settings' };
    if (room.state !== 'WAITING') return { ok: false, error: 'Cannot change settings during race' };

    if (settings.mapId && RACING_MAPS.some((m) => m.id === settings.mapId)) {
      room.mapId = settings.mapId;
    }
    if (
      settings.difficulty &&
      ['beginner', 'normal', 'advanced', 'expert'].includes(settings.difficulty)
    ) {
      room.difficulty = settings.difficulty;
    }
    if (settings.language && ['en', 'vi', 'bilingual'].includes(settings.language)) {
      room.language = settings.language;
    }
    if (
      settings.gameMode &&
      ['quick_race', 'duel_1v1', 'survival', 'relay', 'boss_battle', 'precision', 'sprint', 'marathon', 'custom'].includes(settings.gameMode)
    ) {
      room.gameMode = settings.gameMode;
      if (room.gameMode === 'duel_1v1') {
        room.maxPlayers = 2;
      }
    }
    if (settings.battleStyle && ['competitive', 'arcade'].includes(settings.battleStyle)) {
      room.battleStyle = settings.battleStyle;
    }
    if (typeof settings.maxPlayers === 'number' && room.gameMode !== 'duel_1v1') {
      room.maxPlayers = Math.max(2, Math.min(MAX_PLAYERS_PER_ROOM, Math.floor(settings.maxPlayers)));
    }
    if (typeof settings.durationSeconds === 'number' && [0, 30, 60, 120].includes(settings.durationSeconds)) {
      room.durationSeconds = settings.durationSeconds;
    }
    if (typeof settings.isPublic === 'boolean') {
      room.isPublic = settings.isPublic;
    }

    this.broadcast(room, {
      type: 'ROOM_STATE',
      room: this.toPublicRoom(room),
      serverTime: Date.now(),
    });
    return { ok: true };
  }

  public kickPlayer(hostId: string, targetUserId: string): { ok: boolean; error?: string } {
    const room = this.getRoomForUser(hostId);
    if (!room) return { ok: false, error: 'Not in a room' };
    if (room.hostId !== hostId) return { ok: false, error: 'Only host can kick players' };
    if (targetUserId === hostId) return { ok: false, error: 'Cannot kick yourself' };
    if (!room.players.has(targetUserId)) return { ok: false, error: 'Player not in room' };
    this.leaveRoom(targetUserId);
    return { ok: true };
  }

  public activatePowerUp(userId: string, powerUp: PowerUpType): { ok: boolean; error?: string } {
    const room = this.getRoomForUser(userId);
    if (!room) return { ok: false, error: 'Not in a room' };
    if (room.battleStyle !== 'arcade') {
      return { ok: false, error: 'Power-ups are only enabled in Arcade Mode' };
    }
    if (room.state !== 'RACING') return { ok: false, error: 'Race is not active' };
    const player = room.players.get(userId);
    if (!player || player.finished) return { ok: false, error: 'Player cannot use power-up now' };

    const def = POWERUPS.find((p) => p.id === powerUp);
    if (!def) return { ok: false, error: 'Unknown power-up' };

    const now = Date.now();
    if ((player.powerUpCharges ?? 0) <= 0) {
      return { ok: false, error: 'No power-up charges earned yet (build a 20-char combo)' };
    }
    if (now - player.lastPowerUpAt < 4000) {
      return { ok: false, error: 'Power-up on cooldown' };
    }

    player.powerUpCharges = Math.max(0, (player.powerUpCharges ?? 0) - 1);
    player.lastPowerUpAt = now;
    player.activePowerUp = powerUp;
    player.powerUpExpiresAt = now + def.durationMs;

    if (powerUp === 'lucky_boost') {
      player.luckyCoinBonus = Math.min(30, player.luckyCoinBonus + 15);
    } else if (powerUp === 'overdrive' || powerUp === 'turbo_boost') {
      player.scoreMultiplier = Math.max(player.scoreMultiplier, powerUp === 'overdrive' ? 1.25 : 1.15);
    }

    this.broadcast(room, {
      type: 'RACE_PROGRESS',
      raceId: room.raceId!,
      players: Array.from(room.players.values()).map((p) => ({
        id: p.id,
        typedLength: p.typedLength,
        progress: p.progress,
        wpm: p.wpm,
        accuracy: p.accuracy,
        combo: p.combo,
        nitroActive: p.nitroActive,
        finished: p.finished,
        finishTimeMs: p.finishTimeMs,
        rank: p.rank,
        eliminated: p.eliminated,
        powerUpCharges: p.powerUpCharges,
        activePowerUp: p.activePowerUp,
        powerUpExpiresAt: p.powerUpExpiresAt,
      })),
      bossHp: room.gameMode === 'boss_battle' ? room.bossHp : undefined,
      serverTime: now,
    });
    return { ok: true };
  }

  public startRace(userId: string): { ok: boolean; error?: string } {
    const room = this.getRoomForUser(userId);
    if (!room) return { ok: false, error: 'Not in a room' };
    if (room.hostId !== userId) return { ok: false, error: 'Only the host can start the race' };
    if (room.state !== 'WAITING') return { ok: false, error: 'Race already started' };
    if (room.players.size < MIN_PLAYERS_TO_START) {
      return { ok: false, error: `Need at least ${MIN_PLAYERS_TO_START} players to start` };
    }

    const unready = Array.from(room.players.values()).filter((p) => !p.isHost && !p.isReady);
    if (unready.length > 0) {
      return { ok: false, error: 'All players must be ready before starting' };
    }

    room.state = 'COUNTDOWN';
    room.raceId = crypto.randomUUID();
    const isEndless = room.durationSeconds > 0;
    room.paragraph = pickParagraph(room.language, room.difficulty, room.gameMode, isEndless);
    room.finishOrderCounter = 0;
    room.bossMaxHp = 1000;
    room.bossHp = 1000;
    const now = Date.now();
    room.countdownEndsAt = now + COUNTDOWN_DURATION_MS;
    room.startedAt = null;
    room.endsAt = null;
    if (room.raceTimer) {
      clearTimeout(room.raceTimer);
      room.raceTimer = null;
    }

    let idx = 0;
    for (const p of room.players.values()) {
      p.typedLength = 0;
      p.correctChars = 0;
      p.totalKeystrokes = 0;
      p.progress = 0;
      p.wpm = 0;
      p.accuracy = 100;
      p.combo = 0;
      p.maxCombo = 0;
      p.nitroActive = false;
      p.finished = false;
      p.finishTimeMs = null;
      p.rank = null;
      p.lastSeq = 0;
      p.lastPowerUpAt = 0;
      p.luckyCoinBonus = 0;
      p.scoreMultiplier = 1;
      p.powerUpCharges = room.battleStyle === 'arcade' ? 1 : 0;
      p.activePowerUp = null;
      p.powerUpExpiresAt = null;
      p.eliminated = false;
      p.team = room.gameMode === 'relay' ? (idx % 2 === 0 ? 'A' : 'B') : null;
      p.vehicle = this.db.getUserCustomization(p.id);
      idx += 1;
    }

    this.broadcast(room, {
      type: 'RACE_COUNTDOWN',
      raceId: room.raceId,
      countdownEndsAt: room.countdownEndsAt,
      serverTime: now,
      paragraph: room.paragraph,
      mapId: room.mapId,
    });
    this.broadcast(room, {
      type: 'ROOM_STATE',
      room: this.toPublicRoom(room),
      serverTime: now,
    });

    if (room.countdownTimer) clearTimeout(room.countdownTimer);
    room.countdownTimer = setTimeout(() => {
      if (room.state !== 'COUNTDOWN' || !room.raceId) return;
      room.state = 'RACING';
      room.startedAt = Date.now();
      room.endsAt = room.durationSeconds > 0 ? room.startedAt + room.durationSeconds * 1000 : null;
      if (room.durationSeconds > 0) {
        room.raceTimer = setTimeout(() => {
          this.checkRaceCompletion(room, true);
        }, room.durationSeconds * 1000);
      }
      this.broadcast(room, {
        type: 'RACE_STARTED',
        raceId: room.raceId,
        startedAt: room.startedAt,
        endsAt: room.endsAt,
        serverTime: room.startedAt,
      });
      this.broadcast(room, {
        type: 'ROOM_STATE',
        room: this.toPublicRoom(room),
        serverTime: room.startedAt,
      });
    }, COUNTDOWN_DURATION_MS);

    return { ok: true };
  }

  public handleTypeUpdate(
    userId: string,
    payload: { raceId: string; typedText: string; seq?: number; keystrokeDelta?: number; hadError?: boolean }
  ): { ok: boolean; error?: string } {
    const room = this.getRoomForUser(userId);
    if (!room) return { ok: false, error: 'Not in a room' };
    if (room.state !== 'RACING' || !room.startedAt || !room.raceId) {
      return { ok: false, error: 'Race is not active' };
    }
    if (payload.raceId !== room.raceId) {
      return { ok: false, error: 'Mismatched raceId' };
    }
    const player = room.players.get(userId);
    if (!player) return { ok: false, error: 'Player not in room' };
    if (player.finished) return { ok: true };

    if (typeof payload.typedText !== 'string') {
      return { ok: false, error: 'Invalid typedText' };
    }

    if (typeof payload.seq === 'number') {
      if (!Number.isFinite(payload.seq) || payload.seq <= player.lastSeq) {
        return { ok: true }; // Ignore stale/out-of-order or duplicate sequenced packet
      }
      player.lastSeq = payload.seq;
    }

    const now = Date.now();
    const matched = countPrefixMatches(room.paragraph, payload.typedText);
    const delta = matched - player.typedLength;

    // Anti-cheat: reject sudden multi-word paste jumps
    if (delta > 25 && now - player.lastUpdateAt < 500) {
      return { ok: false, error: 'Paste or abnormal input burst rejected by server' };
    }

    player.lastUpdateAt = now;
    if (player.powerUpExpiresAt && now > player.powerUpExpiresAt) {
      player.activePowerUp = null;
      player.powerUpExpiresAt = null;
    }

    if (matched > player.typedLength) {
      const gained = matched - player.typedLength;
      const comboStep = player.activePowerUp === 'combo_multiplier' ? gained * 2 : gained;
      player.combo += comboStep;
      player.maxCombo = Math.max(player.maxCombo, player.combo);

      if (room.battleStyle === 'arcade' && Math.floor(player.combo / 20) > Math.floor((player.combo - comboStep) / 20)) {
        player.powerUpCharges = Math.min(2, (player.powerUpCharges ?? 0) + 1);
      }

      if (room.gameMode === 'boss_battle') {
        const dmg = gained * 8 + (player.nitroActive ? 4 : 0);
        room.bossHp = Math.max(0, room.bossHp - dmg);
      }
    }
    if (payload.hadError || payload.typedText.length > matched) {
      if (player.activePowerUp !== 'perfect_streak' && player.activePowerUp !== 'shield') {
        player.combo = 0;
      }
    }

    const keyDelta =
      typeof payload.keystrokeDelta === 'number' && payload.keystrokeDelta > 0 && payload.keystrokeDelta <= 10
        ? Math.floor(payload.keystrokeDelta)
        : Math.max(1, Math.abs(delta));

    player.typedLength = matched;
    player.correctChars = matched;
    player.totalKeystrokes = Math.max(player.correctChars, player.totalKeystrokes + (delta > 0 ? keyDelta : payload.hadError ? 1 : 0));

    let paragraphExtended = false;
    if (room.durationSeconds > 0 && room.paragraph.length - matched < 100) {
      room.paragraph = `${room.paragraph} ${generateRandomChunk(room.language, room.difficulty, 45)}`;
      paragraphExtended = true;
    }

    const elapsedMs = Math.max(1, now - room.startedAt);
    player.progress =
      room.durationSeconds > 0
        ? Math.min(99, Math.round((matched / Math.max(200, room.durationSeconds * 6)) * 100))
        : calculateProgress(matched, room.paragraph.length);
    player.wpm = calculateWpm(player.correctChars, elapsedMs);
    player.accuracy = calculateAccuracy(player.correctChars, player.totalKeystrokes);
    player.nitroActive = player.combo >= NITRO_COMBO_THRESHOLD && player.wpm >= 35;

    if (room.durationSeconds === 0 && matched >= room.paragraph.length) {
      player.finished = true;
      player.finishTimeMs = elapsedMs;
      room.finishOrderCounter += 1;
      player.rank = room.finishOrderCounter;
      player.progress = 100;
    }

    this.broadcast(room, {
      type: 'RACE_PROGRESS',
      raceId: room.raceId,
      paragraph: paragraphExtended ? room.paragraph : undefined,
      players: Array.from(room.players.values()).map((p) => ({
        id: p.id,
        typedLength: p.typedLength,
        progress: p.progress,
        wpm: p.wpm,
        accuracy: p.accuracy,
        combo: p.combo,
        nitroActive: p.nitroActive,
        finished: p.finished,
        finishTimeMs: p.finishTimeMs,
        rank: p.rank,
        eliminated: p.eliminated,
        powerUpCharges: p.powerUpCharges,
        activePowerUp: p.activePowerUp,
        powerUpExpiresAt: p.powerUpExpiresAt,
      })),
      bossHp: room.gameMode === 'boss_battle' ? room.bossHp : undefined,
      serverTime: now,
    });

    if (player.finished) {
      this.checkRaceCompletion(room);
    }

    return { ok: true };
  }

  private checkRaceCompletion(room: InternalRoom, forceEnd = false): void {
    if (room.state !== 'RACING' || !room.raceId) return;
    const players = Array.from(room.players.values());
    const connectedPlayers = players.filter((p) => p.connected);
    const allDone =
      forceEnd || (connectedPlayers.length > 0 && connectedPlayers.every((p) => p.finished));
    if (!allDone) return;

    if (room.raceTimer) {
      clearTimeout(room.raceTimer);
      room.raceTimer = null;
    }
    room.state = 'FINISHED';
    if (forceEnd) {
      for (const p of players) {
        p.finished = true;
        p.progress = 100;
        p.finishTimeMs = room.durationSeconds * 1000;
      }
    }
    const sorted = [...players].sort((a, b) => {
      if (forceEnd) {
        return b.correctChars - a.correctChars || b.wpm - a.wpm;
      }
      if (room.gameMode === 'precision') {
        const scoreA = a.accuracy * 0.7 + a.wpm * 0.3;
        const scoreB = b.accuracy * 0.7 + b.wpm * 0.3;
        return scoreB - scoreA;
      }
      if (a.finished && !b.finished) return -1;
      if (!a.finished && b.finished) return 1;
      if (a.rank !== null && b.rank !== null) return a.rank - b.rank;
      return b.progress - a.progress;
    });

    const results: RaceResultEntry[] = sorted.map((p, idx) => {
      const finalRank = room.gameMode === 'precision' ? idx + 1 : p.rank ?? idx + 1;
      p.rank = finalRank;
      const baseCoins = p.finished ? Math.max(25, 110 - (finalRank - 1) * 20) : 10;
      const speedBonus = p.finished ? Math.min(60, Math.floor(p.wpm / 2)) : 0;
      const accBonus = p.finished && p.accuracy >= 96 ? 20 : 0;
      const coinsEarned =
        Math.round((baseCoins + speedBonus + accBonus) * (p.scoreMultiplier || 1)) +
        (p.luckyCoinBonus || 0);
      const xpEarned =
        Math.round(
          ((p.finished ? 80 : 20) + (finalRank === 1 && p.finished ? 40 : 0) + Math.floor(p.wpm / 2)) *
            (p.scoreMultiplier || 1)
        );

      if (room.isRanked && sorted.length >= 2) {
        const mid = (sorted.length - 1) / 2;
        const mmrDelta = Math.round((mid - idx) * 18);
        this.db.applyRankedMmr(p.id, mmrDelta);
      }

      this.db.recordRaceResultIdempotent({
        raceId: room.raceId!,
        userId: p.id,
        mode: room.isRanked ? 'ranked' : 'multiplayer',
        roomCode: room.code,
        mapId: room.mapId,
        difficulty: room.difficulty,
        language: room.language,
        wpm: p.wpm,
        accuracy: p.accuracy,
        rank: finalRank,
        finishTimeMs: p.finishTimeMs,
        maxCombo: p.maxCombo,
        coinsEarned,
        xpEarned,
        isWin: finalRank === 1 && p.finished,
      });

      return {
        playerId: p.id,
        username: p.username,
        rank: finalRank,
        wpm: p.wpm,
        accuracy: p.accuracy,
        finishTimeMs: p.finishTimeMs,
        finished: p.finished,
        maxCombo: p.maxCombo,
        coinsEarned,
        xpEarned,
        vehicle: p.vehicle,
      };
    });

    const now = Date.now();
    this.broadcast(room, {
      type: 'RACE_FINISHED',
      raceId: room.raceId,
      results,
      serverTime: now,
    });
    this.broadcast(room, {
      type: 'ROOM_STATE',
      room: this.toPublicRoom(room),
      serverTime: now,
    });
  }

  public requestRematch(userId: string): { ok: boolean; error?: string } {
    const room = this.getRoomForUser(userId);
    if (!room) return { ok: false, error: 'Not in a room' };
    if (room.state !== 'FINISHED') {
      return { ok: false, error: 'Rematch is only available after the race finishes' };
    }

    room.state = 'WAITING';
    room.raceId = null;
    room.paragraph = '';
    room.countdownEndsAt = null;
    room.startedAt = null;
    room.finishOrderCounter = 0;

    for (const p of room.players.values()) {
      p.isReady = p.isHost;
      p.typedLength = 0;
      p.correctChars = 0;
      p.totalKeystrokes = 0;
      p.progress = 0;
      p.wpm = 0;
      p.accuracy = 100;
      p.combo = 0;
      p.maxCombo = 0;
      p.nitroActive = false;
      p.finished = false;
      p.finishTimeMs = null;
      p.rank = null;
      p.lastSeq = 0;
      p.vehicle = this.db.getUserCustomization(p.id);
    }

    this.broadcast(room, {
      type: 'ROOM_STATE',
      room: this.toPublicRoom(room),
      serverTime: Date.now(),
    });
    return { ok: true };
  }

  public sendChat(userId: string, textRaw: string, isPreset = false): { ok: boolean; error?: string } {
    const room = this.getRoomForUser(userId);
    if (!room) return { ok: false, error: 'Not in a room' };
    const player = room.players.get(userId);
    if (!player) return { ok: false, error: 'Player not found' };

    const text = textRaw.trim().slice(0, 140);
    if (!text) return { ok: false, error: 'Empty message' };

    const msg: RoomChatMessage = {
      id: crypto.randomUUID(),
      senderId: userId,
      senderName: player.username,
      text,
      isPreset: Boolean(isPreset),
      timestamp: Date.now(),
    };
    room.chatMessages.push(msg);
    if (room.chatMessages.length > 50) room.chatMessages.shift();

    this.broadcast(room, { type: 'ROOM_CHAT_MESSAGE', message: msg });
    return { ok: true };
  }

  private getRoomForUser(userId: string): InternalRoom | null {
    const code = this.userToRoom.get(userId);
    if (!code) return null;
    return this.rooms.get(code) ?? null;
  }

  private cleanupRoom(room: InternalRoom): void {
    if (room.countdownTimer) clearTimeout(room.countdownTimer);
    if (room.raceTimer) clearTimeout(room.raceTimer);
    for (const p of room.players.values()) {
      if (p.disconnectTimer) clearTimeout(p.disconnectTimer);
    }
    this.rooms.delete(room.code);
  }

  public dispose(): void {
    for (const room of this.rooms.values()) {
      if (room.countdownTimer) clearTimeout(room.countdownTimer);
      if (room.raceTimer) clearTimeout(room.raceTimer);
      for (const p of room.players.values()) {
        if (p.disconnectTimer) clearTimeout(p.disconnectTimer);
      }
    }
    this.rooms.clear();
    this.userToRoom.clear();
  }
}
