import express from 'express';
import {
  createRateLimiter,
  hashPassword,
  requireAuth,
  signToken,
  verifyPassword,
  type AuthedRequest,
} from '../auth.js';
import type { AppDatabase } from '../db.js';
import type { RoomManager } from '../game/roomManager.js';
import { ALL_ROLE_IDS, ROLE_REGISTRY } from '../../../shared/roles.js';
import { ACHIEVEMENT_DEFINITIONS, AVATAR_CATALOG } from '../../../shared/werewolfRules.js';
import type { Language } from '../../../shared/types.js';

export function createApiRouter(db: AppDatabase, roomManager: RoomManager) {
  const router = express.Router();
  const authLimiter = createRateLimiter(30, 60_000);
  const mutationLimiter = createRateLimiter(40, 60_000);

  router.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      game: 'werewolf-online',
      rooms: roomManager.getRoomCount(),
      connectedPlayers: roomManager.getConnectedPlayerCount(),
      timestamp: Date.now(),
    });
  });

  // Auth
  router.post('/auth/register', authLimiter, (req, res) => {
    const username = String(req.body?.username || '').trim();
    const password = String(req.body?.password || '');
    const preferredLang: Language = req.body?.preferredLang === 'vi' ? 'vi' : 'en';

    if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
      res.status(400).json({ error: 'Username must be 3-20 alphanumeric/underscore characters.' });
      return;
    }
    if (password.length < 6 || password.length > 100) {
      res.status(400).json({ error: 'Password must be between 6 and 100 characters.' });
      return;
    }
    if (db.getUserByUsername(username)) {
      res.status(409).json({ error: 'Username is already taken.' });
      return;
    }
    const rawAvatar = typeof req.body?.avatarId === 'string' ? req.body.avatarId.trim() : '';
    const avatarId = AVATAR_CATALOG.some((a) => a.id === rawAvatar)
      ? rawAvatar
      : 'lantern-villager';
    const user = db.createUser(username, hashPassword(password), preferredLang, avatarId);
    const token = signToken(user.id, user.username);
    res.status(201).json({
      token,
      user: db.getPublicProfile(user.id),
    });
  });

  router.post('/auth/login', authLimiter, (req, res) => {
    const username = String(req.body?.username || '').trim();
    const password = String(req.body?.password || '');
    const user = db.getUserByUsername(username);
    if (!user || !verifyPassword(password, user.password_hash)) {
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }
    db.touchLastSeen(user.id);
    const token = signToken(user.id, user.username);
    res.json({
      token,
      user: db.getPublicProfile(user.id),
    });
  });

  router.get('/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const profile = db.getPublicProfile(req.auth!.userId);
    if (!profile) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json({ user: profile });
  });

  // Profile
  router.get('/profile', requireAuth, (req: AuthedRequest, res) => {
    const profile = db.getPublicProfile(req.auth!.userId);
    if (!profile) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json({ user: profile });
  });

  router.put('/profile', requireAuth, mutationLimiter, (req: AuthedRequest, res) => {
    const updated = db.updateUserProfile(req.auth!.userId, {
      displayName: req.body?.displayName,
      avatarId: req.body?.avatarId,
      bio: req.body?.bio,
      preferredLang: req.body?.preferredLang,
    });
    if (!updated) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json({ user: updated });
  });

  // Roles & Catalog
  router.get('/roles', (_req, res) => {
    res.json({
      roles: ALL_ROLE_IDS.map((id) => ROLE_REGISTRY[id]),
      avatars: AVATAR_CATALOG,
      achievements: ACHIEVEMENT_DEFINITIONS,
    });
  });

  // Public Room Discovery (no hidden game details)
  router.get('/rooms', (_req, res) => {
    res.json({ rooms: roomManager.listPublicRooms() });
  });

  router.get('/rooms/:code', (req, res) => {
    const summary = roomManager.getPublicRoomSummary(String(req.params.code || ''));
    if (!summary) {
      res.status(404).json({ error: 'Room not found' });
      return;
    }
    res.json({ room: summary });
  });

  // Completed Game Details (strictly forbids reading IN_PROGRESS games!)
  router.get('/games/:id', requireAuth, (req, res) => {
    const gameId = String(req.params.id || '');
    const result = db.getCompletedGameDetails(gameId);
    if (result.status === 'NOT_FOUND') {
      res.status(404).json({ error: 'Game not found' });
      return;
    }
    if (result.status === 'IN_PROGRESS') {
      res.status(403).json({ error: 'Hidden role and action logs cannot be accessed while a game is in progress.' });
      return;
    }
    res.json({ game: result.summary });
  });

  // Leaderboard
  router.get('/leaderboard', (_req, res) => {
    res.json({ entries: db.getLeaderboard(50) });
  });

  // Social: Friends, Invitations, Blocks, Reports
  router.get('/social/friends', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.auth!.userId;
    const { friends, incoming } = db.getFriends(userId);
    res.json({
      friends: friends.map((f) => ({
        id: f.id,
        username: f.username,
        displayName: f.display_name || f.username,
        avatarId: f.avatar_id || 'lantern-villager',
        status: f.status,
        online: roomManager.isUserOnline(f.id),
      })),
      incoming: incoming.map((i) => ({
        id: i.id,
        username: i.username,
        displayName: i.display_name || i.username,
        avatarId: i.avatar_id || 'lantern-villager',
        status: i.status,
        online: roomManager.isUserOnline(i.id),
      })),
    });
  });

  router.post('/social/friends/request', requireAuth, mutationLimiter, (req: AuthedRequest, res) => {
    const username = String(req.body?.username || '').trim();
    const out = db.sendFriendRequest(req.auth!.userId, username);
    if (!out.ok) {
      res.status(404).json({ error: out.error });
      return;
    }
    res.json({ ok: true });
  });

  router.post('/social/friends/accept', requireAuth, mutationLimiter, (req: AuthedRequest, res) => {
    const requesterId = String(req.body?.userId || '').trim();
    const out = db.acceptFriendRequest(req.auth!.userId, requesterId);
    if (!out.ok) {
      res.status(404).json({ error: out.error });
      return;
    }
    res.json({ ok: true });
  });

  router.delete('/social/friends/:friendId', requireAuth, mutationLimiter, (req: AuthedRequest, res) => {
    db.removeFriend(req.auth!.userId, String(req.params.friendId || ''));
    res.json({ ok: true });
  });

  router.get('/social/invites', requireAuth, (req: AuthedRequest, res) => {
    const rows = db.getPendingInvitations(req.auth!.userId);
    res.json({
      invites: rows.map((r) => ({
        id: r.id,
        roomCode: r.room_code,
        roomName: r.room_name,
        fromUserId: r.from_user_id,
        fromUsername: r.from_username,
        createdAt: r.created_at,
      })),
    });
  });

  router.post('/social/invites/:id/dismiss', requireAuth, mutationLimiter, (req: AuthedRequest, res) => {
    db.dismissInvitation(req.auth!.userId, String(req.params.id || ''));
    res.json({ ok: true });
  });

  router.get('/social/blocks', requireAuth, (req: AuthedRequest, res) => {
    res.json({ blocked: db.getBlockedUsers(req.auth!.userId) });
  });

  router.post('/social/block', requireAuth, mutationLimiter, (req: AuthedRequest, res) => {
    const username = String(req.body?.username || '').trim();
    const out = db.blockUser(req.auth!.userId, username);
    if (!out.ok) {
      res.status(404).json({ error: out.error });
      return;
    }
    res.json({ ok: true });
  });

  router.delete('/social/block/:blockedId', requireAuth, mutationLimiter, (req: AuthedRequest, res) => {
    db.unblockUser(req.auth!.userId, String(req.params.blockedId || ''));
    res.json({ ok: true });
  });

  router.post('/social/report', requireAuth, mutationLimiter, (req: AuthedRequest, res) => {
    const targetUsername = String(req.body?.username || '').trim();
    const reason = String(req.body?.reason || '').trim();
    const roomCode = req.body?.roomCode ? String(req.body.roomCode).trim().toUpperCase() : null;
    if (!targetUsername || !reason) {
      res.status(400).json({ error: 'Target username and reason are required' });
      return;
    }
    db.createReport(req.auth!.userId, targetUsername, roomCode, reason);
    res.status(201).json({ ok: true });
  });

  return router;
}
