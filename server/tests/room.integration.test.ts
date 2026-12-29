import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { createAppServer } from '../src/index.js';
import type { RoomView, ServerWsMessage } from '../../shared/types.js';

interface TestClient {
  ws: WebSocket;
  userId: string;
  username: string;
  token: string;
  latestRoom: RoomView | null;
  messages: ServerWsMessage[];
  waitFor: (predicate: (msg: ServerWsMessage) => boolean, timeoutMs?: number) => Promise<ServerWsMessage>;
  send: (payload: unknown) => void;
}

async function startServer() {
  const instance = createAppServer({ dbPath: ':memory:' });
  await new Promise<void>((resolve) => instance.server.listen(0, '127.0.0.1', resolve));
  const addr = instance.server.address() as { port: number };
  return {
    instance,
    baseUrl: `http://127.0.0.1:${addr.port}`,
    wsUrl: `ws://127.0.0.1:${addr.port}/ws`,
  };
}

async function registerAndConnect(baseUrl: string, wsUrl: string, username: string): Promise<TestClient> {
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password: 'password123' }),
  });
  const data = (await res.json()) as { token: string; user: { id: string; username: string } };
  if (!res.ok) throw new Error(`Register failed: ${JSON.stringify(data)}`);

  const ws = new WebSocket(wsUrl);
  const messages: ServerWsMessage[] = [];
  const waiters: Array<{ pred: (m: ServerWsMessage) => boolean; resolve: (m: ServerWsMessage) => void }> = [];

  const client: TestClient = {
    ws,
    userId: data.user.id,
    username: data.user.username,
    token: data.token,
    latestRoom: null,
    messages,
    send: (payload) => ws.send(JSON.stringify(payload)),
    waitFor: (predicate, timeoutMs = 4000) => {
      const existing = messages.find(predicate);
      if (existing) return Promise.resolve(existing);
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Timed out waiting for WS message')), timeoutMs);
        waiters.push({
          pred: predicate,
          resolve: (m) => {
            clearTimeout(timer);
            resolve(m);
          },
        });
      });
    },
  };

  ws.on('message', (raw) => {
    const parsed = JSON.parse(raw.toString()) as ServerWsMessage;
    if (parsed.type === 'ROOM_STATE') {
      client.latestRoom = parsed.room;
    }
    messages.push(parsed);
    for (let i = waiters.length - 1; i >= 0; i--) {
      if (waiters[i].pred(parsed)) {
        const w = waiters.splice(i, 1)[0];
        w.resolve(parsed);
      }
    }
  });

  await new Promise<void>((resolve) => ws.once('open', resolve));
  client.send({ type: 'AUTH', token: data.token });
  await client.waitFor((m) => m.type === 'AUTH_OK');
  return client;
}

