import crypto from 'node:crypto';
import type { WebSocket } from 'ws';
import { buildDefaultComposition, validateRoleComposition } from '../../../shared/roles.js';
import {
  DEFAULT_ROOM_SETTINGS,
  LOBBY_DISCONNECT_GRACE_MS,
  MAX_ALLOWED_PLAYERS,
  MIN_ALLOWED_PLAYERS,
  RECONNECT_GRACE_MS,
  createSettingsForMode,
  sanitizeRoomSettings,
} from '../../../shared/werewolfRules.js';
import type {
  ChatChannel,
  ChatMessage,
  EmojiReactionPayload,
  GameMode,
  GamePhase,
  GameResultSummary,
  NightActionType,
  PrivatePlayerState,
  PublicPlayerView,
  PublicRoomSummary,
  RoleId,
  RoomSettings,
  RoomView,
  ServerWsMessage,
} from '../../../shared/types.js';
import type { AppDatabase } from '../db.js';
import { WerewolfMatch } from './werewolfEngine.js';

interface RoomMember {
  id: string;
  username: string;
  displayName: string;
  avatarId: string;
  seatNumber: number;
  isHost: boolean;
  isReady: boolean;
  connected: boolean;
  ws: WebSocket | null;
  disconnectTimer: NodeJS.Timeout | null;
  chatTimestamps: number[];
  reactionTimestamps: number[];
}

interface InternalRoom {
  code: string;
  name: string;
  hostId: string;
  settings: RoomSettings;
  members: Map<string, RoomMember>;
  spectators: Map<string, WebSocket>;
  match: WerewolfMatch | null;
  chatMessages: ChatMessage[];
  phaseTimer: NodeJS.Timeout | null;
  phaseEndsAt: number | null;
  paused: boolean;
  pausedRemainingMs: number | null;
  resultPersisted: boolean;
}

const EMPTY_PRIVATE_STATE: PrivatePlayerState = {
  myRole: null,
  myTeam: null,
  teammateIds: [],
  loverId: null,
  loverName: null,
  seerResults: [],
  witchPotions: null,
  tonightWolfVictimId: null,
  lastGuardTargetId: null,
  lastBodyguardTargetId: null,
  elderLives: null,
  villagePowersDisabled: false,
  wolfVotes: {},
  myNightActions: [],
  myVote: undefined,
  canActNow: false,
  allowedActions: [],
  validTargetIds: [],
  pendingHunterShot: false,
};

export interface RoomManagerOptions {
  reconnectGraceMs?: number;
  lobbyDisconnectGraceMs?: number;
}

export class RoomManager {
  private rooms = new Map<string, InternalRoom>();
  private userToRoom = new Map<string, string>();
  private onlineUsers = new Map<string, WebSocket>();
  private readonly reconnectGraceMs: number;
  private readonly lobbyDisconnectGraceMs: number;

  constructor(private readonly db: AppDatabase, options?: RoomManagerOptions) {
    this.reconnectGraceMs = options?.reconnectGraceMs ?? RECONNECT_GRACE_MS;
    this.lobbyDisconnectGraceMs = options?.lobbyDisconnectGraceMs ?? LOBBY_DISCONNECT_GRACE_MS;
  }

  public registerOnlineSocket(userId: string, ws: WebSocket): void {
    const prev = this.onlineUsers.get(userId);
    if (prev && prev !== ws && prev.readyState === 1) {
      this.send(prev, {
        type: 'ERROR',
        code: 'SESSION_REPLACED',
        message: 'Connected from another tab or session.',
      });
      try {
        prev.close(4001, 'Session replaced');
      } catch {
        // Ignore
      }
    }
    this.onlineUsers.set(userId, ws);
    this.db.touchLastSeen(userId);
  }

  public isUserOnline(userId: string): boolean {
    const ws = this.onlineUsers.get(userId);
    return Boolean(ws && ws.readyState === 1);
  }

  public getRoomCount(): number {
    return this.rooms.size;
  }

  public getConnectedPlayerCount(): number {
    let count = 0;
    for (const room of this.rooms.values()) {
      for (const m of room.members.values()) {
        if (m.connected) count += 1;
      }
    }
    return count;
  }

  private generateRoomCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for (let attempt = 0; attempt < 25; attempt++) {
      let code = '';
      for (let i = 0; i < 6; i++) {
        code += chars[crypto.randomInt(0, chars.length)];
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
      // Ignore send failures on closing sockets
    }
  }

  private broadcastState(room: InternalRoom): void {
    const now = Date.now();
    for (const m of room.members.values()) {
      if (m.ws && m.ws.readyState === 1) {
        this.send(m.ws, {
          type: 'ROOM_STATE',
          room: this.buildRoomView(room, m.id, false),
          serverTime: now,
        });
      }
    }
    for (const [specId, sws] of room.spectators.entries()) {
      if (sws.readyState === 1) {
        this.send(sws, {
          type: 'ROOM_STATE',
          room: this.buildRoomView(room, specId, true),
          serverTime: now,
        });
      }
    }
  }

  private getAllowedChatForViewer(
    room: InternalRoom,
    viewerId: string,
    isSpectator: boolean
  ): ChatMessage[] {
    const blocked = this.db.getBlockedIdsSet(viewerId);
    const match = room.match;
    const matchPlayer = match?.players.get(viewerId);
    const isLivingWerewolf =
      matchPlayer &&
      matchPlayer.alive &&
      (matchPlayer.role === 'werewolf' || matchPlayer.role === 'white_werewolf');
    const isDeadPlayer = Boolean(match && matchPlayer && !matchPlayer.alive);
    const isFinished = match?.phase === 'GAME_FINISHED';

    return room.chatMessages
      .filter((msg) => {
        if (blocked.has(msg.senderId)) return false;
        if (msg.channel === 'lobby' || msg.channel === 'public' || msg.channel === 'system') {
          return true;
        }
        if (msg.channel === 'werewolf') {
          if (isSpectator) return false;
          return Boolean(isLivingWerewolf || isFinished);
        }
        if (msg.channel === 'dead') {
          if (isSpectator) return false;
          return Boolean(isDeadPlayer || isFinished);
        }
        return false;
      })
      .slice(-60);
  }

