import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import type {
  GameMode,
  GameResultSummary,
  Language,
  RoleId,
  RoomSettings,
  UserProfile,
  WinnerTeam,
} from '../../shared/types.js';
import { getLevelForXp } from '../../shared/werewolfRules.js';

export interface DbUser {
  id: string;
  username: string;
  password_hash: string;
  display_name: string;
  avatar_id: string;
  bio: string;
  preferred_lang: Language;
  xp: number;
  games_played: number;
  wins: number;
  losses: number;
  created_at: number;
  last_seen_at: number;
}

export class AppDatabase {
  public readonly db: DatabaseSync;

  constructor(
    dbPath = process.env.WEREWOLF_DB_PATH || process.env.TYPERUSH_DB_PATH || './werewolf.db'
  ) {
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.migrate();
    this.markOrphanedGamesAborted();
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL UNIQUE COLLATE NOCASE,
        password_hash TEXT NOT NULL,
        display_name TEXT NOT NULL DEFAULT '',
        avatar_id TEXT NOT NULL DEFAULT 'lantern-villager',
        bio TEXT NOT NULL DEFAULT '',
        preferred_lang TEXT NOT NULL DEFAULT 'en',
        xp INTEGER NOT NULL DEFAULT 0 CHECK(xp >= 0),
        games_played INTEGER NOT NULL DEFAULT 0,
        wins INTEGER NOT NULL DEFAULT 0,
        losses INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        last_seen_at INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS rooms (
        code TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        host_id TEXT NOT NULL,
        is_public INTEGER NOT NULL DEFAULT 1,
        mode TEXT NOT NULL,
        settings_json TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'LOBBY',
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS game_sessions (
        id TEXT PRIMARY KEY,
        room_code TEXT NOT NULL,
        mode TEXT NOT NULL,
        moderator_mode TEXT NOT NULL,
        status TEXT NOT NULL,
        winning_team TEXT,
        win_reason_key TEXT,
        rounds_played INTEGER NOT NULL DEFAULT 0,
        settings_json TEXT NOT NULL,
        started_at INTEGER NOT NULL,
        ended_at INTEGER
      );

      CREATE TABLE IF NOT EXISTS player_sessions (
        game_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        username TEXT NOT NULL,
        display_name TEXT NOT NULL,
        seat_number INTEGER NOT NULL,
        is_moderator INTEGER NOT NULL DEFAULT 0,
        alive_at_end INTEGER NOT NULL DEFAULT 1,
        died_round INTEGER,
        death_cause TEXT,
        won INTEGER NOT NULL DEFAULT 0,
        xp_earned INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (game_id, user_id),
        FOREIGN KEY (game_id) REFERENCES game_sessions(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS role_assignments (
        game_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        role_id TEXT NOT NULL,
        team_id TEXT NOT NULL,
        lover_user_id TEXT,
        PRIMARY KEY (game_id, user_id),
        FOREIGN KEY (game_id) REFERENCES game_sessions(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS game_events (
        id TEXT PRIMARY KEY,
        game_id TEXT NOT NULL,
        round INTEGER NOT NULL,
        phase TEXT NOT NULL,
        visibility TEXT NOT NULL,
        event_type TEXT NOT NULL,
        actor_id TEXT,
        target_id TEXT,
        summary_key TEXT NOT NULL,
        params_json TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (game_id) REFERENCES game_sessions(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS votes (
        id TEXT PRIMARY KEY,
        game_id TEXT NOT NULL,
        round INTEGER NOT NULL,
        revote_round INTEGER NOT NULL DEFAULT 0,
        voter_id TEXT NOT NULL,
        target_id TEXT,
        weight INTEGER NOT NULL DEFAULT 1,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (game_id) REFERENCES game_sessions(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS night_actions (
        id TEXT PRIMARY KEY,
        game_id TEXT NOT NULL,
        round INTEGER NOT NULL,
        actor_id TEXT NOT NULL,
        role_id TEXT NOT NULL,
        action_type TEXT NOT NULL,
        target_id TEXT,
        second_target_id TEXT,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (game_id) REFERENCES game_sessions(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS game_results (
        game_id TEXT PRIMARY KEY,
        room_code TEXT NOT NULL,
        mode TEXT NOT NULL,
        winning_team TEXT NOT NULL,
        win_reason_key TEXT NOT NULL,
        rounds_played INTEGER NOT NULL,
        summary_json TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (game_id) REFERENCES game_sessions(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS player_role_stats (
        user_id TEXT NOT NULL,
        role_id TEXT NOT NULL,
        games INTEGER NOT NULL DEFAULT 0,
        wins INTEGER NOT NULL DEFAULT 0,
        last_played_at INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (user_id, role_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS achievements (
        user_id TEXT NOT NULL,
        achievement_id TEXT NOT NULL,
        unlocked_at INTEGER NOT NULL,
        PRIMARY KEY (user_id, achievement_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS friends (
        user_id TEXT NOT NULL,
        friend_id TEXT NOT NULL,
        status TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        PRIMARY KEY (user_id, friend_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (friend_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS room_invitations (
        id TEXT PRIMARY KEY,
        from_user_id TEXT NOT NULL,
        to_user_id TEXT NOT NULL,
        room_code TEXT NOT NULL,
        room_name TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        created_at INTEGER NOT NULL,
        FOREIGN KEY (from_user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (to_user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS blocked_users (
        user_id TEXT NOT NULL,
        blocked_id TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        PRIMARY KEY (user_id, blocked_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (blocked_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS reports (
        id TEXT PRIMARY KEY,
        reporter_id TEXT NOT NULL,
        target_username TEXT NOT NULL,
        room_code TEXT,
        reason TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE CASCADE
      );
    `);

    const safeAlterCols = [
      `ALTER TABLE users ADD COLUMN display_name TEXT NOT NULL DEFAULT ''`,
      `ALTER TABLE users ADD COLUMN avatar_id TEXT NOT NULL DEFAULT 'lantern-villager'`,
      `ALTER TABLE users ADD COLUMN bio TEXT NOT NULL DEFAULT ''`,
      `ALTER TABLE users ADD COLUMN preferred_lang TEXT NOT NULL DEFAULT 'en'`,
      `ALTER TABLE users ADD COLUMN games_played INTEGER NOT NULL DEFAULT 0`,
      `ALTER TABLE users ADD COLUMN losses INTEGER NOT NULL DEFAULT 0`,
      `ALTER TABLE users ADD COLUMN last_seen_at INTEGER NOT NULL DEFAULT 0`,
    ];
    for (const sql of safeAlterCols) {
      try {
        this.db.exec(sql);
      } catch {
        // Column already exists
      }
    }
  }

  public markOrphanedGamesAborted(): void {
    const now = Date.now();
    this.db
      .prepare(
        `UPDATE game_sessions SET status = 'ABORTED', ended_at = ? WHERE status = 'IN_PROGRESS'`
      )
      .run(now);
    this.db
      .prepare(`UPDATE rooms SET status = 'CLOSED', updated_at = ? WHERE status != 'CLOSED'`)
      .run(now);
  }

  public createUser(
    username: string,
    passwordHash: string,
    preferredLang: Language = 'en',
    avatarId = 'lantern-villager'
  ): DbUser {
    const id = crypto.randomUUID();
    const cleanName = username.trim();
    const now = Date.now();
    this.db
      .prepare(
        `INSERT INTO users (id, username, password_hash, display_name, avatar_id, bio, preferred_lang, xp, games_played, wins, losses, created_at, last_seen_at)
         VALUES (?, ?, ?, ?, ?, '', ?, 0, 0, 0, 0, ?, ?)`
      )
      .run(id, cleanName, passwordHash, cleanName, avatarId, preferredLang, now, now);
    return this.getUserById(id)!;
  }

  public getUserByUsername(username: string): DbUser | undefined {
    return this.db
      .prepare(`SELECT * FROM users WHERE username = ?`)
      .get(username.trim()) as DbUser | undefined;
  }

  public getUserById(id: string): DbUser | undefined {
    return this.db.prepare(`SELECT * FROM users WHERE id = ?`).get(id) as DbUser | undefined;
  }

  public touchLastSeen(userId: string): void {
    this.db.prepare(`UPDATE users SET last_seen_at = ? WHERE id = ?`).run(Date.now(), userId);
  }

  public updateUserProfile(
    userId: string,
    patch: { displayName?: string; avatarId?: string; bio?: string; preferredLang?: Language }
  ): UserProfile | null {
    const current = this.getUserById(userId);
    if (!current) return null;
    const displayName =
      typeof patch.displayName === 'string' && patch.displayName.trim().length >= 2
        ? patch.displayName.trim().slice(0, 24)
        : current.display_name || current.username;
    const avatarId =
      typeof patch.avatarId === 'string' && patch.avatarId.trim()
        ? patch.avatarId.trim().slice(0, 32)
        : current.avatar_id || 'lantern-villager';
    const bio =
      typeof patch.bio === 'string' ? patch.bio.trim().slice(0, 160) : current.bio || '';
    const preferredLang: Language =
      patch.preferredLang === 'vi' || patch.preferredLang === 'en'
        ? patch.preferredLang
        : (current.preferred_lang as Language) || 'en';

    this.db
      .prepare(
        `UPDATE users SET display_name = ?, avatar_id = ?, bio = ?, preferred_lang = ? WHERE id = ?`
      )
      .run(displayName, avatarId, bio, preferredLang, userId);

    return this.getPublicProfile(userId);
  }

  public getPublicProfile(userId: string): UserProfile | null {
    const u = this.getUserById(userId);
    if (!u) return null;

    const { level } = getLevelForXp(u.xp);
    const gamesPlayed = u.games_played || 0;
    const wins = u.wins || 0;
    const losses = u.losses || Math.max(0, gamesPlayed - wins);
    const winRate = gamesPlayed > 0 ? Math.round((wins / gamesPlayed) * 100) : 0;

    const roleRows = this.db
      .prepare(
        `SELECT role_id, games, wins FROM player_role_stats WHERE user_id = ? ORDER BY games DESC, wins DESC`
      )
      .all(userId) as Array<{ role_id: RoleId; games: number; wins: number }>;

    const roleStats = roleRows.map((r) => ({
      roleId: r.role_id,
      games: r.games,
      wins: r.wins,
      winRate: r.games > 0 ? Math.round((r.wins / r.games) * 100) : 0,
    }));

    const favoriteRoles = roleStats.slice(0, 3);

    const achRows = this.db
      .prepare(
        `SELECT achievement_id, unlocked_at FROM achievements WHERE user_id = ? ORDER BY unlocked_at DESC`
      )
      .all(userId) as Array<{ achievement_id: string; unlocked_at: number }>;

    const recentRows = this.db
      .prepare(
        `SELECT gs.id as game_id, gs.room_code, gs.mode, ra.role_id, gs.winning_team, ps.won, gs.rounds_played, gs.ended_at
         FROM player_sessions ps
         JOIN game_sessions gs ON gs.id = ps.game_id
         LEFT JOIN role_assignments ra ON ra.game_id = ps.game_id AND ra.user_id = ps.user_id
         WHERE ps.user_id = ? AND gs.status = 'FINISHED'
         ORDER BY gs.ended_at DESC
         LIMIT 20`
      )
      .all(userId) as Array<{
      game_id: string;
      room_code: string | null;
      mode: GameMode;
      role_id: RoleId | null;
      winning_team: WinnerTeam | null;
      won: number;
      rounds_played: number;
      ended_at: number | null;
    }>;

    return {
      id: u.id,
      username: u.username,
      displayName: u.display_name || u.username,
      avatarId: u.avatar_id || 'lantern-villager',
      bio: u.bio || '',
      preferredLang: (u.preferred_lang as Language) === 'vi' ? 'vi' : 'en',
      xp: u.xp,
      level,
      gamesPlayed,
      wins,
      losses,
      winRate,
      favoriteRoles,
      roleStats,
      achievements: achRows.map((a) => ({ id: a.achievement_id, unlockedAt: a.unlocked_at })),
      recentMatches: recentRows.map((m) => ({
        gameId: m.game_id,
        roomCode: m.room_code,
        mode: m.mode,
        role: m.role_id || 'villager',
        winningTeam: m.winning_team || 'village',
        won: Boolean(m.won),
        roundsPlayed: m.rounds_played,
        endedAt: m.ended_at || 0,
      })),
    };
  }

  public upsertRoomRecord(params: {
    code: string;
    name: string;
    hostId: string;
    isPublic: boolean;
    settings: RoomSettings;
    status: string;
  }): void {
    const now = Date.now();
    this.db
      .prepare(
        `INSERT INTO rooms (code, name, host_id, is_public, mode, settings_json, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(code) DO UPDATE SET
           name = excluded.name,
           host_id = excluded.host_id,
           is_public = excluded.is_public,
           mode = excluded.mode,
           settings_json = excluded.settings_json,
           status = excluded.status,
           updated_at = excluded.updated_at`
      )
      .run(
        params.code,
        params.name,
        params.hostId,
        params.isPublic ? 1 : 0,
        params.settings.mode,
        JSON.stringify(params.settings),
        params.status,
        now,
        now
      );
  }

  public createGameSession(params: {
    gameId: string;
    roomCode: string;
    settings: RoomSettings;
    startedAt: number;
    players: Array<{
      userId: string;
      username: string;
      displayName: string;
      seatNumber: number;
      isModerator: boolean;
      roleId?: RoleId;
      teamId?: string;
    }>;
  }): void {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare(
          `INSERT INTO game_sessions (id, room_code, mode, moderator_mode, status, rounds_played, settings_json, started_at)
           VALUES (?, ?, ?, ?, 'IN_PROGRESS', 0, ?, ?)`
        )
        .run(
          params.gameId,
          params.roomCode,
          params.settings.mode,
          params.settings.moderatorMode,
          JSON.stringify(params.settings),
          params.startedAt
        );

      const insertPs = this.db.prepare(
        `INSERT INTO player_sessions (game_id, user_id, username, display_name, seat_number, is_moderator)
         VALUES (?, ?, ?, ?, ?, ?)`
      );
      const insertRa = this.db.prepare(
        `INSERT INTO role_assignments (game_id, user_id, role_id, team_id, lover_user_id)
         VALUES (?, ?, ?, ?, NULL)`
      );

      for (const p of params.players) {
        insertPs.run(
          params.gameId,
          p.userId,
          p.username,
          p.displayName,
          p.seatNumber,
          p.isModerator ? 1 : 0
        );
        if (!p.isModerator && p.roleId && p.teamId) {
          insertRa.run(params.gameId, p.userId, p.roleId, p.teamId);
        }
      }

      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  public recordGameResultIdempotent(
    summary: GameResultSummary,
    rawVotes: Array<{ round: number; revoteRound: number; voterId: string; targetId: string | null; weight: number; timestamp: number }>,
    rawNightActions: Array<{ round: number; actorId: string; roleId: RoleId; actionType: string; targetId: string | null; secondTargetId: string | null; timestamp: number }>,
    loversMap: Record<string, string | null>
  ): boolean {
    const now = Date.now();
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const existing = this.db
        .prepare(`SELECT 1 FROM game_results WHERE game_id = ?`)
        .get(summary.gameId);
      if (existing) {
        this.db.exec('ROLLBACK');
        return false;
      }

      this.db
        .prepare(
          `UPDATE game_sessions
           SET status = 'FINISHED', winning_team = ?, win_reason_key = ?, rounds_played = ?, ended_at = ?
           WHERE id = ?`
        )
        .run(
          summary.winningTeam,
          summary.winReasonKey,
          summary.roundsPlayed,
          summary.endedAt,
          summary.gameId
        );

      this.db
        .prepare(
          `INSERT INTO game_results (game_id, room_code, mode, winning_team, win_reason_key, rounds_played, summary_json, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          summary.gameId,
          summary.roomCode,
          summary.mode,
          summary.winningTeam,
          summary.winReasonKey,
          summary.roundsPlayed,
          JSON.stringify(summary),
          now
        );

      const insertEvent = this.db.prepare(
        `INSERT OR IGNORE INTO game_events (id, game_id, round, phase, visibility, event_type, actor_id, target_id, summary_key, params_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const ev of summary.events) {
        insertEvent.run(
          ev.id,
          summary.gameId,
          ev.round,
          ev.phase,
          ev.visibility,
          ev.type,
          ev.actorId ?? null,
          ev.targetId ?? null,
          ev.summaryKey,
          JSON.stringify(ev.params || {}),
          ev.timestamp
        );
      }

      const insertVote = this.db.prepare(
        `INSERT INTO votes (id, game_id, round, revote_round, voter_id, target_id, weight, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const v of rawVotes) {
        insertVote.run(
          crypto.randomUUID(),
          summary.gameId,
          v.round,
          v.revoteRound,
          v.voterId,
          v.targetId ?? null,
          v.weight,
          v.timestamp
        );
      }

      const insertAction = this.db.prepare(
        `INSERT INTO night_actions (id, game_id, round, actor_id, role_id, action_type, target_id, second_target_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const a of rawNightActions) {
        insertAction.run(
          crypto.randomUUID(),
          summary.gameId,
          a.round,
          a.actorId,
          a.roleId,
          a.actionType,
          a.targetId ?? null,
          a.secondTargetId ?? null,
          a.timestamp
        );
      }

      const updatePs = this.db.prepare(
        `UPDATE player_sessions
         SET alive_at_end = ?, died_round = ?, death_cause = ?, won = ?, xp_earned = ?
         WHERE game_id = ? AND user_id = ?`
      );
      const updateLover = this.db.prepare(
        `UPDATE role_assignments SET lover_user_id = ? WHERE game_id = ? AND user_id = ?`
      );
      const updateUser = this.db.prepare(
        `UPDATE users
         SET xp = xp + ?, games_played = games_played + 1, wins = wins + ?, losses = losses + ?, last_seen_at = ?
         WHERE id = ?`
      );
      const upsertRoleStats = this.db.prepare(
        `INSERT INTO player_role_stats (user_id, role_id, games, wins, last_played_at)
         VALUES (?, ?, 1, ?, ?)
         ON CONFLICT(user_id, role_id) DO UPDATE SET
           games = games + 1,
           wins = wins + excluded.wins,
           last_played_at = excluded.last_played_at`
      );
      const unlockAchievement = this.db.prepare(
        `INSERT OR IGNORE INTO achievements (user_id, achievement_id, unlocked_at) VALUES (?, ?, ?)`
      );

      for (const p of summary.players) {
        const userRow = this.getUserById(p.playerId);
        if (!userRow) continue;

        updatePs.run(
          p.alive ? 1 : 0,
          p.diedRound ?? null,
          p.deathCause ?? null,
          p.won ? 1 : 0,
          p.xpEarned,
          summary.gameId,
          p.playerId
        );
        if (loversMap[p.playerId]) {
          updateLover.run(loversMap[p.playerId] ?? null, summary.gameId, p.playerId);
        }
        updateUser.run(
          p.xpEarned,
          p.won ? 1 : 0,
          p.won ? 0 : 1,
          now,
          p.playerId
        );
        upsertRoleStats.run(p.playerId, p.role, p.won ? 1 : 0, now);

        const nextGames = (userRow.games_played || 0) + 1;
        const nextWins = (userRow.wins || 0) + (p.won ? 1 : 0);

        unlockAchievement.run(p.playerId, 'first_blood_moon', now);
        if (nextGames >= 5) unlockAchievement.run(p.playerId, 'veteran_5', now);
        if (nextWins >= 10) unlockAchievement.run(p.playerId, 'champion_10', now);
        if (p.won) {
          if (summary.winningTeam === 'village') unlockAchievement.run(p.playerId, 'village_savior', now);
          if (p.role === 'werewolf' || p.role === 'white_werewolf') {
            unlockAchievement.run(p.playerId, 'apex_predator', now);
          }
          if (p.role === 'seer') unlockAchievement.run(p.playerId, 'true_sight', now);
          if (p.role === 'witch') unlockAchievement.run(p.playerId, 'master_brewer', now);
          if (
            summary.winningTeam === 'lovers' ||
            summary.winningTeam === 'jester' ||
            summary.winningTeam === 'serial_killer' ||
            summary.winningTeam === 'white_werewolf'
          ) {
            unlockAchievement.run(p.playerId, 'last_survivor', now);
          }
        }
      }

      this.db.exec('COMMIT');
      return true;
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  public getCompletedGameDetails(gameId: string): { status: 'NOT_FOUND' | 'IN_PROGRESS' | 'FINISHED'; summary?: GameResultSummary } {
    const session = this.db
      .prepare(`SELECT status FROM game_sessions WHERE id = ?`)
      .get(gameId) as { status: string } | undefined;

    if (!session) return { status: 'NOT_FOUND' };
    if (session.status !== 'FINISHED') return { status: 'IN_PROGRESS' };

    const resultRow = this.db
      .prepare(`SELECT summary_json FROM game_results WHERE game_id = ?`)
      .get(gameId) as { summary_json: string } | undefined;
    if (!resultRow) return { status: 'NOT_FOUND' };

    return {
      status: 'FINISHED',
      summary: JSON.parse(resultRow.summary_json) as GameResultSummary,
    };
  }

  public getLeaderboard(limit = 50) {
    return this.db
      .prepare(
        `SELECT id, username, display_name, avatar_id, xp, games_played, wins, losses,
                CASE WHEN games_played > 0 THEN ROUND((wins * 100.0) / games_played, 1) ELSE 0 END as win_rate
         FROM users
         WHERE games_played > 0
         ORDER BY wins DESC, win_rate DESC, xp DESC
         LIMIT ?`
      )
      .all(limit);
  }

  // Social: Friends, Invitations, Blocks, Reports
  public getFriends(userId: string) {
    const friends = this.db
      .prepare(
        `SELECT u.id, u.username, u.display_name, u.avatar_id, f.status
         FROM friends f
         JOIN users u ON u.id = f.friend_id
         WHERE f.user_id = ?`
      )
      .all(userId) as Array<{
      id: string;
      username: string;
      display_name: string;
      avatar_id: string;
      status: 'accepted' | 'pending';
    }>;

    const incoming = this.db
      .prepare(
        `SELECT u.id, u.username, u.display_name, u.avatar_id, f.status
         FROM friends f
         JOIN users u ON u.id = f.user_id
         WHERE f.friend_id = ? AND f.status = 'pending'`
      )
      .all(userId) as Array<{
      id: string;
      username: string;
      display_name: string;
      avatar_id: string;
      status: 'pending';
    }>;

    return { friends, incoming };
  }

  public sendFriendRequest(fromUserId: string, targetUsername: string): { ok: boolean; error?: string; targetId?: string } {
    const target = this.getUserByUsername(targetUsername);
    if (!target || target.id === fromUserId) {
      return { ok: false, error: 'Player not found' };
    }
    this.db
      .prepare(
        `INSERT OR IGNORE INTO friends (user_id, friend_id, status, created_at) VALUES (?, ?, 'pending', ?)`
      )
      .run(fromUserId, target.id, Date.now());
    return { ok: true, targetId: target.id };
  }

  public acceptFriendRequest(userId: string, requesterId: string): { ok: boolean; error?: string } {
    const pending = this.db
      .prepare(`SELECT 1 FROM friends WHERE user_id = ? AND friend_id = ? AND status = 'pending'`)
      .get(requesterId, userId);
    if (!pending) {
      return { ok: false, error: 'Friend request not found' };
    }
    const now = Date.now();
    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare(`UPDATE friends SET status = 'accepted' WHERE user_id = ? AND friend_id = ?`)
        .run(requesterId, userId);
      this.db
        .prepare(
          `INSERT OR REPLACE INTO friends (user_id, friend_id, status, created_at) VALUES (?, ?, 'accepted', ?)`
        )
        .run(userId, requesterId, now);
      this.db.exec('COMMIT');
      return { ok: true };
    } catch (err) {
      this.db.exec('ROLLBACK');
      return { ok: false, error: (err as Error).message };
    }
  }

  public removeFriend(userId: string, friendId: string): void {
    this.db
      .prepare(`DELETE FROM friends WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)`)
      .run(userId, friendId, friendId, userId);
  }

  public createInvitation(params: {
    fromUserId: string;
    toUserId: string;
    roomCode: string;
    roomName: string;
  }) {
    const id = crypto.randomUUID();
    const now = Date.now();
    this.db
      .prepare(
        `INSERT INTO room_invitations (id, from_user_id, to_user_id, room_code, room_name, status, created_at)
         VALUES (?, ?, ?, ?, ?, 'pending', ?)`
      )
      .run(id, params.fromUserId, params.toUserId, params.roomCode, params.roomName, now);
    return { id, createdAt: now };
  }

  public getPendingInvitations(userId: string) {
    return this.db
      .prepare(
        `SELECT ri.id, ri.room_code, ri.room_name, ri.from_user_id, u.username as from_username, ri.created_at
         FROM room_invitations ri
         JOIN users u ON u.id = ri.from_user_id
         WHERE ri.to_user_id = ? AND ri.status = 'pending'
         ORDER BY ri.created_at DESC
         LIMIT 20`
      )
      .all(userId) as Array<{
      id: string;
      room_code: string;
      room_name: string;
      from_user_id: string;
      from_username: string;
      created_at: number;
    }>;
  }

  public dismissInvitation(userId: string, inviteId: string): void {
    this.db
      .prepare(`UPDATE room_invitations SET status = 'dismissed' WHERE id = ? AND to_user_id = ?`)
      .run(inviteId, userId);
  }

  public blockUser(userId: string, targetUsername: string): { ok: boolean; error?: string; blockedId?: string } {
    const target = this.getUserByUsername(targetUsername);
    if (!target || target.id === userId) {
      return { ok: false, error: 'User not found' };
    }
    this.db
      .prepare(`INSERT OR IGNORE INTO blocked_users (user_id, blocked_id, created_at) VALUES (?, ?, ?)`)
      .run(userId, target.id, Date.now());
    return { ok: true, blockedId: target.id };
  }

  public unblockUser(userId: string, blockedId: string): void {
    this.db
      .prepare(`DELETE FROM blocked_users WHERE user_id = ? AND blocked_id = ?`)
      .run(userId, blockedId);
  }

  public getBlockedUsers(userId: string) {
    return this.db
      .prepare(
        `SELECT u.id, u.username, u.display_name, b.created_at
         FROM blocked_users b
         JOIN users u ON u.id = b.blocked_id
         WHERE b.user_id = ?`
      )
      .all(userId);
  }

  public getBlockedIdsSet(userId: string): Set<string> {
    const rows = this.db
      .prepare(`SELECT blocked_id FROM blocked_users WHERE user_id = ?`)
      .all(userId) as Array<{ blocked_id: string }>;
    return new Set(rows.map((r) => r.blocked_id));
  }

  public createReport(reporterId: string, targetUsername: string, roomCode: string | null, reason: string): void {
    this.db
      .prepare(
        `INSERT INTO reports (id, reporter_id, target_username, room_code, reason, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(crypto.randomUUID(), reporterId, targetUsername.trim().slice(0, 32), roomCode ?? null, reason.trim().slice(0, 300), Date.now());
  }

  public close(): void {
    this.db.close();
  }
}
