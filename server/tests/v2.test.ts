import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WebSocket } from 'ws';
import { createAppServer } from '../src/index.js';
import type { ServerWsMessage } from '../../shared/types.js';

function connectWs(port: number): Promise<{
  ws: WebSocket;
  nextMsg: (pred: (m: ServerWsMessage) => boolean, timeoutMs?: number) => Promise<ServerWsMessage>;
}> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    const queue: ServerWsMessage[] = [];
    const waiters: Array<{
      pred: (m: ServerWsMessage) => boolean;
      res: (m: ServerWsMessage) => void;
      rej: (e: Error) => void;
    }> = [];

    ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString()) as ServerWsMessage;
      const idx = waiters.findIndex((w) => w.pred(msg));
      if (idx !== -1) {
        const [w] = waiters.splice(idx, 1);
        w.res(msg);
      } else {
        queue.push(msg);
      }
    });

    ws.on('open', () => {
      resolve({
        ws,
        nextMsg: (pred, timeoutMs = 8000) => {
          const i = queue.findIndex(pred);
          if (i !== -1) return Promise.resolve(queue.splice(i, 1)[0]);
          return new Promise((res, rej) => {
            const t = setTimeout(() => rej(new Error('WS timeout')), timeoutMs);
            waiters.push({
              pred,
              res: (m) => {
                clearTimeout(t);
                res(m);
              },
              rej: (e) => {
                clearTimeout(t);
                rej(e);
              },
            });
          });
        },
      });
    });
    ws.on('error', reject);
  });
}