  public buildRoomView(room: InternalRoom, viewerId: string, isSpectator: boolean): RoomView {
    const match = room.match;
    const phase: GamePhase = match ? match.phase : 'LOBBY';

    const players: PublicPlayerView[] = match
      ? match.buildPublicPlayers()
      : Array.from(room.members.values()).map((m) => ({
          id: m.id,
          username: m.username,
          displayName: m.displayName,
          avatarId: m.avatarId,
          seatNumber: m.seatNumber,
          isHost: m.isHost,
          isModerator: room.settings.moderatorMode === 'human' && m.isHost,
          isReady: m.isReady,
          connected: m.connected,
          alive: true,
          role: null,
          diedRound: null,
          deathCause: null,
          mayorRevealed: false,
          voteCount: 0,
          votedForId: null,
          hasSubmittedVote: false,
        }));

    // Keep live connected state synced inside active matches
    if (match) {
      for (const pv of players) {
        const member = room.members.get(pv.id);
        if (member) {
          pv.connected = member.connected;
        }
      }
    }

    const privateState: PrivatePlayerState =
      match && !isSpectator
        ? match.buildPrivateState(viewerId)
        : { ...EMPTY_PRIVATE_STATE };

    const result: GameResultSummary | null =
      match && match.phase === 'GAME_FINISHED' ? match.buildResultSummary() : null;

    return {
      code: room.code,
      name: room.name,
      isPublic: room.settings.isPublic,
      phase,
      nightStage: match ? match.nightStage : null,
      round: match ? match.round : 0,
      phaseEndsAt: room.phaseEndsAt,
      paused: room.paused,
      hostId: room.hostId,
      moderatorId:
        match
          ? match.moderatorId
          : room.settings.moderatorMode === 'human'
          ? room.hostId
          : null,
      settings: room.settings,
      players,
      spectatorCount: room.spectators.size,
      isSpectator,
      announcements: match ? match.announcements : [],
      publicEvents: match ? match.getPublicEvents() : [],
      chatMessages: this.getAllowedChatForViewer(room, viewerId, isSpectator),
      voteTallies: match && match.phase === 'VOTING' ? match.getVoteTallies() : [],
      revoteCandidateIds: match ? match.revoteCandidateIds : null,
      pendingTieForModerator:
        match && match.moderatorId === viewerId ? match.pendingTieForModerator : null,
      hunterShooterId: match ? match.hunterShooterId : null,
      skipDiscussionVoterIds: match ? match.getSkipDiscussionVoterIds() : [],
      privateState,
      gameId: match ? match.gameId : null,
      result,
    };
  }

  public listPublicRooms(): PublicRoomSummary[] {
    const out: PublicRoomSummary[] = [];
    for (const room of this.rooms.values()) {
      if (!room.settings.isPublic) continue;
      const host = room.members.get(room.hostId);
      out.push({
        code: room.code,
        name: room.name,
        phase: room.match ? room.match.phase : 'LOBBY',
        mode: room.settings.mode,
        moderatorMode: room.settings.moderatorMode,
        playerCount: room.members.size,
        minPlayers: room.settings.minPlayers,
        maxPlayers: room.settings.maxPlayers,
        spectatorCount: room.spectators.size,
        hostName: host?.displayName || 'Host',
      });
    }
    return out;
  }

  public getPublicRoomSummary(codeRaw: string): PublicRoomSummary | null {
    const room = this.rooms.get(codeRaw.trim().toUpperCase());
    if (!room || !room.settings.isPublic) return null;
    const host = room.members.get(room.hostId);
    return {
      code: room.code,
      name: room.name,
      phase: room.match ? room.match.phase : 'LOBBY',
      mode: room.settings.mode,
      moderatorMode: room.settings.moderatorMode,
      playerCount: room.members.size,
      minPlayers: room.settings.minPlayers,
      maxPlayers: room.settings.maxPlayers,
      spectatorCount: room.spectators.size,
      hostName: host?.displayName || 'Host',
    };
  }

  public createRoom(
    userId: string,
    username: string,
    ws: WebSocket,
    opts?: { name?: string; settings?: Partial<RoomSettings> }
  ): RoomView {
    this.leaveRoom(userId);
    const dbUser = this.db.getUserById(userId);
    const displayName = dbUser?.display_name || username;
    const avatarId = dbUser?.avatar_id || 'lantern-villager';

    const mode: GameMode = opts?.settings?.mode || DEFAULT_ROOM_SETTINGS.mode;
    const settings = createSettingsForMode(mode, opts?.settings);
    const code = this.generateRoomCode();
    const roomName =
      (opts?.name || `${displayName}'s Village`).trim().slice(0, 36) ||
      `${displayName}'s Village`;

    const room: InternalRoom = {
      code,
      name: roomName,
      hostId: userId,
      settings,
      members: new Map(),
      spectators: new Map(),
      match: null,
      chatMessages: [],
      phaseTimer: null,
      phaseEndsAt: null,
      paused: false,
      pausedRemainingMs: null,
      resultPersisted: false,
    };

    room.members.set(userId, {
      id: userId,
      username,
      displayName,
      avatarId,
      seatNumber: 1,
      isHost: true,
      isReady: true,
      connected: true,
      ws,
      disconnectTimer: null,
      chatTimestamps: [],
      reactionTimestamps: [],
    });

    this.rooms.set(code, room);
    this.userToRoom.set(userId, code);
    this.db.upsertRoomRecord({
      code,
      name: roomName,
      hostId: userId,
      isPublic: settings.isPublic,
      settings,
      status: 'LOBBY',
    });

    const view = this.buildRoomView(room, userId, false);
    this.send(ws, { type: 'ROOM_STATE', room: view, serverTime: Date.now() });
    return view;
  }

  public quickMatch(
    userId: string,
    username: string,
    ws: WebSocket,
    mode?: GameMode
  ): RoomView {
    const desiredMode = mode || 'classic';
    for (const room of this.rooms.values()) {
      const cap =
        room.settings.moderatorMode === 'human'
          ? room.settings.maxPlayers + 1
          : room.settings.maxPlayers;
      if (
        room.settings.isPublic &&
        !room.match &&
        room.settings.mode === desiredMode &&
        room.members.size < cap &&
        !room.members.has(userId)
      ) {
        const res = this.joinRoom(userId, username, room.code, ws, false);
        if (res.ok && res.view) return res.view;
      }
    }
    return this.createRoom(userId, username, ws, {
      name: `Quick ${desiredMode.charAt(0).toUpperCase() + desiredMode.slice(1)}`,
      settings: { mode: desiredMode, isPublic: true },
    });
  }

