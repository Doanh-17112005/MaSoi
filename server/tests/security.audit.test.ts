import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { createAppServer } from '../src/index.js';
import type { RoomView, ServerWsMessage } from '../../shared/types.js';

interface SecAuditClient {
  ws: WebSocket;
  userId: string;
  username: string;
  token: string;
  latestRoom: RoomView | null;
  rawFrames: string[];
  messages: ServerWsMessage[];
  send: (p: unknown) => void;
  waitFor: (pred: (m: ServerWsMessage) => boolean, timeoutMs?: number) => Promise<ServerWsMessage>;
}

async function createClient(baseUrl: string, wsUrl: string, username: string): Promise<SecAuditClient> {
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password: 'password123' }),
  });
  const data = (await res.json()) as { token: string; user: { id: string } };
  const ws = new WebSocket(wsUrl);
  const rawFrames: string[] = [];
  const messages: ServerWsMessage[] = [];
  const waiters: Array<{ pred: (m: ServerWsMessage) => boolean; resolve: (m: ServerWsMessage) => void }> = [];

  const c: SecAuditClient = {
    ws,
    userId: data.user.id,
    username,
    token: data.token,
    latestRoom: null,
    rawFrames,
    messages,
    send: (p) => ws.send(typeof p === 'string' ? p : JSON.stringify(p)),
    waitFor: (pred, timeoutMs = 4000) => {
      const found = messages.find(pred);
      if (found) return Promise.resolve(found);
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`WS timeout for ${username}`)), timeoutMs);
        waiters.push({
          pred,
          resolve: (m) => {
            clearTimeout(timer);
            resolve(m);
          },
        });
      });
    },
  };

  ws.on('message', (raw) => {
    const s = raw.toString();
    rawFrames.push(s);
    const parsed = JSON.parse(s) as ServerWsMessage;
    if (parsed.type === 'ROOM_STATE') c.latestRoom = parsed.room;
    messages.push(parsed);
    for (let i = waiters.length - 1; i >= 0; i--) {
      if (waiters[i].pred(parsed)) {
        waiters.splice(i, 1)[0].resolve(parsed);
      }
    }
  });

  await new Promise<void>((r) => ws.once('open', r));
  c.send({ type: 'AUTH', token: data.token });
  await c.waitFor((m) => m.type === 'AUTH_OK');
  return c;
}