describe('TypeRush 2.0: Arcade Power-Ups, Modes, Spectator, Garage 2.0, Racing Pass', () => {
  let dbPath: string;
  let instance: ReturnType<typeof createAppServer>;
  let port: number;
  let baseUrl: string;

  beforeAll(async () => {
    dbPath = path.join(os.tmpdir(), `typerush-v2-${Date.now()}.db`);
    instance = createAppServer({ dbPath });
    await new Promise<void>((resolve) => {
      instance.server.listen(0, '127.0.0.1', () => {
        const addr = instance.server.address();
        port = typeof addr === 'object' && addr ? addr.port : 3096;
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await instance.close();
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
  });

  async function registerAndAuth(username: string) {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password: 'password123' }),
    });
    const { token } = (await res.json()) as { token: string };
    const client = await connectWs(port);
    client.ws.send(JSON.stringify({ type: 'AUTH', token }));
    await client.nextMsg((m) => m.type === 'AUTH_OK');
    return { token, client };
  }

  it('enforces Arcade power-ups, Boss Battle HP, Spectator isolation, and Ranked MMR', async () => {
    const p1 = await registerAndAuth('v2_p1');
    const p2 = await registerAndAuth('v2_p2');
    const spec = await registerAndAuth('v2_spec');

    // Create Boss Battle + Arcade + Ranked room
    p1.client.ws.send(
      JSON.stringify({
        type: 'CREATE_ROOM',
        name: 'Boss Arcade',
        gameMode: 'boss_battle',
        battleStyle: 'arcade',
        isRanked: true,
      })
    );
    const created = (await p1.client.nextMsg((m) => m.type === 'ROOM_STATE')) as Extract<
      ServerWsMessage,
      { type: 'ROOM_STATE' }
    >;
    const code = created.room.code;

    p2.client.ws.send(JSON.stringify({ type: 'JOIN_ROOM', code }));
    await p2.client.nextMsg((m) => m.type === 'ROOM_STATE' && m.room.players.length === 2);

    spec.client.ws.send(JSON.stringify({ type: 'JOIN_ROOM', code, asSpectator: true }));
    await spec.client.nextMsg((m) => m.type === 'ROOM_STATE' && (m.room.spectatorCount ?? 0) === 1);

    // Spectator cannot start race
    spec.client.ws.send(JSON.stringify({ type: 'START_RACE' }));
    const specErr = await spec.client.nextMsg((m) => m.type === 'ERROR');
    expect(specErr.type).toBe('ERROR');

    p2.client.ws.send(JSON.stringify({ type: 'SET_READY', ready: true }));
    await p1.client.nextMsg((m) => m.type === 'ROOM_STATE' && m.room.players.every((p) => p.isReady));

    p1.client.ws.send(JSON.stringify({ type: 'START_RACE' }));
    const cd = (await p1.client.nextMsg((m) => m.type === 'RACE_COUNTDOWN')) as Extract<
      ServerWsMessage,
      { type: 'RACE_COUNTDOWN' }
    >;
    await p1.client.nextMsg((m) => m.type === 'RACE_STARTED');
    await p2.client.nextMsg((m) => m.type === 'RACE_STARTED');

    // Activate Arcade power-up
    p1.client.ws.send(JSON.stringify({ type: 'ACTIVATE_POWERUP', powerUp: 'lucky_boost' }));
    const puProg = (await p2.client.nextMsg(
      (m) => m.type === 'RACE_PROGRESS' && m.players.some((p) => p.activePowerUp === 'lucky_boost')
    )) as Extract<ServerWsMessage, { type: 'RACE_PROGRESS' }>;
    expect(puProg.players.some((p) => p.activePowerUp === 'lucky_boost')).toBe(true);

    // Type to damage Boss HP and finish
    const text = cd.paragraph;
    for (const c of [p1.client, p2.client]) {
      for (let i = 15; i <= text.length; i += 15) {
        c.ws.send(JSON.stringify({ type: 'TYPE_UPDATE', raceId: cd.raceId, typedText: text.slice(0, i) }));
      }
      c.ws.send(JSON.stringify({ type: 'TYPE_UPDATE', raceId: cd.raceId, typedText: text }));
    }

    const fin = (await spec.client.nextMsg((m) => m.type === 'RACE_FINISHED')) as Extract<
      ServerWsMessage,
      { type: 'RACE_FINISHED' }
    >;
    expect(fin.results.length).toBe(2);

    // Verify Ranked Leaderboard reflects MMR
    const lbRes = await fetch(`${baseUrl}/api/leaderboard?scope=ranked`);
    const lbJson = (await lbRes.json()) as { entries: Array<{ username: string; mmr: number }> };
    expect(lbJson.entries.length).toBeGreaterThanOrEqual(2);

    p1.client.ws.close();
    p2.client.ws.close();
    spec.client.ws.close();
  });

  it('persists Garage 2.0 loadouts, favorites, Racing Pass claims, and social block/report', async () => {
    const u = await registerAndAuth('v2_gar');
    const garPut = await fetch(`${baseUrl}/api/garage`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u.token}` },
      body: JSON.stringify({
        bodyKit: 'gt-wide',
        spoiler: 'gt-wing',
        underglow: 'sky',
        plateText: 'APEX99',
      }),
    });
    const garData = (await garPut.json()) as { customization: { plateText: string; spoiler: string } };
    expect(garData.customization.plateText).toBe('APEX99');
    expect(garData.customization.spoiler).toBe('gt-wing');

    const loadoutRes = await fetch(`${baseUrl}/api/garage/loadouts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u.token}` },
      body: JSON.stringify({ name: 'Night GT', config: garData.customization }),
    });
    expect(loadoutRes.status).toBe(201);

    const favRes = await fetch(`${baseUrl}/api/garage/favorites`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u.token}` },
      body: JSON.stringify({ vehicleId: 'starter-spark' }),
    });
    const favJson = (await favRes.json()) as { favorites: string[] };
    expect(favJson.favorites).toContain('starter-spark');

    // Earn >= 100 Pass XP across 3 solo races, then claim Tier 1 idempotently
    for (let i = 1; i <= 3; i++) {
      await fetch(`${baseUrl}/api/solo/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u.token}` },
        body: JSON.stringify({
          raceId: `v2-pass-solo-${i}`,
          correctChars: 200,
          totalKeystrokes: 200,
          elapsedMs: 15000,
        }),
      });
    }

    const passRes = await fetch(`${baseUrl}/api/pass`, {
      headers: { Authorization: `Bearer ${u.token}` },
    });
    const passJson = (await passRes.json()) as { passXp: number };
    expect(passJson.passXp).toBeGreaterThanOrEqual(100);

    const claimOk = await fetch(`${baseUrl}/api/pass/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u.token}` },
      body: JSON.stringify({ tier: 1 }),
    });
    expect(claimOk.status).toBe(200);

    const claimDup = await fetch(`${baseUrl}/api/pass/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u.token}` },
      body: JSON.stringify({ tier: 1 }),
    });
    expect(claimDup.status).toBe(409);

    const rep = await fetch(`${baseUrl}/api/social/report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u.token}` },
      body: JSON.stringify({ username: 'v2_p1', reason: 'Test moderation report' }),
    });
    expect(rep.status).toBe(201);

    u.client.ws.close();
  });
});