  public joinRoom(
    userId: string,
    username: string,
    codeRaw: string,
    ws: WebSocket,
    asSpectator = false
  ): { ok: boolean; error?: string; view?: RoomView } {
    const code = codeRaw.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found' };

    // Reconnecting member already inside this room
    const existing = room.members.get(userId);
    if (existing && !asSpectator) {
      if (existing.disconnectTimer) {
        clearTimeout(existing.disconnectTimer);
        existing.disconnectTimer = null;
      }
      existing.ws = ws;
      existing.connected = true;
      const dbUser = this.db.getUserById(userId);
      if (dbUser) {
        existing.displayName = dbUser.display_name || username;
        existing.avatarId = dbUser.avatar_id || existing.avatarId;
      }
      this.userToRoom.set(userId, code);
      this.broadcastState(room);
      return { ok: true, view: this.buildRoomView(room, userId, false) };
    }

    if (asSpectator) {
      if (!room.settings.allowSpectators) {
        return { ok: false, error: 'Spectators are disabled in this room.' };
      }
      const prevCode = this.userToRoom.get(userId);
      if (prevCode && prevCode !== code) {
        this.leaveRoom(userId);
      } else if (existing) {
        return { ok: false, error: 'Already seated as a player in this room.' };
      }
      room.spectators.set(userId, ws);
      this.userToRoom.set(userId, code);
      this.broadcastState(room);
      return { ok: true, view: this.buildRoomView(room, userId, true) };
    }

    if (room.match && room.match.phase !== 'GAME_FINISHED') {
      return { ok: false, error: 'Game is already in progress.' };
    }
    if (room.match && room.match.phase === 'GAME_FINISHED') {
      return { ok: false, error: 'Match has finished; wait for host to return to lobby.' };
    }

    const memberCapacity =
      room.settings.moderatorMode === 'human'
        ? room.settings.maxPlayers + 1
        : room.settings.maxPlayers;
    if (room.members.size >= memberCapacity) {
      return { ok: false, error: `Room is full (${room.settings.maxPlayers} max players).` };
    }

    const prevCode = this.userToRoom.get(userId);
    if (prevCode && prevCode !== code) {
      this.leaveRoom(userId);
    }

    const dbUser = this.db.getUserById(userId);
    const usedSeats = new Set(Array.from(room.members.values()).map((m) => m.seatNumber));
    let seat = 1;
    while (usedSeats.has(seat)) seat += 1;

    room.members.set(userId, {
      id: userId,
      username,
      displayName: dbUser?.display_name || username,
      avatarId: dbUser?.avatar_id || 'lantern-villager',
      seatNumber: seat,
      isHost: false,
      isReady: false,
      connected: true,
      ws,
      disconnectTimer: null,
      chatTimestamps: [],
      reactionTimestamps: [],
    });
    this.userToRoom.set(userId, code);

    // Auto-scale role composition if in non-custom mode and member count matches valid count
    this.autoAdjustCompositionInLobby(room);
    this.broadcastState(room);
    return { ok: true, view: this.buildRoomView(room, userId, false) };
  }

  private autoAdjustCompositionInLobby(room: InternalRoom): void {
    if (room.match || room.settings.mode === 'custom') return;
    const playingCount = this.getPlayingCount(room);
    if (playingCount >= MIN_ALLOWED_PLAYERS && playingCount <= MAX_ALLOWED_PLAYERS) {
      room.settings.roleComposition = buildDefaultComposition(playingCount, room.settings.mode);
    }
  }

  private getPlayingCount(room: InternalRoom): number {
    return room.settings.moderatorMode === 'human'
      ? Math.max(0, room.members.size - 1)
      : room.members.size;
  }

  public reconnectIfInRoom(userId: string, ws: WebSocket): RoomView | null {
    const code = this.userToRoom.get(userId);
    if (!code) return null;
    const room = this.rooms.get(code);
    if (!room) {
      this.userToRoom.delete(userId);
      return null;
    }

    if (room.spectators.has(userId)) {
      room.spectators.set(userId, ws);
      this.broadcastState(room);
      return this.buildRoomView(room, userId, true);
    }

    const member = room.members.get(userId);
    if (!member) {
      this.userToRoom.delete(userId);
      return null;
    }
    if (member.disconnectTimer) {
      clearTimeout(member.disconnectTimer);
      member.disconnectTimer = null;
    }
    member.ws = ws;
    member.connected = true;
    this.broadcastState(room);
    return this.buildRoomView(room, userId, false);
  }

  public leaveRoom(userId: string, reason?: string): void {
    const code = this.userToRoom.get(userId);
    if (!code) return;
    const room = this.rooms.get(code);
    this.userToRoom.delete(userId);
    if (!room) return;

    if (room.spectators.has(userId)) {
      const sws = room.spectators.get(userId) ?? null;
      room.spectators.delete(userId);
      this.send(sws, { type: 'LEFT_ROOM', reason });
      this.broadcastState(room);
      return;
    }

    const member = room.members.get(userId);
    if (!member) return;
    if (member.disconnectTimer) {
      clearTimeout(member.disconnectTimer);
      member.disconnectTimer = null;
    }
    const leavingWs = member.ws;
    room.members.delete(userId);
    this.send(leavingWs, { type: 'LEFT_ROOM', reason });

    if (room.members.size === 0) {
      this.cleanupRoom(room);
      return;
    }

    const wasModerator = Boolean(room.match && room.match.moderatorId === userId);
    if (room.hostId === userId) {
      const nextHost = Array.from(room.members.values())[0];
      if (nextHost) {
        room.hostId = nextHost.id;
        nextHost.isHost = true;
        nextHost.isReady = true;
      }
    }

    if (room.match && room.match.phase !== 'GAME_FINISHED') {
      if (wasModerator) {
        room.match.handleModeratorLeft();
        if (room.paused) {
          room.paused = false;
          room.pausedRemainingMs = null;
        }
        if ((room.match.phase as GamePhase) === 'GAME_FINISHED') {
          this.onMatchFinished(room);
        } else if ((room.match.phase as GamePhase) === 'NIGHT') {
          this.scheduleNightTimer(room);
        }
      } else {
        const ended = room.match.handleDisconnectForfeit(userId);
        if (ended) {
          this.onMatchFinished(room);
        } else {
          this.checkAutoAdvanceAfterForfeit(room, userId);
        }
      }
    } else {
      this.autoAdjustCompositionInLobby(room);
    }

    this.broadcastState(room);
  }

