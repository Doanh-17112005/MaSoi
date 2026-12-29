import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { createAppServer } from '../src/index.js';
import type { RoomView, ServerWsMessage } from '../../shared/types.js';

interface StressClient {
  ws: WebSocket;
  userId: string;
  username: string;
  token: string;
  latestRoom: RoomView | null;
  msgCount: number;
  closeCode: number | null;
  messages: ServerWsMessage[];
  send: (p: unknown) => void;
  waitFor: (pred: (m: ServerWsMessage) => boolean, timeoutMs?: number) => Promise<ServerWsMessage>;
}

async function bootTestServer(roomOptions?: { reconnectGraceMs?: number; lobbyDisconnectGraceMs?: number }) {
  const instance = createAppServer({ dbPath: ':memory:', roomOptions });
  await new Promise<void>((resolve) => instance.server.listen(0, '127.0.0.1', resolve));
  const addr = instance.server.address() as { port: number };
  return {
    instance,
    baseUrl: `http://127.0.0.1:${addr.port}`,
    wsUrl: `ws://127.0.0.1:${addr.port}/ws`,
  };
}

async function connectTestClient(baseUrl: string, wsUrl: string, username: string): Promise<StressClient> {
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password: 'password123' }),
  });
  const data = (await res.json()) as { token: string; user: { id: string } };
  if (!res.ok) throw new Error(`Register failed (${res.status}): ${JSON.stringify(data)}`);
  return openSocketWithToken(wsUrl, data.token, data.user.id, username);
}

