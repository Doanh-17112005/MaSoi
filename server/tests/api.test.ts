import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createAppServer } from '../src/index.js';

describe('REST APIs: Solo, Coach, Shop, Social, Tournaments, Health', () => {
  let dbPath: string;
  let instance: ReturnType<typeof createAppServer>;
  let baseUrl: string;

  beforeAll(async () => {
    dbPath = path.join(os.tmpdir(), `typerush-api-${Date.now()}.db`);
    instance = createAppServer({ dbPath });
    await new Promise<void>((resolve) => {
      instance.server.listen(0, '127.0.0.1', () => {
        const addr = instance.server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 3098;
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await instance.close();
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
  });

  it('serves health, solo race, coach analytics, daily missions, shop, clubs, and tournaments', async () => {
    const health = await fetch(`${baseUrl}/api/health`);
    expect(health.status).toBe(200);
    const hJson = (await health.json()) as { status: string };
    expect(hJson.status).toBe('ok');

    // Register two users
    const r1 = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'api_user_1', password: 'password123' }),
    });
    const { token: t1 } = (await r1.json()) as { token: string };

    const r2 = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'api_user_2', password: 'password123' }),
    });
    const { token: t2 } = (await r2.json()) as { token: string };

    // Complete solo race -> feeds leaderboard, ghosts, and AI Coach
    const soloRes = await fetch(`${baseUrl}/api/solo/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t1}` },
      body: JSON.stringify({
        raceId: 'solo-race-1',
        mode: 'solo',
        mapId: 'space-circuit',
        difficulty: 'normal',
        language: 'en',
        correctChars: 120,
        totalKeystrokes: 125,
        elapsedMs: 18000,
        maxCombo: 45,
        replayFrames: [{ t: 0, p: 0 }, { t: 18000, p: 100 }],
        mistypedChars: { e: 3, t: 2 },
      }),
    });
    expect(soloRes.status).toBe(200);
    const soloJson = (await soloRes.json()) as { wpm: number; coinsEarned: number };
    expect(soloJson.wpm).toBeGreaterThan(50);
    expect(soloJson.coinsEarned).toBeGreaterThan(0);

    // AI Coach analysis
    const coachRes = await fetch(`${baseUrl}/api/coach/analysis`, {
      headers: { Authorization: `Bearer ${t1}` },
    });
    const coachJson = (await coachRes.json()) as { hasData: boolean; weakChars: Array<{ char: string }> };
    expect(coachJson.hasData).toBe(true);
    expect(coachJson.weakChars[0].char).toBe('e');

    // Daily mission claim & duplicate claim rejection
    const claim1 = await fetch(`${baseUrl}/api/economy/daily-claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t1}` },
      body: JSON.stringify({ claimKey: 'daily_login' }),
    });
    expect(claim1.status).toBe(200);

    const claimDup = await fetch(`${baseUrl}/api/economy/daily-claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t1}` },
      body: JSON.stringify({ claimKey: 'daily_login' }),
    });
    expect(claimDup.status).toBe(409);

    // Purchase cosmetic & equip in garage
    const buyCos = await fetch(`${baseUrl}/api/shop/purchase-cosmetic`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t1}` },
      body: JSON.stringify({ slot: 'stripeStyle', itemId: 'twin-center' }),
    });
    expect(buyCos.status).toBe(200);

    const garRes = await fetch(`${baseUrl}/api/garage`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t1}` },
      body: JSON.stringify({ stripeStyle: 'twin-center', bodyColor: '#f97316' }),
    });
    const garJson = (await garRes.json()) as { customization: { stripeStyle: string; bodyColor: string } };
    expect(garJson.customization.stripeStyle).toBe('twin-center');
    expect(garJson.customization.bodyColor).toBe('#f97316');

    // Clubs & Tournaments
    const clubRes = await fetch(`${baseUrl}/api/social/clubs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t1}` },
      body: JSON.stringify({ name: 'Apex Legends Club', tag: 'APEX' }),
    });
    expect(clubRes.status).toBe(201);

    const tourRes = await fetch(`${baseUrl}/api/tournaments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t2}` },
      body: JSON.stringify({ name: 'Grand Prix Cup', mapId: 'night-tokyo' }),
    });
    expect(tourRes.status).toBe(201);
  });
});