  private checkAutoAdvanceAfterForfeit(room: InternalRoom, forfeitedUserId: string): void {
    const match = room.match;
    if (!match || match.phase === 'GAME_FINISHED') return;
    if (match.phase === 'NIGHT') {
      const stageChanged = match.advanceNightStageIfNeeded();
      if (stageChanged) {
        this.scheduleWitchTimer(room);
      } else if (match.isNightComplete()) {
        this.resolveNightAndAdvance(room);
      }
    } else if (match.phase === 'HUNTER_SHOT') {
      if (forfeitedUserId === match.hunterShooterId || match.getAlivePlayers().length === 0) {
        if (match.hunterShooterId) {
          match.submitHunterShot(match.hunterShooterId, null);
          this.scheduleAfterHunterShot(room);
        }
      }
    } else if (match.phase === 'DISCUSSION') {
      if (match.isSkipDiscussionMajorityReached()) {
        match.startVoting();
        this.scheduleVotingTimer(room);
      }
    } else if (match.phase === 'VOTING') {
      if (match.haveAllAliveVoted()) {
        this.resolveVotingAndAdvance(room);
      }
    }
  }

  public handleDisconnect(userId: string, ws: WebSocket): void {
    if (this.onlineUsers.get(userId) === ws) {
      this.onlineUsers.delete(userId);
    }
    const code = this.userToRoom.get(userId);
    if (!code) return;
    const room = this.rooms.get(code);
    if (!room) return;

    if (room.spectators.get(userId) === ws) {
      room.spectators.delete(userId);
      this.userToRoom.delete(userId);
      this.broadcastState(room);
      return;
    }

    const member = room.members.get(userId);
    if (!member || member.ws !== ws) return;

    member.ws = null;
    member.connected = false;

    const graceMs =
      room.match && room.match.phase !== 'GAME_FINISHED'
        ? this.reconnectGraceMs
        : this.lobbyDisconnectGraceMs;

    if (member.disconnectTimer) clearTimeout(member.disconnectTimer);
    member.disconnectTimer = setTimeout(() => {
      if (!member.connected) {
        this.leaveRoom(userId, 'disconnected');
      }
    }, graceMs);

    this.broadcastState(room);
  }

  public setReady(userId: string, ready: boolean): { ok: boolean; error?: string } {
    const room = this.getRoomForUser(userId);
    if (!room) return { ok: false, error: 'Not in a room' };
    if (room.match) return { ok: false, error: 'Match already started' };
    const member = room.members.get(userId);
    if (!member) return { ok: false, error: 'Only seated players can toggle ready' };

    member.isReady = member.isHost ? true : Boolean(ready);
    this.broadcastState(room);
    return { ok: true };
  }

  public updateSettings(
    userId: string,
    patch: Partial<RoomSettings>
  ): { ok: boolean; error?: string } {
    const room = this.getRoomForUser(userId);
    if (!room) return { ok: false, error: 'Not in a room' };
    if (room.hostId !== userId) return { ok: false, error: 'Only host can change room settings' };
    if (room.match) return { ok: false, error: 'Cannot change settings while game is active' };

    const prevMode = room.settings.mode;
    const nextSettings = sanitizeRoomSettings(room.settings, patch);

    // If mode changed to a preset without explicit roleComposition, build balanced composition for current count
    if (
      patch.mode &&
      patch.mode !== prevMode &&
      patch.mode !== 'custom' &&
      !patch.roleComposition
    ) {
      const targetCount = Math.max(nextSettings.minPlayers, this.getPlayingCount(room));
      nextSettings.roleComposition = buildDefaultComposition(
        Math.min(nextSettings.maxPlayers, Math.max(MIN_ALLOWED_PLAYERS, targetCount)),
        nextSettings.mode
      );
    }

    room.settings = nextSettings;
    this.db.upsertRoomRecord({
      code: room.code,
      name: room.name,
      hostId: room.hostId,
      isPublic: room.settings.isPublic,
      settings: room.settings,
      status: 'LOBBY',
    });
    this.broadcastState(room);
    return { ok: true };
  }

  public kickPlayer(hostId: string, targetUserId: string): { ok: boolean; error?: string } {
    const room = this.getRoomForUser(hostId);
    if (!room) return { ok: false, error: 'Not in a room' };
    if (room.hostId !== hostId) return { ok: false, error: 'Only host can kick players' };
    if (targetUserId === hostId) return { ok: false, error: 'Cannot kick yourself' };
    if (room.match && room.match.phase !== 'GAME_FINISHED') {
      return { ok: false, error: 'Cannot kick players during an active match' };
    }
    if (!room.members.has(targetUserId) && !room.spectators.has(targetUserId)) {
      return { ok: false, error: 'Target player not found in room' };
    }
    this.leaveRoom(targetUserId, 'kicked');
    return { ok: true };
  }

  public transferHost(hostId: string, targetUserId: string): { ok: boolean; error?: string } {
    const room = this.getRoomForUser(hostId);
    if (!room) return { ok: false, error: 'Not in a room' };
    if (room.hostId !== hostId) return { ok: false, error: 'Only host can transfer host' };
    if (room.match) return { ok: false, error: 'Cannot transfer host during an active match' };
    const target = room.members.get(targetUserId);
    const currentHost = room.members.get(hostId);
    if (!target || !currentHost) return { ok: false, error: 'Target player not in room' };

    currentHost.isHost = false;
    currentHost.isReady = true;
    target.isHost = true;
    target.isReady = true;
    room.hostId = targetUserId;
    this.broadcastState(room);
    return { ok: true };
  }