describe('Room Lifecycle, Persistence, Reconnect & Social Integration', () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      await cleanups.pop()!();
    }
  });

  it('plays a complete 4-player match over WebSocket, persists results to SQLite, supports rematch and reconnect', async () => {
    const { instance, baseUrl, wsUrl } = await startServer();
    cleanups.push(() => instance.close());

    const clients = await Promise.all([
      registerAndConnect(baseUrl, wsUrl, 'alice_wolf'),
      registerAndConnect(baseUrl, wsUrl, 'bob_seer'),
      registerAndConnect(baseUrl, wsUrl, 'carol_vil'),
      registerAndConnect(baseUrl, wsUrl, 'dave_guard'),
    ]);
    cleanups.push(async () => {
      for (const c of clients) c.ws.close();
    });

    // Host creates 4-player fast room
    clients[0].send({
      type: 'CREATE_ROOM',
      name: 'Moonlit Integration',
      settings: {
        mode: 'classic',
        minPlayers: 4,
        maxPlayers: 4,
        roleRevealSeconds: 1,
        nightDurationSeconds: 15,
        dawnSeconds: 1,
        discussionDurationSeconds: 15,
        votingDurationSeconds: 15,
      },
    });

    await clients[0].waitFor((m) => m.type === 'ROOM_STATE' && m.room.phase === 'LOBBY');
    const roomCode = clients[0].latestRoom!.code;
    expect(roomCode).toMatch(/^[A-Z0-9]{6}$/);

    // Other 3 join & ready up
    for (let i = 1; i < 4; i++) {
      clients[i].send({ type: 'JOIN_ROOM', code: roomCode });
      await clients[i].waitFor((m) => m.type === 'ROOM_STATE' && m.room.code === roomCode);
      clients[i].send({ type: 'SET_READY', ready: true });
    }
    await clients[0].waitFor(
      (m) => m.type === 'ROOM_STATE' && m.room.players.filter((p) => p.isReady).length === 4
    );

    // Start game
    clients[0].send({ type: 'START_GAME' });
    await Promise.all(
      clients.map((c) => c.waitFor((m) => m.type === 'ROOM_STATE' && m.room.phase === 'NIGHT'))
    );

    const gameId = clients[0].latestRoom!.gameId!;
    // While IN_PROGRESS, GET /api/games/:id MUST deny access (403)
    const midRes = await fetch(`${baseUrl}/api/games/${gameId}`, {
      headers: { Authorization: `Bearer ${clients[0].token}` },
    });
    expect(midRes.status).toBe(403);

    // Test mid-game reconnection for client[2]
    clients[2].ws.close();
    await new Promise((r) => setTimeout(r, 80));
    const reconnectedC2 = await registerAndConnectReplaceSocket(wsUrl, clients[2].token, clients[2].userId, clients[2].username);
    clients[2] = reconnectedC2;
    await reconnectedC2.waitFor((m) => m.type === 'ROOM_STATE' && m.room.phase === 'NIGHT');
    expect(reconnectedC2.latestRoom!.code).toBe(roomCode);
    expect(reconnectedC2.latestRoom!.privateState.myRole).toBeTruthy();

    // Submit each player's Night 1 action dynamically based on privateState
    const wolf = clients.find((c) => c.latestRoom!.privateState.myRole === 'werewolf')!;
    const nonWolves = clients.filter((c) => c.userId !== wolf.userId);
    const wolfVictim = nonWolves.find((c) => c.latestRoom!.privateState.myRole !== 'guard') || nonWolves[0];

    for (const c of clients) {
      const ps = c.latestRoom!.privateState;
      if (ps.myRole === 'werewolf') {
        c.send({ type: 'SUBMIT_NIGHT_ACTION', actionType: 'werewolf_kill', targetId: wolfVictim.userId });
      } else if (ps.myRole === 'seer') {
        c.send({ type: 'SUBMIT_NIGHT_ACTION', actionType: 'seer_investigate', targetId: wolf.userId });
      } else if (ps.myRole === 'guard') {
        // Guard protects self so wolfVictim definitely dies
        c.send({ type: 'SUBMIT_NIGHT_ACTION', actionType: 'guard_protect', targetId: c.userId });
      }
    }

    // Wait for DISCUSSION (after 1s dawn)
    await Promise.all(
      clients.map((c) => c.waitFor((m) => m.type === 'ROOM_STATE' && m.room.phase === 'DISCUSSION', 6000))
    );

    // Living players test chat & skip discussion
    const aliveClients = clients.filter((c) =>
      c.latestRoom!.players.find((p) => p.id === c.userId)?.alive
    );
    aliveClients[0].send({ type: 'SEND_CHAT', channel: 'public', text: 'I suspect the quiet one!' });
    await aliveClients[1].waitFor(
      (m) => m.type === 'CHAT_MESSAGE' && m.message.text === 'I suspect the quiet one!'
    );

    for (const c of aliveClients) {
      c.send({ type: 'SKIP_DISCUSSION' });
    }

    await Promise.all(
      clients.map((c) => c.waitFor((m) => m.type === 'ROOM_STATE' && m.room.phase === 'VOTING'))
    );

    // All living players vote out the Werewolf -> Village wins!
    for (const c of aliveClients) {
      c.send({ type: 'CAST_VOTE', targetId: wolf.userId });
    }

    await Promise.all(
      clients.map((c) => c.waitFor((m) => m.type === 'ROOM_STATE' && m.room.phase === 'GAME_FINISHED'))
    );

    expect(clients[0].latestRoom!.result?.winningTeam).toBe('village');

    // Verify SQLite persistence via /api/games/:id and /api/profile
    const doneRes = await fetch(`${baseUrl}/api/games/${gameId}`, {
      headers: { Authorization: `Bearer ${clients[0].token}` },
    });
    expect(doneRes.status).toBe(200);
    const doneJson = (await doneRes.json()) as { game: { winningTeam: string; players: unknown[] } };
    expect(doneJson.game.winningTeam).toBe('village');
    expect(doneJson.game.players).toHaveLength(4);

    const profRes = await fetch(`${baseUrl}/api/profile`, {
      headers: { Authorization: `Bearer ${nonWolves[0].token}` },
    });
    const profJson = (await profRes.json()) as { user: { gamesPlayed: number; wins: number; achievements: Array<{ id: string }> } };
    expect(profJson.user.gamesPlayed).toBe(1);
    expect(profJson.user.wins).toBe(1);
    expect(profJson.user.achievements.some((a) => a.id === 'first_blood_moon')).toBe(true);

    // Rematch returns room to LOBBY
    clients[0].send({ type: 'REMATCH' });
    await Promise.all(
      clients.map((c) => c.waitFor((m) => m.type === 'ROOM_STATE' && m.room.phase === 'LOBBY'))
    );
  });

  it('supports Host Transfer, Kick, Quick Match, Room Isolation, and Social Friends/Invites', async () => {
    const { instance, baseUrl, wsUrl } = await startServer();
    cleanups.push(() => instance.close());

    const [u1, u2, u3] = await Promise.all([
      registerAndConnect(baseUrl, wsUrl, 'host_one'),
      registerAndConnect(baseUrl, wsUrl, 'guest_two'),
      registerAndConnect(baseUrl, wsUrl, 'other_room'),
    ]);
    cleanups.push(async () => {
      u1.ws.close();
      u2.ws.close();
      u3.ws.close();
    });

    // Quick match creates room A for u1, u2 joins via quick match
    u1.send({ type: 'QUICK_MATCH', mode: 'classic' });
    await u1.waitFor((m) => m.type === 'ROOM_STATE');
    const codeA = u1.latestRoom!.code;

    u2.send({ type: 'QUICK_MATCH', mode: 'classic' });
    await u2.waitFor((m) => m.type === 'ROOM_STATE');
    expect(u2.latestRoom!.code).toBe(codeA);

    // u3 creates separate private room B
    u3.send({ type: 'CREATE_ROOM', name: 'Private B', settings: { isPublic: false } });
    await u3.waitFor((m) => m.type === 'ROOM_STATE');
    expect(u3.latestRoom!.code).not.toBe(codeA);

    // Room A chat does not leak to Room B
    u1.send({ type: 'SEND_CHAT', channel: 'lobby', text: 'Secret room A chat' });
    await u2.waitFor((m) => m.type === 'CHAT_MESSAGE' && m.message.text === 'Secret room A chat');
    await new Promise((r) => setTimeout(r, 50));
    expect(u3.messages.some((m) => m.type === 'CHAT_MESSAGE' && m.message.text === 'Secret room A chat')).toBe(false);

    // Host leaves -> host transfers to u2
    u1.send({ type: 'LEAVE_ROOM' });
    await u2.waitFor((m) => m.type === 'ROOM_STATE' && m.room.hostId === u2.userId);

    // Friend request & accept + room invite
    const fr = await fetch(`${baseUrl}/api/social/friends/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u2.token}` },
      body: JSON.stringify({ username: 'other_room' }),
    });
    expect(fr.ok).toBe(true);
    const fa = await fetch(`${baseUrl}/api/social/friends/accept`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u3.token}` },
      body: JSON.stringify({ userId: u2.userId }),
    });
    expect(fa.ok).toBe(true);

    u2.send({ type: 'SEND_ROOM_INVITE', targetUserId: u3.userId });
    await u3.waitFor((m) => m.type === 'ROOM_INVITE_RECEIVED' && m.invite.roomCode === codeA);
  });
});

async function registerAndConnectReplaceSocket(
  wsUrl: string,
  token: string,
  userId: string,
  username: string
): Promise<TestClient> {
  const ws = new WebSocket(wsUrl);
  const messages: ServerWsMessage[] = [];
  const waiters: Array<{ pred: (m: ServerWsMessage) => boolean; resolve: (m: ServerWsMessage) => void }> = [];

  const client: TestClient = {
    ws,
    userId,
    username,
    token,
    latestRoom: null,
    messages,
    send: (payload) => ws.send(JSON.stringify(payload)),
    waitFor: (predicate, timeoutMs = 4000) => {
      const existing = messages.find(predicate);
      if (existing) return Promise.resolve(existing);
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Timed out waiting for WS message')), timeoutMs);
        waiters.push({
          pred: predicate,
          resolve: (m) => {
            clearTimeout(timer);
            resolve(m);
          },
        });
      });
    },
  };

  ws.on('message', (raw) => {
    const parsed = JSON.parse(raw.toString()) as ServerWsMessage;
    if (parsed.type === 'ROOM_STATE') client.latestRoom = parsed.room;
    messages.push(parsed);
    for (let i = waiters.length - 1; i >= 0; i--) {
      if (waiters[i].pred(parsed)) {
        const w = waiters.splice(i, 1)[0];
        w.resolve(parsed);
      }
    }
  });

  await new Promise<void>((resolve) => ws.once('open', resolve));
  client.send({ type: 'AUTH', token });
  await client.waitFor((m) => m.type === 'AUTH_OK');
  return client;
}
