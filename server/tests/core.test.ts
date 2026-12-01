import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  calculateAccuracy,
  calculateProgress,
  calculateWpm,
  countPrefixMatches,
  getRankTierForXp,
  validateRoomCode,
} from '../../shared/gameLogic.js';
import { AppDatabase } from '../src/db.js';
import { hashPassword, verifyPassword, signToken, verifyToken } from '../src/auth.js';

describe('Shared Game Logic', () => {
  it('calculates WPM and accuracy accurately', () => {
    expect(calculateWpm(250, 60_000)).toBe(50);
    expect(calculateWpm(0, 60_000)).toBe(0);
    expect(calculateAccuracy(95, 100)).toBe(95);
    expect(calculateAccuracy(100, 0)).toBe(100);
    expect(calculateProgress(50, 100)).toBe(50);
    expect(countPrefixMatches('hello world', 'hello wox')).toBe(8);
  });

  it('validates room codes and computes rank tiers', () => {
    expect(validateRoomCode('AB12CD')).toBe(true);
    expect(validateRoomCode('bad!')).toBe(false);
    expect(getRankTierForXp(0).tier).toBe('Rookie');
    expect(getRankTierForXp(250).tier).toBe('Bronze');
    expect(getRankTierForXp(25000).tier).toBe('Legend');
  });
});

describe('Auth & Database Persistence', () => {
  let dbPath: string;
  let db: AppDatabase;

  beforeEach(() => {
    dbPath = path.join(os.tmpdir(), `typerush-test-${Date.now()}-${Math.random()}.db`);
    db = new AppDatabase(dbPath);
  });

  afterEach(() => {
    db.close();
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
  });

  it('hashes passwords and signs/verifies tokens', () => {
    const hash = hashPassword('secret123');
    expect(verifyPassword('secret123', hash)).toBe(true);
    expect(verifyPassword('wrong', hash)).toBe(false);

    const token = signToken('u1', 'racer1');
    const verified = verifyToken(token);
    expect(verified?.userId).toBe('u1');
    expect(verified?.username).toBe('racer1');
    expect(verifyToken(token + 'tamper')).toBeNull();
  });

  it('enforces atomic purchases and prevents duplicate rewards', () => {
    const user = db.createUser('racer_one', hashPassword('pass123'));
    expect(user.coins).toBe(250);
    expect(db.getOwnedVehicles(user.id).length).toBe(6);

    // Cannot buy expensive car with 250 coins
    const failBuy = db.purchaseVehicle(user.id, 'sports-spectre');
    expect(failBuy.ok).toBe(false);

    // Record race reward idempotently
    const first = db.recordRaceResultIdempotent({
      raceId: 'race-1',
      userId: user.id,
      mode: 'multiplayer',
      roomCode: 'ABC123',
      mapId: 'neon-city',
      difficulty: 'normal',
      language: 'en',
      wpm: 80,
      accuracy: 98,
      rank: 1,
      finishTimeMs: 25000,
      maxCombo: 40,
      coinsEarned: 300,
      xpEarned: 120,
      isWin: true,
    });
    expect(first).toBe(true);

    // Duplicate raceId must be rejected
    const duplicate = db.recordRaceResultIdempotent({
      raceId: 'race-1',
      userId: user.id,
      mode: 'multiplayer',
      roomCode: 'ABC123',
      mapId: 'neon-city',
      difficulty: 'normal',
      language: 'en',
      wpm: 80,
      accuracy: 98,
      rank: 1,
      finishTimeMs: 25000,
      maxCombo: 40,
      coinsEarned: 300,
      xpEarned: 120,
      isWin: true,
    });
    expect(duplicate).toBe(false);

    // Now has 550 coins -> can buy sports-spectre (450)
    const okBuy = db.purchaseVehicle(user.id, 'sports-spectre');
    expect(okBuy.ok).toBe(true);
    expect(okBuy.coins).toBe(100);

    // Cannot buy already-owned vehicle
    const dupBuy = db.purchaseVehicle(user.id, 'sports-spectre');
    expect(dupBuy.ok).toBe(false);
  });
});