  public startGame(hostId: string): { ok: boolean; error?: string } {
    const room = this.getRoomForUser(hostId);
    if (!room) return { ok: false, error: 'Not in a room' };
    if (room.hostId !== hostId) return { ok: false, error: 'Only host can start the game' };
    if (room.match) return { ok: false, error: 'Game already started' };

    const isHumanMod = room.settings.moderatorMode === 'human';
    const membersList = Array.from(room.members.values());
    const unready = membersList.filter((m) => !m.isHost && !m.isReady);
    if (unready.length > 0) {
      return { ok: false, error: 'All players must be ready before starting' };
    }

    const activeCount = membersList.filter((m) => !(isHumanMod && m.isHost)).length;
    if (activeCount < room.settings.minPlayers) {
      return {
        ok: false,
        error: `Need at least ${room.settings.minPlayers} active players to start`,
      };
    }
    if (activeCount > room.settings.maxPlayers) {
      return {
        ok: false,
        error: `Room allows at most ${room.settings.maxPlayers} active players`,
      };
    }

    // Ensure composition matches activeCount; if not custom and mismatched, auto-balance
    let check = validateRoleComposition(room.settings.roleComposition, activeCount);
    if (!check.ok && room.settings.mode !== 'custom') {
      room.settings.roleComposition = buildDefaultComposition(activeCount, room.settings.mode);
      check = validateRoleComposition(room.settings.roleComposition, activeCount);
    }
    if (!check.ok) {
      return { ok: false, error: check.error || 'Invalid role composition' };
    }

    const participants = membersList.map((m) => ({
      id: m.id,
      username: m.username,
      displayName: m.displayName,
      avatarId: m.avatarId,
      seatNumber: m.seatNumber,
      isHost: m.isHost,
      isModerator: isHumanMod && m.isHost,
      isReady: m.isReady,
      connected: m.connected,
    }));

    const match = new WerewolfMatch({
      roomCode: room.code,
      settings: room.settings,
      participants,
    });

    room.match = match;
    room.resultPersisted = false;
    room.paused = false;
    room.pausedRemainingMs = null;

    this.db.createGameSession({
      gameId: match.gameId,
      roomCode: room.code,
      settings: room.settings,
      startedAt: match.startedAt,
      players: Array.from(membersList).map((m) => {
        const mp = match.players.get(m.id);
        return {
          userId: m.id,
          username: m.username,
          displayName: m.displayName,
          seatNumber: m.seatNumber,
          isModerator: isHumanMod && m.isHost,
          roleId: mp?.role,
          teamId: mp?.team,
        };
      }),
    });

    this.db.upsertRoomRecord({
      code: room.code,
      name: room.name,
      hostId: room.hostId,
      isPublic: room.settings.isPublic,
      settings: room.settings,
      status: 'IN_PROGRESS',
    });

    this.schedulePhaseTimer(room, room.settings.roleRevealSeconds * 1000, () => {
      if (!room.match || room.match.phase !== 'ROLE_ASSIGNMENT') return;
      room.match.startFirstNight();
      this.scheduleNightTimer(room);
      this.broadcastState(room);
    });

    this.broadcastState(room);
    return { ok: true };
  }

  private schedulePhaseTimer(room: InternalRoom, durationMs: number, cb: () => void): void {
    if (room.phaseTimer) {
      clearTimeout(room.phaseTimer);
      room.phaseTimer = null;
    }
    const safeDuration = Math.max(100, durationMs);
    room.phaseEndsAt = Date.now() + safeDuration;
    room.paused = false;
    room.pausedRemainingMs = null;
    room.phaseTimer = setTimeout(() => {
      room.phaseTimer = null;
      room.phaseEndsAt = null;
      cb();
    }, safeDuration);
  }

  private scheduleNightTimer(room: InternalRoom): void {
    const match = room.match;
    if (!match || match.phase !== 'NIGHT') return;

    const totalMs = room.settings.nightDurationSeconds * 1000;
    if (match.hasPendingWitchStage()) {
      const stage1Ms = Math.max(2000, Math.round(totalMs * 0.65));
      this.schedulePhaseTimer(room, stage1Ms, () => {
        if (!room.match || room.match.phase !== 'NIGHT') return;
        const moved = room.match.forceEnterWitchStageIfPending();
        if (moved) {
          this.scheduleWitchTimer(room);
          this.broadcastState(room);
        } else {
          this.resolveNightAndAdvance(room);
        }
      });
    } else {
      this.schedulePhaseTimer(room, totalMs, () => {
        this.resolveNightAndAdvance(room);
      });
    }
  }

  private scheduleWitchTimer(room: InternalRoom): void {
    const totalMs = room.settings.nightDurationSeconds * 1000;
    const witchMs = Math.max(2000, Math.round(totalMs * 0.35));
    this.schedulePhaseTimer(room, witchMs, () => {
      this.resolveNightAndAdvance(room);
    });
  }

  private resolveNightAndAdvance(room: InternalRoom): void {
    const match = room.match;
    if (!match || match.phase !== 'NIGHT') return;

    const res = match.resolveNight();
    if (res.phase === 'GAME_FINISHED') {
      this.onMatchFinished(room);
    } else if (res.phase === 'HUNTER_SHOT') {
      this.schedulePhaseTimer(room, room.settings.hunterShotSeconds * 1000, () => {
        if (!room.match || room.match.phase !== 'HUNTER_SHOT' || !room.match.hunterShooterId) return;
        room.match.submitHunterShot(room.match.hunterShooterId, null);
        this.scheduleAfterHunterShot(room);
      });
    } else if (res.phase === 'DAY_ANNOUNCEMENT') {
      this.scheduleDawnTimer(room);
    }
    this.broadcastState(room);
  }

  private scheduleDawnTimer(room: InternalRoom): void {
    this.schedulePhaseTimer(room, room.settings.dawnSeconds * 1000, () => {
      const match = room.match;
      if (!match || match.phase !== 'DAY_ANNOUNCEMENT') return;
      match.advanceFromDawn();
      this.scheduleDiscussionTimer(room);
      this.broadcastState(room);
    });
  }

  private scheduleDiscussionTimer(room: InternalRoom): void {
    this.schedulePhaseTimer(room, room.settings.discussionDurationSeconds * 1000, () => {
      const match = room.match;
      if (!match || match.phase !== 'DISCUSSION') return;
      match.startVoting();
      this.scheduleVotingTimer(room);
      this.broadcastState(room);
    });
  }

  private scheduleVotingTimer(room: InternalRoom): void {
    this.schedulePhaseTimer(room, room.settings.votingDurationSeconds * 1000, () => {
      this.resolveVotingAndAdvance(room);
    });
  }

