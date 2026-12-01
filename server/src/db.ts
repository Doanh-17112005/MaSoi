import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import { VEHICLES, COSMETIC_ITEMS } from '../../shared/catalog.js';
import { getRankTierForXp } from '../../shared/gameLogic.js';
import type { VehicleCustomization } from '../../shared/types.js';

export interface DbUser {
  id: string;
  username: string;
  password_hash: string;
  coins: number;
  xp: number;
  total_races: number;
  wins: number;
  best_wpm: number;
  avg_wpm: number;
  avg_accuracy: number;
  active_vehicle_id: string;
  body_color: string;
  wheel_style: string;
  decal_id: string;
  stripe_style: string;
  effect_id: string;
  body_kit?: string;
  spoiler?: string;
  underglow?: string;
  plate_text?: string;
  mmr?: number;
  login_streak?: number;
  last_login_date?: string | null;
  pass_xp?: number;
  created_at: number;
}

export class AppDatabase {
  public readonly db: DatabaseSync;

  constructor(dbPath = process.env.TYPERUSH_DB_PATH || './typerush.db') {
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.migrate();
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL UNIQUE COLLATE NOCASE,
        password_hash TEXT NOT NULL,
        coins INTEGER NOT NULL DEFAULT 250 CHECK(coins >= 0),
        xp INTEGER NOT NULL DEFAULT 0 CHECK(xp >= 0),
        total_races INTEGER NOT NULL DEFAULT 0,
        wins INTEGER NOT NULL DEFAULT 0,
        best_wpm INTEGER NOT NULL DEFAULT 0,
        avg_wpm REAL NOT NULL DEFAULT 0,
        avg_accuracy REAL NOT NULL DEFAULT 100,
        active_vehicle_id TEXT NOT NULL DEFAULT 'starter-spark',
        body_color TEXT NOT NULL DEFAULT '#3b82f6',
        wheel_style TEXT NOT NULL DEFAULT 'stock',
        decal_id TEXT NOT NULL DEFAULT 'none',
        stripe_style TEXT NOT NULL DEFAULT 'none',
        effect_id TEXT NOT NULL DEFAULT 'standard',
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS owned_vehicles (
        user_id TEXT NOT NULL,
        vehicle_id TEXT NOT NULL,
        acquired_at INTEGER NOT NULL,
        PRIMARY KEY (user_id, vehicle_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS owned_cosmetics (
        user_id TEXT NOT NULL,
        slot TEXT NOT NULL,
        item_id TEXT NOT NULL,
        acquired_at INTEGER NOT NULL,
        PRIMARY KEY (user_id, slot, item_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS transactions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        type TEXT NOT NULL,
        amount INTEGER NOT NULL,
        description TEXT NOT NULL,
        reference_id TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        UNIQUE (user_id, type, reference_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS race_history (
        id TEXT PRIMARY KEY,
        race_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        mode TEXT NOT NULL,
        room_code TEXT,
        map_id TEXT NOT NULL,
        difficulty TEXT NOT NULL,
        language TEXT NOT NULL,
        wpm INTEGER NOT NULL,
        accuracy REAL NOT NULL,
        rank INTEGER NOT NULL,
        finish_time_ms INTEGER,
        max_combo INTEGER NOT NULL DEFAULT 0,
        coins_earned INTEGER NOT NULL DEFAULT 0,
        xp_earned INTEGER NOT NULL DEFAULT 0,
        replay_json TEXT,
        mistyped_chars_json TEXT,
        created_at INTEGER NOT NULL,
        UNIQUE (race_id, user_id),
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

      CREATE TABLE IF NOT EXISTS clubs (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL UNIQUE COLLATE NOCASE,
        tag TEXT NOT NULL UNIQUE COLLATE NOCASE,
        description TEXT NOT NULL DEFAULT '',
        owner_id TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS club_members (
        club_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'member',
        joined_at INTEGER NOT NULL,
        PRIMARY KEY (club_id, user_id),
        FOREIGN KEY (club_id) REFERENCES clubs(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS tournaments (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'OPEN',
        map_id TEXT NOT NULL DEFAULT 'neon-city',
        difficulty TEXT NOT NULL DEFAULT 'normal',
        max_players INTEGER NOT NULL DEFAULT 8,
        created_by TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS tournament_participants (
        tournament_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        best_wpm INTEGER NOT NULL DEFAULT 0,
        races_completed INTEGER NOT NULL DEFAULT 0,
        joined_at INTEGER NOT NULL,
        PRIMARY KEY (tournament_id, user_id),
        FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS daily_claims (
        user_id TEXT NOT NULL,
        claim_key TEXT NOT NULL,
        date_str TEXT NOT NULL,
        claimed_at INTEGER NOT NULL,
        PRIMARY KEY (user_id, claim_key, date_str),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS garage_loadouts (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        name TEXT NOT NULL,
        config_json TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS favorite_vehicles (
        user_id TEXT NOT NULL,
        vehicle_id TEXT NOT NULL,
        PRIMARY KEY (user_id, vehicle_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS blocked_users (
        user_id TEXT NOT NULL,
        blocked_id TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        PRIMARY KEY (user_id, blocked_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS abuse_reports (
        id TEXT PRIMARY KEY,
        reporter_id TEXT NOT NULL,
        target_username TEXT NOT NULL,
        reason TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS racing_pass_claims (
        user_id TEXT NOT NULL,
        tier INTEGER NOT NULL,
        claimed_at INTEGER NOT NULL,
        PRIMARY KEY (user_id, tier),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
    `);

    const safeAlterCols = [
      `ALTER TABLE users ADD COLUMN body_kit TEXT NOT NULL DEFAULT 'stock'`,
      `ALTER TABLE users ADD COLUMN spoiler TEXT NOT NULL DEFAULT 'none'`,
      `ALTER TABLE users ADD COLUMN underglow TEXT NOT NULL DEFAULT 'none'`,
      `ALTER TABLE users ADD COLUMN plate_text TEXT NOT NULL DEFAULT 'RUSH01'`,
      `ALTER TABLE users ADD COLUMN mmr INTEGER NOT NULL DEFAULT 1000`,
      `ALTER TABLE users ADD COLUMN login_streak INTEGER NOT NULL DEFAULT 1`,
      `ALTER TABLE users ADD COLUMN last_login_date TEXT`,
      `ALTER TABLE users ADD COLUMN pass_xp INTEGER NOT NULL DEFAULT 0`,
    ];
    for (const sql of safeAlterCols) {
      try {
        this.db.exec(sql);
      } catch {
        // Column already exists
      }
    }
  }

  public createUser(username: string, passwordHash: string): DbUser {
    const id = crypto.randomUUID();
    const now = Date.now();
    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare(
          `INSERT INTO users (id, username, password_hash, coins, xp, created_at)
           VALUES (?, ?, ?, 250, 0, ?)`
        )
        .run(id, username.trim(), passwordHash, now);

      const insertVehicle = this.db.prepare(
        `INSERT INTO owned_vehicles (user_id, vehicle_id, acquired_at) VALUES (?, ?, ?)`
      );
      for (const v of VEHICLES) {
        if (v.starterUnlocked || v.price === 0) {
          insertVehicle.run(id, v.id, now);
        }
      }

      const insertCosmetic = this.db.prepare(
        `INSERT INTO owned_cosmetics (user_id, slot, item_id, acquired_at) VALUES (?, ?, ?, ?)`
      );
      for (const c of COSMETIC_ITEMS) {
        if (c.price === 0) {
          insertCosmetic.run(id, c.slot, c.id, now);
        }
      }

      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    return this.getUserById(id)!;
  }

  public getUserByUsername(username: string): DbUser | undefined {
    return this.db
      .prepare(`SELECT * FROM users WHERE username = ?`)
      .get(username.trim()) as DbUser | undefined;
  }

  public getUserById(id: string): DbUser | undefined {
    return this.db
      .prepare(`SELECT * FROM users WHERE id = ?`)
      .get(id) as DbUser | undefined;
  }

  public getUserCustomization(userId: string): VehicleCustomization {
    const u = this.getUserById(userId);
    if (!u) {
      return {
        vehicleId: 'starter-spark',
        bodyColor: '#3b82f6',
        wheelStyle: 'stock',
        decalId: 'none',
        stripeStyle: 'none',
        effectId: 'standard',
      };
    }
    return {
      vehicleId: u.active_vehicle_id,
      bodyColor: u.body_color,
      wheelStyle: u.wheel_style,
      decalId: u.decal_id,
      stripeStyle: u.stripe_style,
      effectId: u.effect_id,
      bodyKit: u.body_kit || 'stock',
      spoiler: u.spoiler || 'none',
      underglow: u.underglow || 'none',
      plateText: u.plate_text || 'RUSH01',
    };
  }

  public getPublicUserProfile(userId: string) {
    const u = this.getUserById(userId);
    if (!u) return null;
    const rank = getRankTierForXp(u.xp);
    return {
      id: u.id,
      username: u.username,
      coins: u.coins,
      xp: u.xp,
      mmr: u.mmr ?? 1000,
      loginStreak: u.login_streak ?? 1,
      passXp: u.pass_xp ?? 0,
      level: rank.level,
      rankTier: rank.tier,
      nextLevelXp: rank.nextLevelXp,
      totalRaces: u.total_races,
      wins: u.wins,
      winRate: u.total_races > 0 ? Math.round((u.wins / u.total_races) * 100) : 0,
      bestWpm: u.best_wpm,
      avgWpm: Math.round(u.avg_wpm),
      avgAccuracy: Math.round(u.avg_accuracy * 10) / 10,
      vehicle: {
        vehicleId: u.active_vehicle_id,
        bodyColor: u.body_color,
        wheelStyle: u.wheel_style,
        decalId: u.decal_id,
        stripeStyle: u.stripe_style,
        effectId: u.effect_id,
        bodyKit: u.body_kit || 'stock',
        spoiler: u.spoiler || 'none',
        underglow: u.underglow || 'none',
        plateText: u.plate_text || 'RUSH01',
      },
    };
  }

  public getOwnedVehicles(userId: string): string[] {
    const rows = this.db
      .prepare(`SELECT vehicle_id FROM owned_vehicles WHERE user_id = ?`)
      .all(userId) as Array<{ vehicle_id: string }>;
    return rows.map((r) => r.vehicle_id);
  }

  public getOwnedCosmetics(userId: string): Array<{ slot: string; itemId: string }> {
    const rows = this.db
      .prepare(`SELECT slot, item_id FROM owned_cosmetics WHERE user_id = ?`)
      .all(userId) as Array<{ slot: string; item_id: string }>;
    return rows.map((r) => ({ slot: r.slot, itemId: r.item_id }));
  }

  public updateGarageCustomization(
    userId: string,
    customization: Partial<VehicleCustomization>
  ): VehicleCustomization {
    const current = this.getUserCustomization(userId);
    const ownedVehicles = new Set(this.getOwnedVehicles(userId));
    const ownedCosmetics = new Set(
      this.getOwnedCosmetics(userId).map((c) => `${c.slot}:${c.itemId}`)
    );

    const next: VehicleCustomization = {
      vehicleId:
        customization.vehicleId && ownedVehicles.has(customization.vehicleId)
          ? customization.vehicleId
          : current.vehicleId,
      bodyColor:
        customization.bodyColor && /^#[0-9a-fA-F]{6}$/.test(customization.bodyColor)
          ? customization.bodyColor
          : current.bodyColor,
      wheelStyle:
        customization.wheelStyle && ownedCosmetics.has(`wheelStyle:${customization.wheelStyle}`)
          ? customization.wheelStyle
          : current.wheelStyle,
      decalId:
        customization.decalId && ownedCosmetics.has(`decalId:${customization.decalId}`)
          ? customization.decalId
          : current.decalId,
      stripeStyle:
        customization.stripeStyle && ownedCosmetics.has(`stripeStyle:${customization.stripeStyle}`)
          ? customization.stripeStyle
          : current.stripeStyle,
      effectId:
        customization.effectId && ownedCosmetics.has(`effectId:${customization.effectId}`)
          ? customization.effectId
          : current.effectId,
      bodyKit:
        customization.bodyKit && ['stock', 'street', 'gt-wide'].includes(customization.bodyKit)
          ? customization.bodyKit
          : current.bodyKit || 'stock',
      spoiler:
        customization.spoiler && ['none', 'lip', 'gt-wing'].includes(customization.spoiler)
          ? customization.spoiler
          : current.spoiler || 'none',
      underglow:
        customization.underglow && ['none', 'sky', 'orange', 'emerald', 'purple'].includes(customization.underglow)
          ? customization.underglow
          : current.underglow || 'none',
      plateText:
        typeof customization.plateText === 'string'
          ? customization.plateText.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 8) || 'RUSH01'
          : current.plateText || 'RUSH01',
    };

    this.db
      .prepare(
        `UPDATE users
         SET active_vehicle_id = ?, body_color = ?, wheel_style = ?, decal_id = ?, stripe_style = ?, effect_id = ?,
             body_kit = ?, spoiler = ?, underglow = ?, plate_text = ?
         WHERE id = ?`
      )
      .run(
        next.vehicleId,
        next.bodyColor,
        next.wheelStyle,
        next.decalId,
        next.stripeStyle,
        next.effectId,
        next.bodyKit || 'stock',
        next.spoiler || 'none',
        next.underglow || 'none',
        next.plateText || 'RUSH01',
        userId
      );

    return next;
  }

  public purchaseVehicle(
    userId: string,
    vehicleId: string
  ): { ok: boolean; error?: string; coins?: number } {
    const vehicle = VEHICLES.find((v) => v.id === vehicleId);
    if (!vehicle) return { ok: false, error: 'Vehicle not found' };

    this.db.exec('BEGIN IMMEDIATE');
    try {
      const user = this.getUserById(userId);
      if (!user) {
        this.db.exec('ROLLBACK');
        return { ok: false, error: 'User not found' };
      }

      const already = this.db
        .prepare(`SELECT 1 FROM owned_vehicles WHERE user_id = ? AND vehicle_id = ?`)
        .get(userId, vehicleId);
      if (already) {
        this.db.exec('ROLLBACK');
        return { ok: false, error: 'Vehicle already owned' };
      }

      if (user.coins < vehicle.price) {
        this.db.exec('ROLLBACK');
        return { ok: false, error: 'Insufficient Rush Coins' };
      }

      const newCoins = user.coins - vehicle.price;
      this.db.prepare(`UPDATE users SET coins = ? WHERE id = ?`).run(newCoins, userId);
      this.db
        .prepare(`INSERT INTO owned_vehicles (user_id, vehicle_id, acquired_at) VALUES (?, ?, ?)`)
        .run(userId, vehicleId, Date.now());
      this.db
        .prepare(
          `INSERT INTO transactions (id, user_id, type, amount, description, reference_id, created_at)
           VALUES (?, ?, 'PURCHASE', ?, ?, ?, ?)`
        )
        .run(
          crypto.randomUUID(),
          userId,
          -vehicle.price,
          `Purchased vehicle: ${vehicle.name}`,
          `vehicle:${vehicleId}`,
          Date.now()
        );

      this.db.exec('COMMIT');
      return { ok: true, coins: newCoins };
    } catch (err) {
      this.db.exec('ROLLBACK');
      return { ok: false, error: (err as Error).message };
    }
  }

  public purchaseCosmetic(
    userId: string,
    slot: string,
    itemId: string
  ): { ok: boolean; error?: string; coins?: number } {
    const item = COSMETIC_ITEMS.find((c) => c.slot === slot && c.id === itemId);
    if (!item) return { ok: false, error: 'Cosmetic item not found' };

    this.db.exec('BEGIN IMMEDIATE');
    try {
      const user = this.getUserById(userId);
      if (!user) {
        this.db.exec('ROLLBACK');
        return { ok: false, error: 'User not found' };
      }

      const already = this.db
        .prepare(`SELECT 1 FROM owned_cosmetics WHERE user_id = ? AND slot = ? AND item_id = ?`)
        .get(userId, slot, itemId);
      if (already) {
        this.db.exec('ROLLBACK');
        return { ok: false, error: 'Item already owned' };
      }

      if (user.coins < item.price) {
        this.db.exec('ROLLBACK');
        return { ok: false, error: 'Insufficient Rush Coins' };
      }

      const newCoins = user.coins - item.price;
      this.db.prepare(`UPDATE users SET coins = ? WHERE id = ?`).run(newCoins, userId);
      this.db
        .prepare(
          `INSERT INTO owned_cosmetics (user_id, slot, item_id, acquired_at) VALUES (?, ?, ?, ?)`
        )
        .run(userId, slot, itemId, Date.now());
      this.db
        .prepare(
          `INSERT INTO transactions (id, user_id, type, amount, description, reference_id, created_at)
           VALUES (?, ?, 'PURCHASE', ?, ?, ?, ?)`
        )
        .run(
          crypto.randomUUID(),
          userId,
          -item.price,
          `Purchased cosmetic: ${item.name}`,
          `cosmetic:${slot}:${itemId}`,
          Date.now()
        );

      this.db.exec('COMMIT');
      return { ok: true, coins: newCoins };
    } catch (err) {
      this.db.exec('ROLLBACK');
      return { ok: false, error: (err as Error).message };
    }
  }

  public recordRaceResultIdempotent(params: {
    raceId: string;
    userId: string;
    mode: 'multiplayer' | 'solo' | 'ghost' | 'ranked';
    roomCode: string | null;
    mapId: string;
    difficulty: string;
    language: string;
    wpm: number;
    accuracy: number;
    rank: number;
    finishTimeMs: number | null;
    maxCombo: number;
    coinsEarned: number;
    xpEarned: number;
    isWin: boolean;
    replayJson?: string | null;
    mistypedCharsJson?: string | null;
  }): boolean {
    const now = Date.now();
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const existing = this.db
        .prepare(`SELECT 1 FROM race_history WHERE race_id = ? AND user_id = ?`)
        .get(params.raceId, params.userId);
      if (existing) {
        this.db.exec('ROLLBACK');
        return false; // Duplicate reward prevented
      }

      const user = this.getUserById(params.userId);
      if (!user) {
        this.db.exec('ROLLBACK');
        return false;
      }

      this.db
        .prepare(
          `INSERT INTO race_history
           (id, race_id, user_id, mode, room_code, map_id, difficulty, language, wpm, accuracy, rank, finish_time_ms, max_combo, coins_earned, xp_earned, replay_json, mistyped_chars_json, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          crypto.randomUUID(),
          params.raceId,
          params.userId,
          params.mode,
          params.roomCode,
          params.mapId,
          params.difficulty,
          params.language,
          params.wpm,
          params.accuracy,
          params.rank,
          params.finishTimeMs,
          params.maxCombo,
          params.coinsEarned,
          params.xpEarned,
          params.replayJson ?? null,
          params.mistypedCharsJson ?? null,
          now
        );

      const nextTotal = user.total_races + 1;
      const nextWins = user.wins + (params.isWin ? 1 : 0);
      const nextBestWpm = Math.max(user.best_wpm, params.wpm);
      const nextAvgWpm = (user.avg_wpm * user.total_races + params.wpm) / nextTotal;
      const nextAvgAcc = (user.avg_accuracy * user.total_races + params.accuracy) / nextTotal;

      this.db
        .prepare(
          `UPDATE users
           SET coins = coins + ?, xp = xp + ?, pass_xp = pass_xp + ?, total_races = ?, wins = ?, best_wpm = ?, avg_wpm = ?, avg_accuracy = ?
           WHERE id = ?`
        )
        .run(
          params.coinsEarned,
          params.xpEarned,
          Math.max(15, Math.floor(params.xpEarned / 2)),
          nextTotal,
          nextWins,
          nextBestWpm,
          nextAvgWpm,
          nextAvgAcc,
          params.userId
        );

      if (params.coinsEarned > 0) {
        this.db
          .prepare(
            `INSERT INTO transactions (id, user_id, type, amount, description, reference_id, created_at)
             VALUES (?, ?, 'REWARD', ?, ?, ?, ?)`
          )
          .run(
            crypto.randomUUID(),
            params.userId,
            params.coinsEarned,
            `Race reward (${params.mode}, Rank #${params.rank})`,
            `race:${params.raceId}`,
            now
          );
      }

      this.db.exec('COMMIT');
      return true;
    } catch {
      this.db.exec('ROLLBACK');
      return false;
    }
  }

  public getTransactions(userId: string, limit = 30) {
    return this.db
      .prepare(
        `SELECT id, type, amount, description, reference_id, created_at
         FROM transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT ?`
      )
      .all(userId, limit);
  }

  public getRaceHistory(userId: string, limit = 30) {
    return this.db
      .prepare(
        `SELECT id, race_id, mode, room_code, map_id, difficulty, language, wpm, accuracy, rank, finish_time_ms, max_combo, coins_earned, xp_earned, created_at
         FROM race_history WHERE user_id = ? ORDER BY created_at DESC LIMIT ?`
      )
      .all(userId, limit);
  }

  public getLoadouts(userId: string) {
    return this.db
      .prepare(`SELECT id, name, config_json, created_at FROM garage_loadouts WHERE user_id = ? ORDER BY created_at DESC LIMIT 3`)
      .all(userId);
  }

  public saveLoadout(userId: string, name: string, config: VehicleCustomization): { id: string } {
    const countRow = this.db
      .prepare(`SELECT COUNT(*) as c FROM garage_loadouts WHERE user_id = ?`)
      .get(userId) as { c: number };
    if (countRow.c >= 3) {
      const oldest = this.db
        .prepare(`SELECT id FROM garage_loadouts WHERE user_id = ? ORDER BY created_at ASC LIMIT 1`)
        .get(userId) as { id: string } | undefined;
      if (oldest) {
        this.db.prepare(`DELETE FROM garage_loadouts WHERE id = ?`).run(oldest.id);
      }
    }
    const id = crypto.randomUUID();
    this.db
      .prepare(`INSERT INTO garage_loadouts (id, user_id, name, config_json, created_at) VALUES (?, ?, ?, ?, ?)`)
      .run(id, userId, name.slice(0, 24), JSON.stringify(config), Date.now());
    return { id };
  }

  public getFavorites(userId: string): string[] {
    const rows = this.db
      .prepare(`SELECT vehicle_id FROM favorite_vehicles WHERE user_id = ?`)
      .all(userId) as Array<{ vehicle_id: string }>;
    return rows.map((r) => r.vehicle_id);
  }

  public toggleFavorite(userId: string, vehicleId: string): string[] {
    const exists = this.db
      .prepare(`SELECT 1 FROM favorite_vehicles WHERE user_id = ? AND vehicle_id = ?`)
      .get(userId, vehicleId);
    if (exists) {
      this.db.prepare(`DELETE FROM favorite_vehicles WHERE user_id = ? AND vehicle_id = ?`).run(userId, vehicleId);
    } else {
      this.db.prepare(`INSERT INTO favorite_vehicles (user_id, vehicle_id) VALUES (?, ?)`).run(userId, vehicleId);
    }
    return this.getFavorites(userId);
  }

  public applyRankedMmr(userId: string, delta: number): void {
    this.db
      .prepare(`UPDATE users SET mmr = MAX(100, mmr + ?) WHERE id = ?`)
      .run(Math.round(delta), userId);
  }

  public close(): void {
    this.db.close();
  }
}