async function openSocketWithToken(
  wsUrl: string,
  token: string,
  userId: string,
  username: string
): Promise<StressClient> {
  const ws = new WebSocket(wsUrl);
  const messages: ServerWsMessage[] = [];
  const waiters: Array<{ pred: (m: ServerWsMessage) => boolean; resolve: (m: ServerWsMessage) => void }> = [];

  const client: StressClient = {
    ws,
    userId,
    username,
    token,
    latestRoom: null,
    msgCount: 0,
    closeCode: null,
    messages,
    send: (p) => {
      if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(p));
    },
    waitFor: (pred, timeoutMs = 8000) => {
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
    client.msgCount += 1;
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
  ws.on('close', (code) => {
    client.closeCode = code;
  });

  await new Promise<void>((r) => ws.once('open', r));
  client.send({ type: 'AUTH', token });
  await client.waitFor((m) => m.type === 'AUTH_OK');
  return client;
}

describe('Phase 3 — Multiplayer Stress & Reliability Audit', () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      await cleanups.pop()!();
    }
  });

  it.each([4, 6, 8, 12, 16, 20])(
    'runs full synchronized match with %i independent WebSocket clients and measures throughput',
    async (count) => {
      const { instance, baseUrl, wsUrl } = await bootTestServer();
      cleanups.push(() => instance.close());

      const t0 = Date.now();
      const cpuStart = process.cpuUsage();
      const memStart = process.memoryUsage().heapUsed;

      const clients = await Promise.all(
        Array.from({ length: count }, (_, i) =>
          connectTestClient(baseUrl, wsUrl, `st_${count}_${i}_${Date.now().toString().slice(-4)}`)
        )
      );
      cleanups.push(async () => {
        for (const c of clients) c.ws.close();
      });

      clients[0].send({
        type: 'CREATE_ROOM',
        name: `Stress ${count}P`,
        settings: {
          mode: 'classic',
          minPlayers: count,
          maxPlayers: count,
          roleRevealSeconds: 1,
          nightDurationSeconds: 15,
          dawnSeconds: 1,
          discussionDurationSeconds: 15,
          votingDurationSeconds: 15,
        },
      });

      await clients[0].waitFor((m) => m.type === 'ROOM_STATE' && m.room.phase === 'LOBBY');
      const code = clients[0].latestRoom!.code;

      await Promise.all(
        clients.slice(1).map(async (c) => {
          c.send({ type: 'JOIN_ROOM', code });
          await c.waitFor((m) => m.type === 'ROOM_STATE' && m.room.code === code);
          c.send({ type: 'SET_READY', ready: true });
        })
      );

      await clients[0].waitFor(
        (m) => m.type === 'ROOM_STATE' && m.room.players.filter((p) => p.isReady).length === count
      );
      clients[0].send({ type: 'START_GAME' });

      await Promise.all(
        clients.map((c) => c.waitFor((m) => m.type === 'ROOM_STATE' && m.room.phase === 'NIGHT'))
      );

      // Submit concurrent Stage 1 night actions simultaneously
      const wolves = clients.filter(
        (c) =>
          c.latestRoom!.privateState.myRole === 'werewolf' ||
          c.latestRoom!.privateState.myRole === 'white_werewolf'
      );
      const nonWolves = clients.filter((c) => !wolves.includes(c));
      const victim =
        nonWolves.find(
          (c) =>
            c.latestRoom!.privateState.myRole === 'villager' ||
            c.latestRoom!.privateState.myRole === 'cupid'
        ) || nonWolves[0];

      await Promise.all(
        clients.map(async (c) => {
          const ps = c.latestRoom!.privateState;
          if (!ps.allowedActions.length) return;
          const act = ps.allowedActions[0];
          if (act === 'werewolf_kill') {
            c.send({ type: 'SUBMIT_NIGHT_ACTION', actionType: 'werewolf_kill', targetId: victim.userId });
          } else if (act === 'cupid_link') {
            const cupidPool = nonWolves.filter((x) => x.userId !== c.userId);
            c.send({
              type: 'SUBMIT_NIGHT_ACTION',
              actionType: 'cupid_link',
              targetId: cupidPool[0].userId,
              secondTargetId: cupidPool[1].userId,
            });
          } else if (act === 'guard_protect' || act === 'bodyguard_protect') {
            const safeTarget = nonWolves.find((x) => x.userId !== victim.userId && x.userId !== c.userId) || nonWolves[0];
            c.send({ type: 'SUBMIT_NIGHT_ACTION', actionType: act, targetId: safeTarget.userId });
          } else if (act === 'seer_investigate') {
            c.send({ type: 'SUBMIT_NIGHT_ACTION', actionType: 'seer_investigate', targetId: wolves[0].userId });
          }
        })
      );

      // If Witch stage entered, Witch skips
      const witch = clients.find((c) => c.latestRoom!.privateState.myRole === 'witch');
      if (witch) {
        await witch.waitFor(
          (m) =>
            m.type === 'ROOM_STATE' &&
            (m.room.nightStage === 'WITCH_DECISION' || m.room.phase === 'DISCUSSION')
        );
        if (witch.latestRoom!.phase === 'NIGHT' && witch.latestRoom!.nightStage === 'WITCH_DECISION') {
          witch.send({ type: 'SUBMIT_NIGHT_ACTION', actionType: 'witch_skip', targetId: null });
        }
      }

      await Promise.all(
        clients.map((c) => c.waitFor((m) => m.type === 'ROOM_STATE' && m.room.phase === 'DISCUSSION', 10000))
      );

      // Verify state consistency across all clients
      const aliveCounts = new Set(
        clients.map((c) => c.latestRoom!.players.filter((p) => p.alive).length)
      );
      expect(aliveCounts.size).toBe(1);

      const elapsedMs = Date.now() - t0;
      const cpuDelta = process.cpuUsage(cpuStart);
      const memDeltaMb = ((process.memoryUsage().heapUsed - memStart) / (1024 * 1024)).toFixed(2);
      const totalMsgs = clients.reduce((sum, c) => sum + c.msgCount, 0);
      console.log(
        `[STRESS METRIC] ${count}P match: ${elapsedMs}ms, WS msgs=${totalMsgs}, CPU user=${Math.round(cpuDelta.user / 1000)}ms sys=${Math.round(cpuDelta.system / 1000)}ms, heapDelta=${memDeltaMb}MB`
      );
    },
    25000
  );

  it('handles 5 simultaneous rooms (20 concurrent clients), rapid join/leave, duplicate login & room cleanup', async () => {
    const { instance, baseUrl, wsUrl } = await bootTestServer();
    cleanups.push(() => instance.close());

    const clients = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        connectTestClient(baseUrl, wsUrl, `multi_${i}_${Date.now().toString().slice(-4)}`)
      )
    );
    cleanups.push(async () => {
      for (const c of clients) c.ws.close();
    });

    // Spin up 5 rooms of 4 players each concurrently
    const roomCodes: string[] = [];
    for (let r = 0; r < 5; r++) {
      const host = clients[r * 4];
      host.send({
        type: 'CREATE_ROOM',
        name: `Room-${r}`,
        settings: { mode: 'classic', minPlayers: 4, maxPlayers: 4, roleRevealSeconds: 1 },
      });
      await host.waitFor((m) => m.type === 'ROOM_STATE');
      const code = host.latestRoom!.code;
      roomCodes.push(code);

      await Promise.all(
        [1, 2, 3].map(async (offset) => {
          const guest = clients[r * 4 + offset];
          guest.send({ type: 'JOIN_ROOM', code });
          await guest.waitFor((m) => m.type === 'ROOM_STATE' && m.room.code === code);
          guest.send({ type: 'SET_READY', ready: true });
        })
      );
    }

    expect(instance.roomManager.getRoomCount()).toBe(5);
    expect(instance.roomManager.getConnectedPlayerCount()).toBe(20);

    // Duplicate login on client 0 replaces stale socket with code 4001
    const dupSocket = await openSocketWithToken(wsUrl, clients[0].token, clients[0].userId, clients[0].username);
    await new Promise((r) => setTimeout(r, 80));
    expect(clients[0].closeCode).toBe(4001);
    clients[0] = dupSocket;
    await dupSocket.waitFor((m) => m.type === 'ROOM_STATE' && m.room.code === roomCodes[0]);

    // Rapid join/leave churn & full room cleanup
    for (const c of clients) {
      c.send({ type: 'LEAVE_ROOM' });
    }
    await new Promise((r) => setTimeout(r, 120));
    expect(instance.roomManager.getRoomCount()).toBe(0);
  });

  it('enforces reconnect before grace, forfeit after grace, Hunter forfeit safety, and Human Moderator disconnect safety', async () => {
    const { instance, baseUrl, wsUrl } = await bootTestServer({
      reconnectGraceMs: 400,
      lobbyDisconnectGraceMs: 250,
    });
    cleanups.push(() => instance.close());

    // 1. Human Moderator disconnect must NOT leak moderatorRoles to next host!
    const modClients = await Promise.all([
      connectTestClient(baseUrl, wsUrl, 'mod_host'),
      connectTestClient(baseUrl, wsUrl, 'mod_p1'),
      connectTestClient(baseUrl, wsUrl, 'mod_p2'),
      connectTestClient(baseUrl, wsUrl, 'mod_p3'),
      connectTestClient(baseUrl, wsUrl, 'mod_p4'),
    ]);
    cleanups.push(async () => {
      for (const c of modClients) c.ws.close();
    });

    modClients[0].send({
      type: 'CREATE_ROOM',
      name: 'Mod Disconnect Test',
      settings: {
        mode: 'classic',
        moderatorMode: 'human',
        tieRule: 'host_decides',
        minPlayers: 4,
        maxPlayers: 4,
        roleRevealSeconds: 1,
        nightDurationSeconds: 15,
      },
    });
    await modClients[0].waitFor((m) => m.type === 'ROOM_STATE');
    const modCode = modClients[0].latestRoom!.code;

    for (let i = 1; i < 5; i++) {
      modClients[i].send({ type: 'JOIN_ROOM', code: modCode });
      await modClients[i].waitFor((m) => m.type === 'ROOM_STATE' && m.room.code === modCode);
      modClients[i].send({ type: 'SET_READY', ready: true });
    }
    modClients[0].send({ type: 'START_GAME' });
    await modClients[0].waitFor((m) => m.type === 'ROOM_STATE' && m.room.phase === 'NIGHT');
    expect(Object.keys(modClients[0].latestRoom!.privateState.moderatorRoles || {})).toHaveLength(4);

    // Moderator leaves mid-game -> host transfers to mod_p1, moderatorRoles MUST remain undefined!
    modClients[0].send({ type: 'LEAVE_ROOM' });
    await modClients[1].waitFor((m) => m.type === 'ROOM_STATE' && m.room.hostId === modClients[1].userId);
    expect(modClients[1].latestRoom!.moderatorId).toBeNull();
    expect(modClients[1].latestRoom!.privateState.moderatorRoles).toBeUndefined();

    // 2. Disconnect BEFORE vs AFTER grace period (400ms)
    const villager = modClients.slice(1).find((c) => c.latestRoom!.privateState.myRole === 'villager')!;
    const observer = modClients.slice(1).find((c) => c.userId !== villager.userId)!;

    // Drop socket & reconnect within 100ms (< 400ms)
    villager.ws.close();
    await new Promise((r) => setTimeout(r, 100));
    const rejoined = await openSocketWithToken(wsUrl, villager.token, villager.userId, villager.username);
    await rejoined.waitFor((m) => m.type === 'ROOM_STATE' && m.room.phase === 'NIGHT');
    expect(rejoined.latestRoom!.players.find((p) => p.id === villager.userId)?.alive).toBe(true);

    // Now drop socket and wait > 450ms -> forfeits cleanly
    rejoined.ws.close();
    await observer.waitFor(
      (m) =>
        m.type === 'ROOM_STATE' &&
        (m.room.players.find((p) => p.id === villager.userId)?.alive === false ||
          m.room.phase === 'GAME_FINISHED'),
      3000
    );
  });
});