  private resolveVotingAndAdvance(room: InternalRoom): void {
    const match = room.match;
    if (!match || match.phase !== 'VOTING') return;

    const res = match.resolveVoting();
    if (res.phase === 'GAME_FINISHED') {
      this.onMatchFinished(room);
    } else if (res.phase === 'VOTING') {
      // Revote triggered
      this.scheduleVotingTimer(room);
    } else if (res.phase === 'HUNTER_SHOT') {
      this.schedulePhaseTimer(room, room.settings.hunterShotSeconds * 1000, () => {
        if (!room.match || room.match.phase !== 'HUNTER_SHOT' || !room.match.hunterShooterId) return;
        room.match.submitHunterShot(room.match.hunterShooterId, null);
        this.scheduleAfterHunterShot(room);
      });
    } else if (res.phase === 'NIGHT') {
      this.scheduleNightTimer(room);
    } else if (res.phase === 'VOTE_RESOLUTION' && match.pendingTieForModerator) {
      // Waiting for human moderator to break tie; clear timer
      if (room.phaseTimer) {
        clearTimeout(room.phaseTimer);
        room.phaseTimer = null;
      }
      room.phaseEndsAt = null;
    }
    this.broadcastState(room);
  }

  private scheduleAfterHunterShot(room: InternalRoom): void {
    const match = room.match;
    if (!match) return;
    if (match.phase === 'GAME_FINISHED') {
      this.onMatchFinished(room);
    } else if (match.phase === 'DAY_ANNOUNCEMENT') {
      this.scheduleDawnTimer(room);
    } else if (match.phase === 'NIGHT') {
      this.scheduleNightTimer(room);
    }
    this.broadcastState(room);
  }

  private onMatchFinished(room: InternalRoom): void {
    if (room.phaseTimer) {
      clearTimeout(room.phaseTimer);
      room.phaseTimer = null;
    }
    room.phaseEndsAt = null;
    room.paused = false;
    room.pausedRemainingMs = null;

    if (!room.match || room.resultPersisted) return;
    const summary = room.match.buildResultSummary();
    if (!summary) return;

    room.resultPersisted = true;
    this.db.recordGameResultIdempotent(
      summary,
      room.match.rawVotes,
      room.match.rawNightActions,
      room.match.getLoversMap()
    );
    this.db.upsertRoomRecord({
      code: room.code,
      name: room.name,
      hostId: room.hostId,
      isPublic: room.settings.isPublic,
      settings: room.settings,
      status: 'FINISHED',
    });
  }

  public submitNightAction(
    userId: string,
    actionType: NightActionType,
    targetId: string | null,
    secondTargetId?: string | null
  ): { ok: boolean; error?: string } {
    const room = this.getRoomForUser(userId);
    if (!room || !room.match) return { ok: false, error: 'No active match in room' };

    const res = room.match.submitNightAction(
      userId,
      actionType,
      targetId ?? null,
      secondTargetId ?? null
    );
    if (!res.ok) return res;

    if (res.nightComplete) {
      this.resolveNightAndAdvance(room);
    } else if (res.stageAdvanced) {
      this.scheduleWitchTimer(room);
      this.broadcastState(room);
    } else {
      this.broadcastState(room);
    }
    return { ok: true };
  }

  public castVote(userId: string, targetId: string | null): { ok: boolean; error?: string } {
    const room = this.getRoomForUser(userId);
    if (!room || !room.match) return { ok: false, error: 'No active match in room' };

    const res = room.match.castVote(userId, targetId ?? null);
    if (!res.ok) return res;

    if (res.allVoted && room.settings.allowVoteChange === false) {
      this.resolveVotingAndAdvance(room);
    } else if (res.allVoted) {
      // Shorten remaining vote timer to 1.5s if everyone voted, allowing brief last-second check or instant resolve
      this.resolveVotingAndAdvance(room);
    } else {
      this.broadcastState(room);
    }
    return { ok: true };
  }

  public submitHunterShot(userId: string, targetId: string | null): { ok: boolean; error?: string } {
    const room = this.getRoomForUser(userId);
    if (!room || !room.match) return { ok: false, error: 'No active match in room' };

    const res = room.match.submitHunterShot(userId, targetId ?? null);
    if (!res.ok) return res;

    this.scheduleAfterHunterShot(room);
    return { ok: true };
  }

  public skipDiscussion(userId: string): { ok: boolean; error?: string } {
    const room = this.getRoomForUser(userId);
    if (!room || !room.match) return { ok: false, error: 'No active match in room' };

    const res = room.match.toggleSkipDiscussion(userId);
    if (!res.ok) return res;

    if (res.majorityReached && room.match.phase === 'DISCUSSION') {
      room.match.startVoting();
      this.scheduleVotingTimer(room);
    }
    this.broadcastState(room);
    return { ok: true };
  }

  // Human Moderator Controls
  public modAdvancePhase(userId: string): { ok: boolean; error?: string } {
    const room = this.getRoomForUser(userId);
    if (!room || !room.match) return { ok: false, error: 'No active match' };
    if (room.match.moderatorId !== userId) {
      return { ok: false, error: 'Only a non-playing human moderator can advance phases.' };
    }
    const m = room.match;
    if (m.phase === 'ROLE_ASSIGNMENT') {
      m.startFirstNight();
      this.scheduleNightTimer(room);
      this.broadcastState(room);
      return { ok: true };
    }
    if (m.phase === 'NIGHT') {
      if (m.forceEnterWitchStageIfPending()) {
        this.scheduleWitchTimer(room);
        this.broadcastState(room);
        return { ok: true };
      }
      this.resolveNightAndAdvance(room);
      return { ok: true };
    }
    if (m.phase === 'DAY_ANNOUNCEMENT') {
      m.advanceFromDawn();
      this.scheduleDiscussionTimer(room);
      this.broadcastState(room);
      return { ok: true };
    }
    if (m.phase === 'DISCUSSION') {
      m.startVoting();
      this.scheduleVotingTimer(room);
      this.broadcastState(room);
      return { ok: true };
    }
    if (m.phase === 'VOTING') {
      this.resolveVotingAndAdvance(room);
      return { ok: true };
    }
    return { ok: false, error: `Cannot manually advance from ${m.phase}` };
  }

