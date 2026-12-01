import express from 'express';
import crypto from 'node:crypto';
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
import { COSMETIC_ITEMS, RACING_MAPS, VEHICLES } from '../../../shared/catalog.js';
import { calculateAccuracy, calculateWpm } from '../../../shared/gameLogic.js';

export function createApiRouter(db: AppDatabase, roomManager: RoomManager) {
  const router = express.Router();
  const authLimiter = createRateLimiter(30, 60_000);

  router.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      rooms: roomManager.getRoomCount(),
      connectedPlayers: roomManager.getConnectedPlayerCount(),
      timestamp: Date.now(),
    });
  });

  // Auth
  router.post('/auth/register', authLimiter, (req, res) => {
    const username = String(req.body?.username || '').trim();
    const password = String(req.body?.password || '');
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
    const user = db.createUser(username, hashPassword(password));
    const token = signToken(user.id, user.username);
    res.status(201).json({
      token,
      user: db.getPublicUserProfile(user.id),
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
    const token = signToken(user.id, user.username);
    res.json({
      token,
      user: db.getPublicUserProfile(user.id),
    });
  });

  router.get('/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const profile = db.getPublicUserProfile(req.auth!.userId);
    if (!profile) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json({ user: profile });
  });

  // Catalogs & Rooms
  router.get('/catalog', (_req, res) => {
    res.json({ vehicles: VEHICLES, cosmetics: COSMETIC_ITEMS, maps: RACING_MAPS });
  });

  router.get('/rooms', (_req, res) => {
    res.json({ rooms: roomManager.listPublicRooms() });
  });

  // Garage
  router.get('/garage', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.auth!.userId;
    res.json({
      customization: db.getUserCustomization(userId),
      ownedVehicles: db.getOwnedVehicles(userId),
      ownedCosmetics: db.getOwnedCosmetics(userId),
      loadouts: db.getLoadouts(userId),
      favorites: db.getFavorites(userId),
    });
  });

  router.put('/garage', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.auth!.userId;
    const updated = db.updateGarageCustomization(userId, req.body || {});
    res.json({ customization: updated });
  });

  router.post('/garage/loadouts', requireAuth, (req: AuthedRequest, res) => {
    const name = String(req.body?.name || 'Custom Setup').trim();
    const config = db.updateGarageCustomization(req.auth!.userId, req.body?.config || {});
    const { id } = db.saveLoadout(req.auth!.userId, name || 'Setup', config);
    res.status(201).json({ ok: true, id, loadouts: db.getLoadouts(req.auth!.userId) });
  });

  router.post('/garage/favorites', requireAuth, (req: AuthedRequest, res) => {
    const vehicleId = String(req.body?.vehicleId || '');
    const favorites = db.toggleFavorite(req.auth!.userId, vehicleId);
    res.json({ ok: true, favorites });
  });

  // Shop & Economy
  router.post('/shop/purchase-vehicle', requireAuth, (req: AuthedRequest, res) => {
    const vehicleId = String(req.body?.vehicleId || '');
    const result = db.purchaseVehicle(req.auth!.userId, vehicleId);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({
      ok: true,
      coins: result.coins,
      ownedVehicles: db.getOwnedVehicles(req.auth!.userId),
    });
  });

  router.post('/shop/purchase-cosmetic', requireAuth, (req: AuthedRequest, res) => {
    const slot = String(req.body?.slot || '');
    const itemId = String(req.body?.itemId || '');
    const result = db.purchaseCosmetic(req.auth!.userId, slot, itemId);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({
      ok: true,
      coins: result.coins,
      ownedCosmetics: db.getOwnedCosmetics(req.auth!.userId),
    });
  });

  router.get('/economy/transactions', requireAuth, (req: AuthedRequest, res) => {
    res.json({
      transactions: db.getTransactions(req.auth!.userId, 50),
      history: db.getRaceHistory(req.auth!.userId, 30),
    });
  });

  router.post('/economy/daily-claim', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.auth!.userId;
    const claimKey = String(req.body?.claimKey || 'daily_login');
    const dateStr = new Date().toISOString().slice(0, 10);
    const allowed: Record<string, number> = {
      daily_login: 75,
      daily_3_races: 150,
      daily_high_acc: 120,
    };
    const reward = allowed[claimKey];
    if (!reward) {
      res.status(400).json({ error: 'Unknown mission key' });
      return;
    }

    if (claimKey === 'daily_3_races') {
      const startOfDay = new Date(dateStr).getTime();
      const row = db.db
        .prepare(`SELECT COUNT(*) as c FROM race_history WHERE user_id = ? AND created_at >= ?`)
        .get(userId, startOfDay) as { c: number };
      if (row.c < 3) {
        res.status(400).json({ error: 'Complete at least 3 races today first.' });
        return;
      }
    }
    if (claimKey === 'daily_high_acc') {
      const startOfDay = new Date(dateStr).getTime();
      const row = db.db
        .prepare(`SELECT COUNT(*) as c FROM race_history WHERE user_id = ? AND created_at >= ? AND accuracy >= 95`)
        .get(userId, startOfDay) as { c: number };
      if (row.c < 1) {
        res.status(400).json({ error: 'Complete a race with >= 95% accuracy today first.' });
        return;
      }
    }

    db.db.exec('BEGIN IMMEDIATE');
    try {
      const exists = db.db
        .prepare(`SELECT 1 FROM daily_claims WHERE user_id = ? AND claim_key = ? AND date_str = ?`)
        .get(userId, claimKey, dateStr);
      if (exists) {
        db.db.exec('ROLLBACK');
        res.status(409).json({ error: 'Already claimed today' });
        return;
      }
      db.db
        .prepare(`INSERT INTO daily_claims (user_id, claim_key, date_str, claimed_at) VALUES (?, ?, ?, ?)`)
        .run(userId, claimKey, dateStr, Date.now());
      db.db.prepare(`UPDATE users SET coins = coins + ? WHERE id = ?`).run(reward, userId);
      db.db
        .prepare(
          `INSERT INTO transactions (id, user_id, type, amount, description, reference_id, created_at)
           VALUES (?, ?, 'MISSION', ?, ?, ?, ?)`
        )
        .run(crypto.randomUUID(), userId, reward, `Daily mission: ${claimKey}`, `${claimKey}:${dateStr}`, Date.now());
      db.db.exec('COMMIT');
      res.json({ ok: true, reward, user: db.getPublicUserProfile(userId) });
    } catch {
      db.db.exec('ROLLBACK');
      res.status(500).json({ error: 'Failed to claim reward' });
    }
  });

  // Solo & Ghost Race Recording
  router.post('/solo/complete', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.auth!.userId;
    const {
      raceId,
      mode = 'solo',
      mapId = 'neon-city',
      difficulty = 'normal',
      language = 'en',
      correctChars,
      totalKeystrokes,
      elapsedMs,
      maxCombo = 0,
      replayFrames = [],
      mistypedChars = {},
    } = req.body || {};

    if (!raceId || typeof correctChars !== 'number' || typeof elapsedMs !== 'number' || elapsedMs < 1000) {
      res.status(400).json({ error: 'Invalid solo race telemetry' });
      return;
    }

    const wpm = Math.min(260, calculateWpm(correctChars, elapsedMs));
    const accuracy = calculateAccuracy(correctChars, Math.max(correctChars, totalKeystrokes || correctChars));
    const coinsEarned = 30 + Math.min(40, Math.floor(wpm / 3));
    const xpEarned = 40 + Math.floor(wpm / 3);

    const inserted = db.recordRaceResultIdempotent({
      raceId: String(raceId),
      userId,
      mode: mode === 'ghost' ? 'ghost' : 'solo',
      roomCode: null,
      mapId: String(mapId),
      difficulty: String(difficulty),
      language: String(language),
      wpm,
      accuracy,
      rank: 1,
      finishTimeMs: Math.round(elapsedMs),
      maxCombo: Math.max(0, Math.floor(Number(maxCombo) || 0)),
      coinsEarned,
      xpEarned,
      isWin: false,
      replayJson: JSON.stringify(Array.isArray(replayFrames) ? replayFrames.slice(0, 500) : []),
      mistypedCharsJson: JSON.stringify(mistypedChars && typeof mistypedChars === 'object' ? mistypedChars : {}),
    });

    res.json({
      ok: true,
      recorded: inserted,
      wpm,
      accuracy,
      coinsEarned: inserted ? coinsEarned : 0,
      xpEarned: inserted ? xpEarned : 0,
      user: db.getPublicUserProfile(userId),
    });
  });

  router.get('/ghosts', requireAuth, (req: AuthedRequest, res) => {
    const rows = db.db
      .prepare(
        `SELECT race_id, map_id, difficulty, language, wpm, accuracy, finish_time_ms, replay_json, created_at
         FROM race_history
         WHERE user_id = ? AND replay_json IS NOT NULL
         ORDER BY wpm DESC LIMIT 10`
      )
      .all(req.auth!.userId);
    res.json({ ghosts: rows });
  });

  // Leaderboards
  router.get('/leaderboard', (req, res) => {
    const scope = String(req.query.scope || 'global');
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

    if (scope === 'ranked') {
      const rows = db.db
        .prepare(
          `SELECT id, username, mmr, best_wpm, ROUND(avg_accuracy, 1) as avg_accuracy, total_races, wins
           FROM users
           ORDER BY mmr DESC, best_wpm DESC LIMIT 50`
        )
        .all();
      res.json({ scope, entries: rows });
      return;
    }

    if (scope === 'weekly') {
      const rows = db.db
        .prepare(
          `SELECT u.id, u.username, MAX(r.wpm) as best_wpm, ROUND(AVG(r.accuracy), 1) as avg_accuracy, COUNT(*) as races, u.xp
           FROM race_history r
           JOIN users u ON u.id = r.user_id
           WHERE r.created_at >= ?
           GROUP BY u.id
           ORDER BY best_wpm DESC LIMIT 50`
        )
        .all(weekAgo);
      res.json({ scope, entries: rows });
      return;
    }

    const rows = db.db
      .prepare(
        `SELECT id, username, best_wpm, ROUND(avg_wpm, 1) as avg_wpm, ROUND(avg_accuracy, 1) as avg_accuracy, total_races, wins, xp
         FROM users
         WHERE total_races > 0
         ORDER BY best_wpm DESC, xp DESC LIMIT 50`
      )
      .all();
    res.json({ scope: 'global', entries: rows });
  });

  // Tournaments / Championship
  router.get('/tournaments', (_req, res) => {
    const tournaments = db.db
      .prepare(`SELECT * FROM tournaments ORDER BY created_at DESC LIMIT 20`)
      .all() as Array<Record<string, unknown>>;
    const enriched = tournaments.map((t) => {
      const participants = db.db
        .prepare(
          `SELECT tp.user_id, u.username, tp.best_wpm, tp.races_completed
           FROM tournament_participants tp
           JOIN users u ON u.id = tp.user_id
           WHERE tp.tournament_id = ?
           ORDER BY tp.best_wpm DESC`
        )
        .all(String(t.id));
      return { ...t, participants };
    });
    res.json({ tournaments: enriched });
  });

  router.post('/tournaments', requireAuth, (req: AuthedRequest, res) => {
    const name = String(req.body?.name || '').trim().slice(0, 50);
    const mapId = String(req.body?.mapId || 'neon-city');
    const difficulty = String(req.body?.difficulty || 'normal');
    if (name.length < 3) {
      res.status(400).json({ error: 'Tournament name must be at least 3 characters' });
      return;
    }
    const id = crypto.randomUUID();
    const now = Date.now();
    db.db
      .prepare(
        `INSERT INTO tournaments (id, name, status, map_id, difficulty, max_players, created_by, created_at)
         VALUES (?, ?, 'OPEN', ?, ?, 16, ?, ?)`
      )
      .run(id, name, mapId, difficulty, req.auth!.userId, now);
    db.db
      .prepare(`INSERT INTO tournament_participants (tournament_id, user_id, joined_at) VALUES (?, ?, ?)`)
      .run(id, req.auth!.userId, now);
    res.status(201).json({ ok: true, id });
  });

  router.post('/tournaments/:id/join', requireAuth, (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    const t = db.db.prepare(`SELECT * FROM tournaments WHERE id = ?`).get(id);
    if (!t) {
      res.status(404).json({ error: 'Tournament not found' });
      return;
    }
    db.db
      .prepare(
        `INSERT OR IGNORE INTO tournament_participants (tournament_id, user_id, joined_at) VALUES (?, ?, ?)`
      )
      .run(id, req.auth!.userId, Date.now());
    res.json({ ok: true });
  });

  // Social: Friends & Clubs
  router.get('/social/friends', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.auth!.userId;
    const friends = db.db
      .prepare(
        `SELECT u.id, u.username, u.best_wpm, u.xp, f.status
         FROM friends f
         JOIN users u ON u.id = f.friend_id
         WHERE f.user_id = ?`
      )
      .all(userId);
    const incoming = db.db
      .prepare(
        `SELECT u.id, u.username, u.best_wpm, f.status
         FROM friends f
         JOIN users u ON u.id = f.user_id
         WHERE f.friend_id = ? AND f.status = 'pending'`
      )
      .all(userId);
    res.json({ friends, incoming });
  });

  router.post('/social/friends/request', requireAuth, (req: AuthedRequest, res) => {
    const targetUsername = String(req.body?.username || '').trim();
    const target = db.getUserByUsername(targetUsername);
    if (!target || target.id === req.auth!.userId) {
      res.status(404).json({ error: 'Player not found' });
      return;
    }
    db.db
      .prepare(`INSERT OR IGNORE INTO friends (user_id, friend_id, status, created_at) VALUES (?, ?, 'pending', ?)`)
      .run(req.auth!.userId, target.id, Date.now());
    res.json({ ok: true });
  });

  router.post('/social/friends/accept', requireAuth, (req: AuthedRequest, res) => {
    const requesterId = String(req.body?.userId || '');
    const me = req.auth!.userId;
    const now = Date.now();
    db.db
      .prepare(`UPDATE friends SET status = 'accepted' WHERE user_id = ? AND friend_id = ?`)
      .run(requesterId, me);
    db.db
      .prepare(`INSERT OR REPLACE INTO friends (user_id, friend_id, status, created_at) VALUES (?, ?, 'accepted', ?)`)
      .run(me, requesterId, now);
    res.json({ ok: true });
  });

  router.get('/social/clubs', (_req, res) => {
    const clubs = db.db
      .prepare(
        `SELECT c.*, COUNT(cm.user_id) as member_count, COALESCE(AVG(u.best_wpm), 0) as avg_wpm
         FROM clubs c
         LEFT JOIN club_members cm ON cm.club_id = c.id
         LEFT JOIN users u ON u.id = cm.user_id
         GROUP BY c.id
         ORDER BY avg_wpm DESC LIMIT 30`
      )
      .all();
    res.json({ clubs });
  });

  router.post('/social/clubs', requireAuth, (req: AuthedRequest, res) => {
    const name = String(req.body?.name || '').trim().slice(0, 32);
    const tag = String(req.body?.tag || '').trim().toUpperCase().slice(0, 6);
    const description = String(req.body?.description || '').trim().slice(0, 140);
    if (name.length < 3 || !/^[A-Z0-9]{2,6}$/.test(tag)) {
      res.status(400).json({ error: 'Club name (>=3 chars) and 2-6 char alphanumeric tag required.' });
      return;
    }
    const id = crypto.randomUUID();
    const now = Date.now();
    try {
      db.db.exec('BEGIN IMMEDIATE');
      db.db
        .prepare(`INSERT INTO clubs (id, name, tag, description, owner_id, created_at) VALUES (?, ?, ?, ?, ?, ?)`)
        .run(id, name, tag, description, req.auth!.userId, now);
      db.db
        .prepare(`INSERT INTO club_members (club_id, user_id, role, joined_at) VALUES (?, ?, 'owner', ?)`)
        .run(id, req.auth!.userId, now);
      db.db.exec('COMMIT');
      res.status(201).json({ ok: true, id });
    } catch {
      db.db.exec('ROLLBACK');
      res.status(409).json({ error: 'Club name or tag already exists' });
    }
  });

  router.post('/social/clubs/:id/join', requireAuth, (req: AuthedRequest, res) => {
    const clubId = String(req.params.id);
    const club = db.db.prepare(`SELECT id FROM clubs WHERE id = ?`).get(clubId);
    if (!club) {
      res.status(404).json({ error: 'Club not found' });
      return;
    }
    db.db
      .prepare(`INSERT OR IGNORE INTO club_members (club_id, user_id, role, joined_at) VALUES (?, ?, 'member', ?)`)
      .run(clubId, req.auth!.userId, Date.now());
    res.json({ ok: true });
  });

  // AI Driving Coach (Rule-based analytics from genuine race history)
  router.get('/coach/analysis', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.auth!.userId;
    const history = db.db
      .prepare(
        `SELECT wpm, accuracy, difficulty, mistyped_chars_json, created_at
         FROM race_history WHERE user_id = ? ORDER BY created_at DESC LIMIT 25`
      )
      .all(userId) as Array<{
      wpm: number;
      accuracy: number;
      difficulty: string;
      mistyped_chars_json: string | null;
      created_at: number;
    }>;

    if (history.length === 0) {
      res.json({
        hasData: false,
        summary: 'Complete at least one Solo or Multiplayer race to unlock personalized coaching.',
        recommendedDifficulty: 'beginner',
        weakChars: [],
        recommendations: [
          'Start with Beginner mode to establish a baseline WPM and accuracy.',
          'Focus on accuracy above 95% before pushing for top speed.',
        ],
        practiceText: 'the quick brown fox jumps over the lazy dog while keeping steady rhythm',
      });
      return;
    }

    const wpms = history.map((h) => h.wpm);
    const accs = history.map((h) => h.accuracy);
    const avgWpm = Math.round(wpms.reduce((a, b) => a + b, 0) / wpms.length);
    const avgAcc = Math.round((accs.reduce((a, b) => a + b, 0) / accs.length) * 10) / 10;
    const variance =
      wpms.reduce((sum, w) => sum + Math.pow(w - avgWpm, 2), 0) / wpms.length;
    const stdDev = Math.round(Math.sqrt(variance));

    const charCounts: Record<string, number> = {};
    for (const row of history) {
      if (!row.mistyped_chars_json) continue;
      try {
        const parsed = JSON.parse(row.mistyped_chars_json) as Record<string, number>;
        for (const [ch, cnt] of Object.entries(parsed)) {
          charCounts[ch] = (charCounts[ch] || 0) + Number(cnt || 0);
        }
      } catch {
        // Ignore malformed
      }
    }

    const weakChars = Object.entries(charCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([char, count]) => ({ char, count }));

    let recommendedDifficulty: 'beginner' | 'normal' | 'advanced' | 'expert' = 'normal';
    if (avgWpm < 40 || avgAcc < 90) recommendedDifficulty = 'beginner';
    else if (avgWpm >= 95 && avgAcc >= 96) recommendedDifficulty = 'expert';
    else if (avgWpm >= 68 && avgAcc >= 94) recommendedDifficulty = 'advanced';

    const recommendations: string[] = [];
    if (avgAcc < 94) {
      recommendations.push(`Your recent accuracy is ${avgAcc}%. Slow down by 10% to build clean muscle memory and trigger Nitro combos.`);
    } else {
      recommendations.push(`Strong accuracy (${avgAcc}%). Push burst speed on short common words to raise your ${avgWpm} WPM average.`);
    }
    if (stdDev > 15) {
      recommendations.push(`Speed consistency varies by ±${stdDev} WPM. Practice steady cadence without pausing between sentences.`);
    } else {
      recommendations.push(`Great pace consistency (±${stdDev} WPM variance across your last ${history.length} races).`);
    }
    if (weakChars.length > 0) {
      recommendations.push(`Most mistyped keys: ${weakChars.map((w) => `'${w.char}' (${w.count}x)`).join(', ')}.`);
    }

    const focusChars = weakChars.map((w) => w.char).join('');
    const practiceText =
      focusChars.length > 0
        ? `precision drill focusing on ${focusChars.split('').join(' ')} — keep steady cadence and clean keystrokes across every word`
        : 'steady rhythm builds speed: maintain ninety-seven percent accuracy to unlock sustained nitro overdrive';

    res.json({
      hasData: true,
      racesAnalyzed: history.length,
      avgWpm,
      avgAcc,
      consistencyStdDev: stdDev,
      recommendedDifficulty,
      weakChars,
      recommendations,
      practiceText,
      recentTrend: history.slice(0, 10).reverse().map((h, i) => ({
        index: i + 1,
        wpm: h.wpm,
        accuracy: h.accuracy,
      })),
    });
  });

  // Free Racing Pass
  router.get('/pass', requireAuth, (req: AuthedRequest, res) => {
    const user = db.getUserById(req.auth!.userId);
    const claimed = db.db
      .prepare(`SELECT tier FROM racing_pass_claims WHERE user_id = ?`)
      .all(req.auth!.userId) as Array<{ tier: number }>;
    res.json({
      passXp: user?.pass_xp ?? 0,
      claimedTiers: claimed.map((c) => c.tier),
    });
  });

  router.post('/pass/claim', requireAuth, (req: AuthedRequest, res) => {
    const tier = Math.floor(Number(req.body?.tier || 0));
    if (tier < 1 || tier > 5) {
      res.status(400).json({ error: 'Invalid pass tier (1-5)' });
      return;
    }
    const requiredXp = tier * 100;
    const rewardCoins = tier * 80;
    const user = db.getUserById(req.auth!.userId);
    if (!user || (user.pass_xp ?? 0) < requiredXp) {
      res.status(400).json({ error: `Need ${requiredXp} Pass XP to claim Tier ${tier}` });
      return;
    }

    db.db.exec('BEGIN IMMEDIATE');
    try {
      const exists = db.db
        .prepare(`SELECT 1 FROM racing_pass_claims WHERE user_id = ? AND tier = ?`)
        .get(req.auth!.userId, tier);
      if (exists) {
        db.db.exec('ROLLBACK');
        res.status(409).json({ error: 'Tier already claimed' });
        return;
      }
      db.db
        .prepare(`INSERT INTO racing_pass_claims (user_id, tier, claimed_at) VALUES (?, ?, ?)`)
        .run(req.auth!.userId, tier, Date.now());
      db.db.prepare(`UPDATE users SET coins = coins + ? WHERE id = ?`).run(rewardCoins, req.auth!.userId);
      db.db
        .prepare(
          `INSERT INTO transactions (id, user_id, type, amount, description, reference_id, created_at)
           VALUES (?, ?, 'PASS', ?, ?, ?, ?)`
        )
        .run(crypto.randomUUID(), req.auth!.userId, rewardCoins, `Racing Pass Tier ${tier}`, `pass:tier:${tier}`, Date.now());
      db.db.exec('COMMIT');
      res.json({ ok: true, rewardCoins, user: db.getPublicUserProfile(req.auth!.userId) });
    } catch {
      db.db.exec('ROLLBACK');
      res.status(500).json({ error: 'Failed to claim tier' });
    }
  });

  // Social Block & Report
  router.post('/social/block', requireAuth, (req: AuthedRequest, res) => {
    const target = db.getUserByUsername(String(req.body?.username || ''));
    if (!target || target.id === req.auth!.userId) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    db.db
      .prepare(`INSERT OR IGNORE INTO blocked_users (user_id, blocked_id, created_at) VALUES (?, ?, ?)`)
      .run(req.auth!.userId, target.id, Date.now());
    res.json({ ok: true });
  });

  router.post('/social/report', requireAuth, (req: AuthedRequest, res) => {
    const targetUsername = String(req.body?.username || '').trim().slice(0, 32);
    const reason = String(req.body?.reason || '').trim().slice(0, 200);
    if (!targetUsername || !reason) {
      res.status(400).json({ error: 'Target username and reason required' });
      return;
    }
    db.db
      .prepare(`INSERT INTO abuse_reports (id, reporter_id, target_username, reason, created_at) VALUES (?, ?, ?, ?, ?)`)
      .run(crypto.randomUUID(), req.auth!.userId, targetUsername, reason, Date.now());
    res.status(201).json({ ok: true });
  });

  return router;
}