describe('Phase 4 — Exhaustive Security, Anti-Cheat, Rate-Limiting & Isolation Audit', () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      await cleanups.pop()!();
    }
  });

  it('blocks unauthorized REST/WS access, malformed/oversized payloads, private room probing, spam, blocks & dead-wolf leaks', async () => {
    const instance = createAppServer({ dbPath: ':memory:' });
    await new Promise<void>((resolve) => instance.server.listen(0, '127.0.0.1', resolve));
    const addr = instance.server.address() as { port: number };
    const baseUrl = `http://127.0.0.1:${addr.port}`;
    const wsUrl = `ws://127.0.0.1:${addr.port}/ws`;
    cleanups.push(() => instance.close());

    // 1. Unauthenticated REST endpoints & tampered tokens return 401
    expect((await fetch(`${baseUrl}/api/auth/me`)).status).toBe(401);
    expect((await fetch(`${baseUrl}/api/profile`)).status).toBe(401);
    expect(
      (
        await fetch(`${baseUrl}/api/profile`, {
          headers: { Authorization: 'Bearer forged.invalid.signature' },
        })
      ).status
    ).toBe(401);

    // 2. Unauthenticated WS command rejected, invalid JSON & >16KB frame rejected
    const rawWs = new WebSocket(wsUrl);
    const rawErrors: ServerWsMessage[] = [];
    rawWs.on('message', (d) => rawErrors.push(JSON.parse(d.toString())));
    await new Promise<void>((r) => rawWs.once('open', r));

    rawWs.send(JSON.stringify({ type: 'LIST_ROOMS' }));
    rawWs.send('{not-json');
    rawWs.send(JSON.stringify({ type: 'PING', pad: 'A'.repeat(17000) }));
    await new Promise((r) => setTimeout(r, 120));
    expect(rawErrors.some((e) => e.type === 'ERROR' && e.code === 'UNAUTHORIZED')).toBe(true);
    expect(rawErrors.some((e) => e.type === 'ERROR' && e.code === 'INVALID_JSON')).toBe(true);
    expect(rawErrors.some((e) => e.type === 'ERROR' && e.code === 'PAYLOAD_TOO_LARGE')).toBe(true);
    rawWs.close();

    // 3. Setup 6 real players + 1 spectator in a Private room
    const players = await Promise.all([
      createClient(baseUrl, wsUrl, 'sa_p1'),
      createClient(baseUrl, wsUrl, 'sa_p2'),
      createClient(baseUrl, wsUrl, 'sa_p3'),
      createClient(baseUrl, wsUrl, 'sa_p4'),
      createClient(baseUrl, wsUrl, 'sa_p5'),
      createClient(baseUrl, wsUrl, 'sa_p6'),
    ]);
    const spec = await createClient(baseUrl, wsUrl, 'sa_spec');
    cleanups.push(async () => {
      for (const p of players) p.ws.close();
      spec.ws.close();
    });

    players[0].send({
      type: 'CREATE_ROOM',
      name: 'Secret Room',
      settings: {
        isPublic: false,
        mode: 'custom',
        minPlayers: 6,
        maxPlayers: 6,
        roleComposition: { werewolf: 2, seer: 1, witch: 1, guard: 1, villager: 1 },
        roleRevealSeconds: 1,
        nightDurationSeconds: 20,
        dawnSeconds: 1,
        discussionDurationSeconds: 20,
        votingDurationSeconds: 20,
        allowVoteChange: false,
        allowSpectators: true,
        allowDeadChat: true,
      },
    });
    await players[0].waitFor((m) => m.type === 'ROOM_STATE');
    const code = players[0].latestRoom!.code;

    // Private room must NOT appear in GET /api/rooms or GET /api/rooms/:code!
    const pubList = (await (await fetch(`${baseUrl}/api/rooms`)).json()) as { rooms: unknown[] };
    expect(pubList.rooms).toHaveLength(0);
    expect((await fetch(`${baseUrl}/api/rooms/${code}`)).status).toBe(404);

    for (let i = 1; i < 6; i++) {
      players[i].send({ type: 'JOIN_ROOM', code });
      await players[i].waitFor((m) => m.type === 'ROOM_STATE' && m.room.code === code);
      players[i].send({ type: 'SET_READY', ready: true });
    }
    spec.send({ type: 'JOIN_ROOM', code, asSpectator: true });
    await spec.waitFor((m) => m.type === 'ROOM_STATE' && m.room.isSpectator);

    // Spectator cannot ready up or chat
    spec.send({ type: 'SEND_CHAT', channel: 'lobby', text: 'Spectator leak' });
    await spec.waitFor((m) => m.type === 'ERROR' && m.code === 'CHAT_FAILED');

    // Start game
    players[0].send({ type: 'START_GAME' });
    await Promise.all([
      ...players.map((p) => p.waitFor((m) => m.type === 'ROOM_STATE' && m.room.phase === 'NIGHT')),
      spec.waitFor((m) => m.type === 'ROOM_STATE' && m.room.phase === 'NIGHT'),
    ]);

    const wolves = players.filter((p) => p.latestRoom!.privateState.myRole === 'werewolf');
    const villager = players.find((p) => p.latestRoom!.privateState.myRole === 'villager')!;
    const seer = players.find((p) => p.latestRoom!.privateState.myRole === 'seer')!;
    const guard = players.find((p) => p.latestRoom!.privateState.myRole === 'guard')!;
    const witch = players.find((p) => p.latestRoom!.privateState.myRole === 'witch')!;

    // Block test: villager blocks seer; seer's public chat & reaction must NOT reach villager!
    await fetch(`${baseUrl}/api/social/block`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${villager.token}` },
      body: JSON.stringify({ username: seer.username }),
    });

    // Dead reactions/night reactions rejected
    villager.send({ type: 'SEND_REACTION', emoji: '🐺' });
    await villager.waitFor((m) => m.type === 'ERROR' && m.code === 'REACTION_FAILED');

    // Night 1 kills Villager -> Day 1
    wolves[0].send({ type: 'SUBMIT_NIGHT_ACTION', actionType: 'werewolf_kill', targetId: villager.userId });
    wolves[1].send({ type: 'SUBMIT_NIGHT_ACTION', actionType: 'werewolf_kill', targetId: villager.userId });
    seer.send({ type: 'SUBMIT_NIGHT_ACTION', actionType: 'seer_investigate', targetId: wolves[0].userId });
    guard.send({ type: 'SUBMIT_NIGHT_ACTION', actionType: 'guard_protect', targetId: seer.userId });
    await witch.waitFor((m) => m.type === 'ROOM_STATE' && m.room.nightStage === 'WITCH_DECISION');
    witch.send({ type: 'SUBMIT_NIGHT_ACTION', actionType: 'witch_skip', targetId: null });

    await Promise.all(
      players.map((p) => p.waitFor((m) => m.type === 'ROOM_STATE' && m.room.phase === 'DISCUSSION', 6000))
    );

    // Dead villager cannot send reactions
    villager.send({ type: 'SEND_REACTION', emoji: '💀' });
    await villager.waitFor((m) => m.type === 'ERROR' && m.code === 'REACTION_FAILED');

    // Seer sends public chat -> villager blocked seer so villager must NOT receive it
    seer.send({ type: 'SEND_CHAT', channel: 'public', text: 'BLOCKED_USER_MSG_CHECK' });
    await guard.waitFor(
      (m) => m.type === 'CHAT_MESSAGE' && m.message.text === 'BLOCKED_USER_MSG_CHECK'
    );
    await new Promise((r) => setTimeout(r, 60));
    expect(villager.rawFrames.some((f) => f.includes('BLOCKED_USER_MSG_CHECK'))).toBe(false);

    // Voting phase: allowVoteChange=false blocks vote change; vote out wolves[0]!
    for (const p of [wolves[0], wolves[1], seer, guard, witch]) {
      p.send({ type: 'SKIP_DISCUSSION' });
    }
    await seer.waitFor((m) => m.type === 'ROOM_STATE' && m.room.phase === 'VOTING');
    seer.send({ type: 'CAST_VOTE', targetId: wolves[0].userId });
    await seer.waitFor((m) => m.type === 'ROOM_STATE' && m.room.privateState.myVote === wolves[0].userId);
    seer.send({ type: 'CAST_VOTE', targetId: guard.userId });
    await seer.waitFor((m) => m.type === 'ERROR' && m.code === 'VOTE_FAILED');

    wolves[0].send({ type: 'CAST_VOTE', targetId: seer.userId });
    wolves[1].send({ type: 'CAST_VOTE', targetId: wolves[0].userId });
    guard.send({ type: 'CAST_VOTE', targetId: wolves[0].userId });
    witch.send({ type: 'CAST_VOTE', targetId: wolves[0].userId });

    // Night 2 begins: Dead wolf wolves[0] MUST NOT send OR receive Night 2 werewolf pack chat!
    await wolves[1].waitFor((m) => m.type === 'ROOM_STATE' && m.room.phase === 'NIGHT' && m.room.round === 2);

    wolves[0].send({ type: 'SEND_CHAT', channel: 'werewolf', text: 'DEAD_WOLF_ATTEMPT' });
    await wolves[0].waitFor((m) => m.type === 'ERROR' && m.code === 'CHAT_FAILED');

    wolves[1].send({ type: 'SEND_CHAT', channel: 'werewolf', text: 'ALIVE_WOLF_NIGHT2_SECRET' });
    await new Promise((r) => setTimeout(r, 60));
    expect(wolves[0].rawFrames.some((f) => f.includes('ALIVE_WOLF_NIGHT2_SECRET'))).toBe(false);
    expect(spec.rawFrames.some((f) => f.includes('ALIVE_WOLF_NIGHT2_SECRET'))).toBe(false);

    // Chat spam rate limiting (>5 msgs / 5s)
    for (let i = 0; i < 6; i++) {
      villager.send({ type: 'SEND_CHAT', channel: 'dead', text: `Spam #${i}` });
    }
    await villager.waitFor((m) => m.type === 'ERROR' && m.code === 'CHAT_FAILED');
  });

  it('enforces HTTP auth rate limiting (429) on brute-force login bursts', async () => {
    const instance = createAppServer({ dbPath: ':memory:' });
    await new Promise<void>((resolve) => instance.server.listen(0, '127.0.0.1', resolve));
    const addr = instance.server.address() as { port: number };
    const baseUrl = `http://127.0.0.1:${addr.port}`;
    cleanups.push(() => instance.close());

    let got429 = false;
    for (let i = 0; i < 35; i++) {
      const res = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'nobody', password: 'wrongpassword' }),
      });
      if (res.status === 429) {
        got429 = true;
        break;
      }
    }
    expect(got429).toBe(true);
  });
});