  public modTogglePause(userId: string): { ok: boolean; error?: string } {
    const room = this.getRoomForUser(userId);
    if (!room || !room.match) return { ok: false, error: 'No active match' };
    if (room.match.moderatorId !== userId) {
      return { ok: false, error: 'Only a non-playing human moderator can pause timers.' };
    }
    if (!room.paused) {
      const rem = room.phaseEndsAt ? Math.max(1000, room.phaseEndsAt - Date.now()) : 15000;
      if (room.phaseTimer) {
        clearTimeout(room.phaseTimer);
        room.phaseTimer = null;
      }
      room.phaseEndsAt = null;
      room.paused = true;
      room.pausedRemainingMs = rem;
      this.broadcastState(room);
      return { ok: true };
    } else {
      const rem = room.pausedRemainingMs ?? 15000;
      room.paused = false;
      room.pausedRemainingMs = null;
      const phase = room.match.phase;
      this.schedulePhaseTimer(room, rem, () => {
        if (phase === 'ROLE_ASSIGNMENT' && room.match?.phase === 'ROLE_ASSIGNMENT') {
          room.match.startFirstNight();
          this.scheduleNightTimer(room);
          this.broadcastState(room);
        } else if (phase === 'NIGHT') {
          this.resolveNightAndAdvance(room);
        } else if (phase === 'DAY_ANNOUNCEMENT' && room.match?.phase === 'DAY_ANNOUNCEMENT') {
          room.match.advanceFromDawn();
          this.scheduleDiscussionTimer(room);
          this.broadcastState(room);
        } else if (phase === 'DISCUSSION' && room.match?.phase === 'DISCUSSION') {
          room.match.startVoting();
          this.scheduleVotingTimer(room);
          this.broadcastState(room);
        } else if (phase === 'VOTING') {
          this.resolveVotingAndAdvance(room);
        }
      });
      this.broadcastState(room);
      return { ok: true };
    }
  }

  public modAnnounce(userId: string, textRaw: string): { ok: boolean; error?: string } {
    const room = this.getRoomForUser(userId);
    if (!room || !room.match) return { ok: false, error: 'No active match' };
    if (room.match.moderatorId !== userId) {
      return { ok: false, error: 'Only a non-playing human moderator can send moderator announcements.' };
    }
    const text = textRaw.trim().slice(0, 200);
    if (!text) return { ok: false, error: 'Announcement text required' };

    room.match.announcements.push({
      id: crypto.randomUUID(),
      round: room.match.round,
      phase: room.match.phase,
      severity: 'info',
      key: 'ann_custom_moderator',
      params: {},
      customText: text,
      timestamp: Date.now(),
    });
    this.broadcastState(room);
    return { ok: true };
  }

  public modResolveTie(userId: string, targetId: string | null): { ok: boolean; error?: string } {
    const room = this.getRoomForUser(userId);
    if (!room || !room.match) return { ok: false, error: 'No active match' };
    const res = room.match.resolveTieByModerator(userId, targetId ?? null);
    if (!res.ok) return res;

    if (room.match.phase === 'GAME_FINISHED') {
      this.onMatchFinished(room);
    } else if (room.match.phase === 'HUNTER_SHOT') {
      this.schedulePhaseTimer(room, room.settings.hunterShotSeconds * 1000, () => {
        if (!room.match || room.match.phase !== 'HUNTER_SHOT' || !room.match.hunterShooterId) return;
        room.match.submitHunterShot(room.match.hunterShooterId, null);
        this.scheduleAfterHunterShot(room);
      });
    } else if (room.match.phase === 'NIGHT') {
      this.scheduleNightTimer(room);
    }
    this.broadcastState(room);
    return { ok: true };
  }

  public rematch(userId: string): { ok: boolean; error?: string } {
    const room = this.getRoomForUser(userId);
    if (!room) return { ok: false, error: 'Not in a room' };
    if (!room.match || room.match.phase !== 'GAME_FINISHED') {
      return { ok: false, error: 'Rematch is available only after the game finishes.' };
    }
    if (room.hostId !== userId) {
      return { ok: false, error: 'Only the host can return the room to lobby.' };
    }
    if (room.phaseTimer) {
      clearTimeout(room.phaseTimer);
      room.phaseTimer = null;
    }
    room.match = null;
    room.phaseEndsAt = null;
    room.paused = false;
    room.pausedRemainingMs = null;
    room.resultPersisted = false;

    for (const m of room.members.values()) {
      m.isReady = m.isHost;
    }
    this.autoAdjustCompositionInLobby(room);
    this.db.upsertRoomRecord({
      code: room.code,
      name: room.name,
      hostId: room.hostId,
      isPublic: room.settings.isPublic,
      settings: room.settings,
      status: 'LOBBY',
    });
    this.broadcastState(room);
    return { ok: true };
  }

  public sendChat(
    userId: string,
    channel: ChatChannel,
    textRaw: string,
    isPreset = false
  ): { ok: boolean; error?: string } {
    const room = this.getRoomForUser(userId);
    if (!room) return { ok: false, error: 'Not in a room' };
    if (room.spectators.has(userId)) {
      return { ok: false, error: 'Spectators cannot send player chat messages.' };
    }
    const member = room.members.get(userId);
    if (!member) return { ok: false, error: 'Player not found in room' };

    const now = Date.now();
    member.chatTimestamps = member.chatTimestamps.filter((ts) => now - ts < 5000);
    if (member.chatTimestamps.length >= 5) {
      return { ok: false, error: 'Chat rate limit reached. Wait a moment before sending again.' };
    }

    const text = textRaw.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 240);
    if (!text) return { ok: false, error: 'Message cannot be empty.' };

    const match = room.match;
    const matchPlayer = match?.players.get(userId);
    const isMod = Boolean(match && match.moderatorId === userId);

    if (channel === 'lobby') {
      if (match && match.phase !== 'GAME_FINISHED') {
        return { ok: false, error: 'Lobby chat is only available in lobby or post-game.' };
      }
    } else if (channel === 'public') {
      if (!match) return { ok: false, error: 'Use lobby chat before the game starts.' };
      if (match.phase === 'NIGHT' && !isMod) {
        return { ok: false, error: 'Public village chat is silenced during the Night.' };
      }
      if (!isMod && match.phase !== 'GAME_FINISHED' && (!matchPlayer || !matchPlayer.alive)) {
        return { ok: false, error: 'Dead players cannot speak in public village chat.' };
      }
    } else if (channel === 'werewolf') {
      if (!match || match.phase !== 'NIGHT') {
        return { ok: false, error: 'Werewolf pack chat is open only during NIGHT.' };
      }
      if (
        !matchPlayer ||
        !matchPlayer.alive ||
        (matchPlayer.role !== 'werewolf' && matchPlayer.role !== 'white_werewolf')
      ) {
        return { ok: false, error: 'Only living Werewolves can access pack chat.' };
      }
    } else if (channel === 'dead') {
      if (!room.settings.allowDeadChat) {
        return { ok: false, error: 'Dead chat is disabled in this room.' };
      }
      if (!match || match.phase === 'GAME_FINISHED') {
        return { ok: false, error: 'Dead channel is only active during an ongoing match.' };
      }
      if (!matchPlayer || matchPlayer.alive) {
        return { ok: false, error: 'Only eliminated players can speak in Dead Spirits chat.' };
      }
    } else {
      return { ok: false, error: 'Invalid chat channel.' };
    }

