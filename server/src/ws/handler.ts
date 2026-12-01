import type { WebSocket, WebSocketServer } from 'ws';
import { verifyToken } from '../auth.js';
import type { AppDatabase } from '../db.js';
import type { RoomManager } from '../game/roomManager.js';
import type { ClientWsMessage, ServerWsMessage } from '../../../shared/types.js';
import { getRankTierForXp, validateRoomCode } from '../../../shared/gameLogic.js';

interface AuthedSocket extends WebSocket {
  userId?: string;
  username?: string;
  isAlive?: boolean;
  msgCount?: number;
  msgWindowStart?: number;
}

function sendError(ws: WebSocket, code: string, message: string): void {
  const payload: ServerWsMessage = { type: 'ERROR', code, message };
  if (ws.readyState === 1) {
    ws.send(JSON.stringify(payload));
  }
}

export function attachWebSocketHandler(
  wss: WebSocketServer,
  db: AppDatabase,
  roomManager: RoomManager
): NodeJS.Timeout {
  wss.on('connection', (rawWs: WebSocket) => {
    const ws = rawWs as AuthedSocket;
    ws.isAlive = true;
    ws.msgCount = 0;
    ws.msgWindowStart = Date.now();

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('message', (data) => {
      // Rate limit per socket: max 80 msgs/sec
      const now = Date.now();
      if (!ws.msgWindowStart || now - ws.msgWindowStart > 1000) {
        ws.msgWindowStart = now;
        ws.msgCount = 0;
      }
      ws.msgCount = (ws.msgCount ?? 0) + 1;
      if (ws.msgCount > 80) {
        sendError(ws, 'RATE_LIMIT', 'Message rate limit exceeded');
        return;
      }

      let msg: ClientWsMessage;
      try {
        const raw = typeof data === 'string' ? data : data.toString('utf8');
        if (raw.length > 16384) {
          sendError(ws, 'PAYLOAD_TOO_LARGE', 'Payload exceeds 16KB limit');
          return;
        }
        msg = JSON.parse(raw) as ClientWsMessage;
      } catch {
        sendError(ws, 'INVALID_JSON', 'Malformed JSON payload');
        return;
      }

      if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') {
        sendError(ws, 'INVALID_MESSAGE', 'Missing message type');
        return;
      }

      if (msg.type === 'PING') {
        const pong: ServerWsMessage = {
          type: 'PONG',
          clientTime: typeof msg.clientTime === 'number' ? msg.clientTime : now,
          serverTime: now,
        };
        ws.send(JSON.stringify(pong));
        return;
      }

      if (msg.type === 'AUTH') {
        const payload = verifyToken(msg.token);
        if (!payload) {
          sendError(ws, 'AUTH_FAILED', 'Invalid or expired token');
          return;
        }
        const user = db.getUserById(payload.userId);
        if (!user) {
          sendError(ws, 'AUTH_FAILED', 'User account not found');
          return;
        }
        ws.userId = user.id;
        ws.username = user.username;
        const rank = getRankTierForXp(user.xp);
        const authOk: ServerWsMessage = {
          type: 'AUTH_OK',
          user: {
            id: user.id,
            username: user.username,
            coins: user.coins,
            xp: user.xp,
            level: rank.level,
            rankTier: rank.tier,
          },
          serverTime: Date.now(),
        };
        ws.send(JSON.stringify(authOk));

        // Reconnect to existing room if any
        roomManager.reconnectIfInRoom(user.id, ws);
        return;
      }

      if (!ws.userId || !ws.username) {
        sendError(ws, 'UNAUTHORIZED', 'Authenticate before sending game commands');
        return;
      }

      switch (msg.type) {
        case 'LIST_ROOMS': {
          ws.send(JSON.stringify({ type: 'ROOM_LIST', rooms: roomManager.listPublicRooms() }));
          break;
        }
        case 'CREATE_ROOM': {
          roomManager.createRoom(ws.userId, ws.username, ws, {
            name: msg.name,
            isPublic: msg.isPublic,
            mapId: msg.mapId,
            difficulty: msg.difficulty,
            language: msg.language,
            gameMode: msg.gameMode,
            battleStyle: msg.battleStyle,
            durationSeconds: msg.durationSeconds,
            maxPlayers: msg.maxPlayers,
            isRanked: msg.isRanked,
          });
          break;
        }
        case 'QUICK_MATCH': {
          roomManager.quickMatch(ws.userId, ws.username, ws, {
            gameMode: msg.gameMode,
            isRanked: msg.isRanked,
          });
          break;
        }
        case 'JOIN_ROOM': {
          if (typeof msg.code !== 'string' || !validateRoomCode(msg.code)) {
            sendError(ws, 'INVALID_ROOM_CODE', 'Invalid room code format');
            return;
          }
          const res = roomManager.joinRoom(ws.userId, ws.username, msg.code, ws, Boolean(msg.asSpectator));
          if (!res.ok) {
            sendError(ws, 'JOIN_FAILED', res.error || 'Could not join room');
          }
          break;
        }
        case 'LEAVE_ROOM': {
          roomManager.leaveRoom(ws.userId);
          break;
        }
        case 'SET_READY': {
          const res = roomManager.setReady(ws.userId, Boolean(msg.ready));
          if (!res.ok) sendError(ws, 'READY_FAILED', res.error || 'Cannot set ready');
          break;
        }
        case 'UPDATE_ROOM_SETTINGS': {
          const res = roomManager.updateSettings(ws.userId, {
            mapId: msg.mapId,
            difficulty: msg.difficulty,
            language: msg.language,
            gameMode: msg.gameMode,
            battleStyle: msg.battleStyle,
            durationSeconds: msg.durationSeconds,
            maxPlayers: msg.maxPlayers,
            isPublic: msg.isPublic,
          });
          if (!res.ok) sendError(ws, 'SETTINGS_FAILED', res.error || 'Cannot update settings');
          break;
        }
        case 'START_RACE': {
          const res = roomManager.startRace(ws.userId);
          if (!res.ok) sendError(ws, 'START_FAILED', res.error || 'Cannot start race');
          break;
        }
        case 'ACTIVATE_POWERUP': {
          const res = roomManager.activatePowerUp(ws.userId, msg.powerUp);
          if (!res.ok) sendError(ws, 'POWERUP_FAILED', res.error || 'Cannot activate power-up');
          break;
        }
        case 'KICK_PLAYER': {
          const res = roomManager.kickPlayer(ws.userId, String(msg.targetUserId || ''));
          if (!res.ok) sendError(ws, 'KICK_FAILED', res.error || 'Cannot kick player');
          break;
        }
        case 'TYPE_UPDATE': {
          const res = roomManager.handleTypeUpdate(ws.userId, {
            raceId: msg.raceId,
            typedText: msg.typedText,
            seq: msg.seq,
            keystrokeDelta: msg.keystrokeDelta,
            hadError: msg.hadError,
          });
          if (!res.ok) sendError(ws, 'TYPE_REJECTED', res.error || 'Invalid typing update');
          break;
        }
        case 'REMATCH': {
          const res = roomManager.requestRematch(ws.userId);
          if (!res.ok) sendError(ws, 'REMATCH_FAILED', res.error || 'Cannot rematch');
          break;
        }
        case 'ROOM_CHAT': {
          if (typeof msg.text !== 'string') {
            sendError(ws, 'INVALID_CHAT', 'Chat text must be a string');
            return;
          }
          const res = roomManager.sendChat(ws.userId, msg.text, Boolean(msg.isPreset));
          if (!res.ok) sendError(ws, 'CHAT_FAILED', res.error || 'Cannot send chat');
          break;
        }
        default: {
          sendError(ws, 'UNKNOWN_TYPE', 'Unsupported message type');
        }
      }
    });

    ws.on('close', () => {
      if (ws.userId) {
        roomManager.handleDisconnect(ws.userId, ws);
      }
    });
  });

  // Heartbeat keep-alive interval (15s)
  const heartbeat = setInterval(() => {
    for (const rawClient of wss.clients) {
      const client = rawClient as AuthedSocket;
      if (client.isAlive === false) {
        client.terminate();
        continue;
      }
      client.isAlive = false;
      try {
        client.ping();
      } catch {
        // Ignore
      }
    }
  }, 15000);

  return heartbeat;
}
