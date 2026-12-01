import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WebSocket } from 'ws';
import { createAppServer } from '../src/index.js';
import type { ServerWsMessage } from '../../shared/types.js';

function connectWs(port: number): Promise<{
  ws: WebSocket;
  nextMsg: (predicate: (m: ServerWsMessage) => boolean, timeoutMs?: number) => Promise<ServerWsMessage>;
}> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    const queue: ServerWsMessage[] = [];
    const waiters: Array<{
      predicate: (m: ServerWsMessage) => boolean;
      resolve: (m: ServerWsMessage) => void;
      reject: (e: Error) => void;
    }> = [];

    ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString()) as ServerWsMessage;
      const idx = waiters.findIndex((w) => w.predicate(msg));
      if (idx !== -1) {
        const [w] = waiters.splice(idx, 1);
        w.resolve(msg);
      } else {
        queue.push(msg);
      }
    });

    ws.on('open', () => {
      resolve({
        ws,
        nextMsg: (predicate, timeoutMs = 8000) => {
          const existingIdx = queue.findIndex(predicate);
          if (existingIdx !== -1) {
            return Promise.resolve(queue.splice(existingIdx, 1)[0]);
          }
          return new Promise((res, rej) => {
            const timer = setTimeout(() => {
              rej(new Error(`Timed out waiting for WS message`));
            }, timeoutMs);
            waiters.push({
              predicate,
              resolve: (m) => {
                clearTimeout(timer);
                res(m);
              },
              reject: (e) => {
                clearTimeout(timer);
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

describe('Real Multiplayer WebSocket Integration', () => {
  let dbPath: string;
  let instance: ReturnType<typeof createAppServer>;
  let port: number;
  let baseUrl: string;

  beforeAll(async () => {
    dbPath = path.join(os.tmpdir(), `typerush-mp-${Date.now()}.db`);
    instance = createAppServer({ dbPath });
    await new Promise<void>((resolve) => {
      instance.server.listen(0, '127.0.0.1', () => {
        const addr = instance.server.address();
        port = typeof addr === 'object' && addr ? addr.port : 3099;
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await instance.close();
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
  });

  async function registerUser(username: string): Promise<string> {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password: 'password123' }),
    });
    const data = (await res.json()) as { token: string };
    return data.token;
  }

  it('runs a full 2-player race, rejects invalid payloads, supports rematch, and enforces 5-player capacity', async () => {
    const t1 = await registerUser('driver_alpha');
    const t2 = await registerUser('driver_beta');

    const c1 = await connectWs(port);
    const c2 = await connectWs(port);

    c1.ws.send(JSON.stringify({ type: 'AUTH', token: t1 }));
    c2.ws.send(JSON.stringify({ type: 'AUTH', token: t2 }));
    await c1.nextMsg((m) => m.type === 'AUTH_OK');
    await c2.nextMsg((m) => m.type === 'AUTH_OK');

    // Invalid JSON rejected cleanly
    c1.ws.send('{not-valid-json');
    const errMsg = await c1.nextMsg((m) => m.type === 'ERROR');
    expect(errMsg.type).toBe('ERROR');

    // Create room
    c1.ws.send(JSON.stringify({ type: 'CREATE_ROOM', name: 'Test Track', isPublic: true }));
    const created = (await c1.nextMsg((m) => m.type === 'ROOM_STATE')) as Extract<
      ServerWsMessage,
      { type: 'ROOM_STATE' }
    >;
    const code = created.room.code;
    expect(code).toMatch(/^[A-Z0-9]{6}$/);

    // Join room
    c2.ws.send(JSON.stringify({ type: 'JOIN_ROOM', code }));
    await c2.nextMsg((m) => m.type === 'ROOM_STATE' && m.room.players.length === 2);

    // Non-host cannot start
    c2.ws.send(JSON.stringify({ type: 'START_RACE' }));
    const nonHostErr = await c2.nextMsg((m) => m.type === 'ERROR');
    expect(nonHostErr.type).toBe('ERROR');

    // Ready & start
    c2.ws.send(JSON.stringify({ type: 'SET_READY', ready: true }));
    await c1.nextMsg((m) => m.type === 'ROOM_STATE' && m.room.players.every((p) => p.isReady));

    c1.ws.send(JSON.stringify({ type: 'START_RACE' }));
    const countdown1 = (await c1.nextMsg((m) => m.type === 'RACE_COUNTDOWN')) as Extract<
      ServerWsMessage,
      { type: 'RACE_COUNTDOWN' }
    >;
    const countdown2 = (await c2.nextMsg((m) => m.type === 'RACE_COUNTDOWN')) as Extract<
      ServerWsMessage,
      { type: 'RACE_COUNTDOWN' }
    >;
    expect(countdown1.raceId).toBe(countdown2.raceId);
    expect(countdown1.paragraph).toBe(countdown2.paragraph);

    await c1.nextMsg((m) => m.type === 'RACE_STARTED');
    await c2.nextMsg((m) => m.type === 'RACE_STARTED');

    // Simulate typing in chunks <= 25 chars
    const text = countdown1.paragraph;
    for (const c of [c1, c2]) {
      for (let i = 10; i <= text.length; i += 15) {
        c.ws.send(
          JSON.stringify({
            type: 'TYPE_UPDATE',
            raceId: countdown1.raceId,
            typedText: text.slice(0, Math.min(i, text.length)),
          })
        );
      }
      c.ws.send(
        JSON.stringify({
          type: 'TYPE_UPDATE',
          raceId: countdown1.raceId,
          typedText: text,
        })
      );
    }

    const fin1 = (await c1.nextMsg((m) => m.type === 'RACE_FINISHED')) as Extract<
      ServerWsMessage,
      { type: 'RACE_FINISHED' }
    >;
    const fin2 = (await c2.nextMsg((m) => m.type === 'RACE_FINISHED')) as Extract<
      ServerWsMessage,
      { type: 'RACE_FINISHED' }
    >;
    expect(fin1.results.length).toBe(2);
    expect(fin1.results[0].rank).toBe(1);
    expect(fin1.results[1].rank).toBe(2);
    expect(fin1.results[0].playerId).toBe(fin2.results[0].playerId);

    // Rematch
    c1.ws.send(JSON.stringify({ type: 'REMATCH' }));
    const rematchState = (await c1.nextMsg(
      (m) => m.type === 'ROOM_STATE' && m.room.state === 'WAITING'
    )) as Extract<ServerWsMessage, { type: 'ROOM_STATE' }>;
    expect(rematchState.room.state).toBe('WAITING');

    // Test 5-player capacity + 6th player rejection
    const extras: Array<Awaited<ReturnType<typeof connectWs>>> = [];
    for (let i = 3; i <= 6; i++) {
      const tok = await registerUser(`driver_${i}`);
      const client = await connectWs(port);
      client.ws.send(JSON.stringify({ type: 'AUTH', token: tok }));
      await client.nextMsg((m) => m.type === 'AUTH_OK');
      client.ws.send(JSON.stringify({ type: 'JOIN_ROOM', code }));
      if (i <= 5) {
        await client.nextMsg((m) => m.type === 'ROOM_STATE' && m.room.players.length === i);
      } else {
        const fullErr = await client.nextMsg((m) => m.type === 'ERROR');
        expect(fullErr.type).toBe('ERROR');
      }
      extras.push(client);
    }

    c1.ws.close();
    c2.ws.close();
    for (const ex of extras) ex.ws.close();
  });
});