    member.chatTimestamps.push(now);
    const msg: ChatMessage = {
      id: crypto.randomUUID(),
      channel,
      senderId: userId,
      senderName: member.displayName,
      text,
      isPreset: Boolean(isPreset),
      timestamp: now,
    };
    room.chatMessages.push(msg);
    if (room.chatMessages.length > 150) {
      room.chatMessages.shift();
    }

    // Deliver strictly only to authorized recipients (and skip blocked senders!)
    for (const recipient of room.members.values()) {
      if (!recipient.ws || recipient.ws.readyState !== 1) continue;
      if (this.db.getBlockedIdsSet(recipient.id).has(userId)) continue;

      if (channel === 'werewolf') {
        const rp = match?.players.get(recipient.id);
        const canRead =
          match?.phase === 'GAME_FINISHED' ||
          (rp && rp.alive && (rp.role === 'werewolf' || rp.role === 'white_werewolf'));
        if (!canRead) continue;
      } else if (channel === 'dead') {
        const rp = match?.players.get(recipient.id);
        const canRead = match?.phase === 'GAME_FINISHED' || (rp && !rp.alive);
        if (!canRead) continue;
      }
      this.send(recipient.ws, { type: 'CHAT_MESSAGE', message: msg });
    }

    if (channel === 'lobby' || channel === 'public') {
      for (const [specId, sws] of room.spectators.entries()) {
        if (this.db.getBlockedIdsSet(specId).has(userId)) continue;
        this.send(sws, { type: 'CHAT_MESSAGE', message: msg });
      }
    }

    return { ok: true };
  }

  public sendReaction(
    userId: string,
    emoji: string,
    targetId?: string | null
  ): { ok: boolean; error?: string } {
    const room = this.getRoomForUser(userId);
    if (!room) return { ok: false, error: 'Not in a room' };
    const member = room.members.get(userId);
    if (!member) return { ok: false, error: 'Only players can send reactions' };

    const match = room.match;
    if (match && match.phase !== 'GAME_FINISHED') {
      const mp = match.players.get(userId);
      const isMod = match.moderatorId === userId;
      if (!isMod && (!mp || !mp.alive)) {
        return { ok: false, error: 'Dead players cannot send reactions during active match.' };
      }
      if (match.phase === 'NIGHT') {
        return { ok: false, error: 'Reactions are silenced during NIGHT.' };
      }
    }

    const now = Date.now();
    member.reactionTimestamps = member.reactionTimestamps.filter((ts) => now - ts < 3000);
    if (member.reactionTimestamps.length >= 3) {
      return { ok: false, error: 'Reaction cooldown active' };
    }
    member.reactionTimestamps.push(now);

    const payload: EmojiReactionPayload = {
      id: crypto.randomUUID(),
      senderId: userId,
      senderName: member.displayName,
      targetId: targetId ?? null,
      emoji: emoji.slice(0, 8),
      timestamp: now,
    };

    for (const m of room.members.values()) {
      if (this.db.getBlockedIdsSet(m.id).has(userId)) continue;
      this.send(m.ws, { type: 'REACTION', reaction: payload });
    }
    for (const [specId, sws] of room.spectators.entries()) {
      if (this.db.getBlockedIdsSet(specId).has(userId)) continue;
      this.send(sws, { type: 'REACTION', reaction: payload });
    }
    return { ok: true };
  }

  public sendRoomInvite(fromUserId: string, targetUserId: string): { ok: boolean; error?: string } {
    const room = this.getRoomForUser(fromUserId);
    if (!room) return { ok: false, error: 'You must be in a room to send an invite.' };
    const sender = this.db.getUserById(fromUserId);
    const target = this.db.getUserById(targetUserId);
    if (!sender || !target) return { ok: false, error: 'User not found.' };
    if (this.db.getBlockedIdsSet(targetUserId).has(fromUserId)) {
      return { ok: false, error: 'Cannot invite a user who has blocked you.' };
    }

    const { id, createdAt } = this.db.createInvitation({
      fromUserId,
      toUserId: targetUserId,
      roomCode: room.code,
      roomName: room.name,
    });

    const targetWs = this.onlineUsers.get(targetUserId) ?? null;
    if (targetWs) {
      this.send(targetWs, {
        type: 'ROOM_INVITE_RECEIVED',
        invite: {
          id,
          roomCode: room.code,
          roomName: room.name,
          fromUserId,
          fromUsername: sender.username,
          createdAt,
        },
      });
    }
    return { ok: true };
  }

  private getRoomForUser(userId: string): InternalRoom | null {
    const code = this.userToRoom.get(userId);
    if (!code) return null;
    return this.rooms.get(code) ?? null;
  }

  private cleanupRoom(room: InternalRoom): void {
    if (room.phaseTimer) {
      clearTimeout(room.phaseTimer);
      room.phaseTimer = null;
    }
    for (const m of room.members.values()) {
      if (m.disconnectTimer) {
        clearTimeout(m.disconnectTimer);
        m.disconnectTimer = null;
      }
    }
    this.rooms.delete(room.code);
    this.db.upsertRoomRecord({
      code: room.code,
      name: room.name,
      hostId: room.hostId,
      isPublic: room.settings.isPublic,
      settings: room.settings,
      status: 'CLOSED',
    });
  }

  public dispose(): void {
    for (const room of this.rooms.values()) {
      if (room.phaseTimer) clearTimeout(room.phaseTimer);
      for (const m of room.members.values()) {
        if (m.disconnectTimer) clearTimeout(m.disconnectTimer);
      }
    }
    this.rooms.clear();
    this.userToRoom.clear();
    this.onlineUsers.clear();
  }
}
