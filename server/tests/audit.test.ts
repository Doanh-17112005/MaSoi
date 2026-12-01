import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WebSocket } from 'ws';
import { createAppServer } from '../src/index.js';
import type { ServerWsMessage } from '../../shared/types.js';

function connectClient(port: number): Promise<{
  ws: WebSocket;
  msgCount: () => number;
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
    let count = 0;

    ws.on('message', (raw) => {
      count += 1;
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
        msgCount: () => count,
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

describe('P0/P1 Quality Audit: Concurrency, Out-of-Order, Host Transfer, Reconnect, 5-Player Load', () => {
  let dbPath: string;
  let instance: ReturnType<typeof createAppServer>;
  let port: number;
  let baseUrl: string;

  beforeAll(async () => {
    dbPath = path.join(os.tmpdir(), `typerush-audit-${Date.now()}.db`);
    instance = createAppServer({ dbPath });
    await new Promise<void>((resolve) => {
      instance.server.listen(0, '127.0.0.1', () => {
        const addr = instance.server.address();
        port = typeof addr === 'object' && addr ? addr.port : 3097;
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
    const client = await connectClient(port);
    client.ws.send(JSON.stringify({ type: 'AUTH', token }));
    await client.nextMsg((m) => m.type === 'AUTH_OK');
    return { token, client };
  }

  it('prevents out-of-order TYPE_UPDATE regression, rejects paste bursts, and transfers host on leave', async () => {
    const u1 = await registerAndAuth('audit_host');
    const u2 = await registerAndAuth('audit_guest');

    u1.client.ws.send(JSON.stringify({ type: 'CREATE_ROOM', name: 'Audit Room' }));
    const created = (await u1.client.nextMsg((m) => m.type === 'ROOM_STATE')) as Extract<
      ServerWsMessage,
      { type: 'ROOM_STATE' }
    >;
    const code = created.room.code;

    u2.client.ws.send(JSON.stringify({ type: 'JOIN_ROOM', code }));
    await u2.client.nextMsg((m) => m.type === 'ROOM_STATE' && m.room.players.length === 2);

    // Host leaves -> u2 becomes host
    u1.client.ws.send(JSON.stringify({ type: 'LEAVE_ROOM' }));
    const transferred = (await u2.client.nextMsg(
      (m) => m.type === 'ROOM_STATE' && m.room.players.length === 1 && m.room.players[0].isHost
    )) as Extract<ServerWsMessage, { type: 'ROOM_STATE' }>;
    expect(transferred.room.hostId).toBe(transferred.room.players[0].id);

    // u1 rejoins as guest, readies up, u2 starts
    u1.client.ws.send(JSON.stringify({ type: 'JOIN_ROOM', code }));
    await u1.client.nextMsg((m) => m.type === 'ROOM_STATE' && m.room.players.length === 2);
    u1.client.ws.send(JSON.stringify({ type: 'SET_READY', ready: true }));
    await u2.client.nextMsg((m) => m.type === 'ROOM_STATE' && m.room.players.every((p) => p.isReady));

    u2.client.ws.send(JSON.stringify({ type: 'START_RACE' }));
    const cd = (await u2.client.nextMsg((m) => m.type === 'RACE_COUNTDOWN')) as Extract<
      ServerWsMessage,
      { type: 'RACE_COUNTDOWN' }
    >;
    await u2.client.nextMsg((m) => m.type === 'RACE_STARTED');

    // Send seq 2 (20 chars) then stale seq 1 (5 chars) -> progress must NOT regress
    u1.client.ws.send(
      JSON.stringify({ type: 'TYPE_UPDATE', raceId: cd.raceId, typedText: cd.paragraph.slice(0, 20), seq: 2 })
    );
    const prog1 = (await u2.client.nextMsg((m) => m.type === 'RACE_PROGRESS')) as Extract<
      ServerWsMessage,
      { type: 'RACE_PROGRESS' }
    >;
    const lenAtSeq2 = prog1.players.find((p) => p.typedLength === 20)?.typedLength;
    expect(lenAtSeq2).toBe(20);

    // Stale seq 1
    u1.client.ws.send(
      JSON.stringify({ type: 'TYPE_UPDATE', raceId: cd.raceId, typedText: cd.paragraph.slice(0, 5), seq: 1 })
    );

    // Paste burst > 25 chars rejected
    u1.client.ws.send(
      JSON.stringify({ type: 'TYPE_UPDATE', raceId: cd.raceId, typedText: cd.paragraph.slice(0, 60), seq: 3 })
    );
    const pasteErr = await u1.client.nextMsg((m) => m.type === 'ERROR');
    expect(pasteErr.code).toBe('TYPE_REJECTED');

    // Mid-race disconnect & reconnect preserves typedLength = 20
    u1.client.ws.close();
    await u2.client.nextMsg((m) => m.type === 'ROOM_STATE' && m.room.players.some((p) => !p.connected));

    const tStart = Date.now();
    const u1Re = await connectClient(port);
    u1Re.ws.send(JSON.stringify({ type: 'AUTH', token: u1.token }));
    const restored = (await u1Re.nextMsg((m) => m.type === 'ROOM_STATE')) as Extract<
      ServerWsMessage,
      { type: 'ROOM_STATE' }
    >;
    const reconnectMs = Date.now() - tStart;
    expect(restored.room.code).toBe(code);
    expect(restored.room.players.find((p) => p.typedLength === 20)?.connected).toBe(true);
    console.log(`[AUDIT METRIC] Mid-race reconnect recovery: ${reconnectMs}ms`);

    // Leave cleanly to verify room cleanup
    u1Re.ws.send(JSON.stringify({ type: 'LEAVE_ROOM' }));
    u2.client.ws.send(JSON.stringify({ type: 'LEAVE_ROOM' }));
    await u1Re.nextMsg((m) => m.type === 'LEFT_ROOM');
    await u2.client.nextMsg((m) => m.type === 'LEFT_ROOM');
    expect(instance.roomManager.getRoomCount()).toBe(0);

    u1Re.ws.close();
    u2.client.ws.close();
  });

  it('isolates 3 concurrent rooms and measures 5-player race WS throughput', async () => {
    const startMem = process.memoryUsage().heapUsed;
    const racers = await Promise.all(
      Array.from({ length: 5 }, (_, i) => registerAndAuth(`perf_racer_${i}`))
    );

    // Create 2 extra concurrent rooms to verify isolation
    const isoA = await registerAndAuth('iso_a');
    const isoB = await registerAndAuth('iso_b');
    isoA.client.ws.send(JSON.stringify({ type: 'CREATE_ROOM', name: 'Iso A' }));
    isoB.client.ws.send(JSON.stringify({ type: 'CREATE_ROOM', name: 'Iso B' }));
    await isoA.client.nextMsg((m) => m.type === 'ROOM_STATE');
    await isoB.client.nextMsg((m) => m.type === 'ROOM_STATE');

    // Main 5-player race
    racers[0].client.ws.send(JSON.stringify({ type: 'CREATE_ROOM', name: '5P Perf' }));
    const rState = (await racers[0].client.nextMsg((m) => m.type === 'ROOM_STATE')) as Extract<
      ServerWsMessage,
      { type: 'ROOM_STATE' }
    >;
    const code = rState.room.code;

    for (let i = 1; i < 5; i++) {
      racers[i].client.ws.send(JSON.stringify({ type: 'JOIN_ROOM', code }));
      await racers[i].client.nextMsg((m) => m.type === 'ROOM_STATE' && m.room.players.length === i + 1);
      racers[i].client.ws.send(JSON.stringify({ type: 'SET_READY', ready: true }));
    }
    await racers[0].client.nextMsg(
      (m) => m.type === 'ROOM_STATE' && m.room.players.length === 5 && m.room.players.every((p) => p.isReady)
    );

    racers[0].client.ws.send(JSON.stringify({ type: 'START_RACE' }));
    const cd = (await racers[0].client.nextMsg((m) => m.type === 'RACE_COUNTDOWN')) as Extract<
      ServerWsMessage,
      { type: 'RACE_COUNTDOWN' }
    >;
    await Promise.all(racers.map((r) => r.client.nextMsg((m) => m.type === 'RACE_STARTED')));

    const raceStart = Date.now();
    const text = cd.paragraph;
    for (let offset = 15; offset <= text.length + 15; offset += 15) {
      const slice = text.slice(0, Math.min(offset, text.length));
      for (const r of racers) {
        r.client.ws.send(JSON.stringify({ type: 'TYPE_UPDATE', raceId: cd.raceId, typedText: slice }));
      }
    }

    const finishes = await Promise.all(
      racers.map((r) =>
        r.client.nextMsg((m) => m.type === 'RACE_FINISHED') as Promise<
          Extract<ServerWsMessage, { type: 'RACE_FINISHED' }>
        >
      )
    );
    const raceMs = Date.now() - raceStart;
    expect(finishes[0].results.length).toBe(5);
    expect(instance.roomManager.getRoomCount()).toBe(3);

    const totalMsgsReceived = racers.reduce((sum, r) => sum + r.client.msgCount(), 0);
    const heapDeltaMb = Math.round(((process.memoryUsage().heapUsed - startMem) / 1024 / 1024) * 100) / 100;
    console.log(
      `[AUDIT METRIC] 5P Race: ${raceMs}ms, total WS msgs across 5 clients: ${totalMsgsReceived}, heap delta: ${heapDeltaMb} MB`
    );

    for (const r of racers) r.client.ws.close();
    isoA.client.ws.close();
    isoB.client.ws.close();
  });
});
