import type { WebSocket, WebSocketServer } from 'ws';
import { verifyToken } from '../auth.js';
import type { AppDatabase } from '../db.js';
import type { RoomManager } from '../game/roomManager.js';
import type { ClientWsMessage, Language, ServerWsMessage } from '../../../shared/types.js';
import { validateRoomCode } from '../../../shared/werewolfRules.js';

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
      const now = Date.now();
      if (!ws.msgWindowStart || now - ws.msgWindowStart > 1000) {
        ws.msgWindowStart = now;
        ws.msgCount = 0;
      }
      ws.msgCount = (ws.msgCount ?? 0) + 1;
      if (ws.msgCount > 60) {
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
        roomManager.registerOnlineSocket(user.id, ws);

        const authOk: ServerWsMessage = {
          type: 'AUTH_OK',
          user: {
            id: user.id,
            username: user.username,
            displayName: user.display_name || user.username,
            avatarId: user.avatar_id || 'lantern-villager',
            preferredLang: (user.preferred_lang as Language) === 'vi' ? 'vi' : 'en',
          },
          serverTime: Date.now(),
        };
        ws.send(JSON.stringify(authOk));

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
            settings: msg.settings,
          });
          break;
        }
        case 'QUICK_MATCH': {
          roomManager.quickMatch(ws.userId, ws.username, ws, msg.mode);
          break;
        }
        case 'JOIN_ROOM': {
          if (typeof msg.code !== 'string' || !validateRoomCode(msg.code)) {
            sendError(ws, 'INVALID_ROOM_CODE', 'Room code must be 6 alphanumeric characters');
            return;
          }
          const res = roomManager.joinRoom(
            ws.userId,
            ws.username,
            msg.code,
            ws,
            Boolean(msg.asSpectator)
          );
          if (!res.ok) {
            sendError(ws, 'JOIN_FAILED', res.error || 'Could not join room');
          }
          break;
        }
        case 'LEAVE_ROOM': {
          roomManager.leaveRoom(ws.userId, 'left');
          break;
        }
        case 'SET_READY': {
          const res = roomManager.setReady(ws.userId, Boolean(msg.ready));
          if (!res.ok) sendError(ws, 'READY_FAILED', res.error || 'Cannot set ready');
          break;
        }
        case 'UPDATE_SETTINGS': {
          const res = roomManager.updateSettings(ws.userId, msg.settings || {});
          if (!res.ok) sendError(ws, 'SETTINGS_FAILED', res.error || 'Cannot update settings');
          break;
        }
        case 'KICK_PLAYER': {
          const res = roomManager.kickPlayer(ws.userId, String(msg.targetUserId || ''));
          if (!res.ok) sendError(ws, 'KICK_FAILED', res.error || 'Cannot kick player');
          break;
        }
        case 'TRANSFER_HOST': {
          const res = roomManager.transferHost(ws.userId, String(msg.targetUserId || ''));
          if (!res.ok) sendError(ws, 'TRANSFER_FAILED', res.error || 'Cannot transfer host');
          break;
        }
        case 'START_GAME': {
          const res = roomManager.startGame(ws.userId);
          if (!res.ok) sendError(ws, 'START_FAILED', res.error || 'Cannot start game');
          break;
        }
        case 'SUBMIT_NIGHT_ACTION': {
          const res = roomManager.submitNightAction(
            ws.userId,
            msg.actionType,
            msg.targetId ?? null,
            msg.secondTargetId ?? null
          );
          if (!res.ok) sendError(ws, 'ACTION_FAILED', res.error || 'Invalid night action');
          break;
        }
        case 'CAST_VOTE': {
          const res = roomManager.castVote(ws.userId, msg.targetId ?? null);
          if (!res.ok) sendError(ws, 'VOTE_FAILED', res.error || 'Cannot cast vote');
          break;
        }
        case 'HUNTER_SHOOT': {
          const res = roomManager.submitHunterShot(ws.userId, msg.targetId ?? null);
          if (!res.ok) sendError(ws, 'HUNTER_FAILED', res.error || 'Cannot fire hunter shot');
          break;
        }
        case 'SKIP_DISCUSSION': {
          const res = roomManager.skipDiscussion(ws.userId);
          if (!res.ok) sendError(ws, 'SKIP_FAILED', res.error || 'Cannot skip discussion');
          break;
        }
        case 'SEND_CHAT': {
          if (typeof msg.text !== 'string') {
            sendError(ws, 'INVALID_CHAT', 'Chat text must be a string');
            return;
          }
          const res = roomManager.sendChat(
            ws.userId,
            msg.channel,
            msg.text,
            Boolean(msg.isPreset)
          );
          if (!res.ok) sendError(ws, 'CHAT_FAILED', res.error || 'Cannot send chat');
          break;
        }
        case 'SEND_REACTION': {
          if (typeof msg.emoji !== 'string') {
            sendError(ws, 'INVALID_REACTION', 'Emoji required');
            return;
          }
          const res = roomManager.sendReaction(ws.userId, msg.emoji, msg.targetId ?? null);
          if (!res.ok) sendError(ws, 'REACTION_FAILED', res.error || 'Cannot send reaction');
          break;
        }
        case 'MOD_ADVANCE_PHASE': {
          const res = roomManager.modAdvancePhase(ws.userId);
          if (!res.ok) sendError(ws, 'MOD_FAILED', res.error || 'Cannot advance phase');
          break;
        }
        case 'MOD_TOGGLE_PAUSE': {
          const res = roomManager.modTogglePause(ws.userId);
          if (!res.ok) sendError(ws, 'MOD_FAILED', res.error || 'Cannot toggle pause');
          break;
        }
        case 'MOD_ANNOUNCE': {
          const res = roomManager.modAnnounce(ws.userId, String(msg.text || ''));
          if (!res.ok) sendError(ws, 'MOD_FAILED', res.error || 'Cannot send announcement');
          break;
        }
        case 'MOD_RESOLVE_TIE': {
          const res = roomManager.modResolveTie(ws.userId, msg.targetId ?? null);
          if (!res.ok) sendError(ws, 'MOD_FAILED', res.error || 'Cannot resolve tie');
          break;
        }
        case 'REMATCH': {
          const res = roomManager.rematch(ws.userId);
          if (!res.ok) sendError(ws, 'REMATCH_FAILED', res.error || 'Cannot start rematch');
          break;
        }
        case 'SEND_ROOM_INVITE': {
          const res = roomManager.sendRoomInvite(ws.userId, String(msg.targetUserId || ''));
          if (!res.ok) sendError(ws, 'INVITE_FAILED', res.error || 'Cannot send invite');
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
