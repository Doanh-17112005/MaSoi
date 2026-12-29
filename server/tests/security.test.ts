import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { createAppServer } from '../src/index.js';
import type { RoomView, ServerWsMessage } from '../../shared/types.js';

interface SecClient {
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

async function createSecClient(baseUrl: string, wsUrl: string, username: string): Promise<SecClient> {
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password: 'password123' }),
  });
  const data = (await res.json()) as { token: string; user: { id: string; username: string } };
  const ws = new WebSocket(wsUrl);
  const rawFrames: string[] = [];
  const messages: ServerWsMessage[] = [];
  const waiters: Array<{ pred: (m: ServerWsMessage) => boolean; resolve: (m: ServerWsMessage) => void }> = [];

  const c: SecClient = {
    ws,
    userId: data.user.id,
    username,
    token: data.token,
    latestRoom: null,
    rawFrames,
    messages,
    send: (p) => ws.send(JSON.stringify(p)),
    waitFor: (pred, timeoutMs = 4000) => {
      const found = messages.find(pred);
      if (found) return Promise.resolve(found);
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('WS timeout')), timeoutMs);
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
    const str = raw.toString();
    rawFrames.push(str);
    const parsed = JSON.parse(str) as ServerWsMessage;
    if (parsed.type === 'ROOM_STATE') c.latestRoom = parsed.room;
    messages.push(parsed);
    for (let i = waiters.length - 1; i >= 0; i--) {
      if (waiters[i].pred(parsed)) {
        const w = waiters.splice(i, 1)[0];
        w.resolve(parsed);
      }
    }
  });

  await new Promise<void>((r) => ws.once('open', r));
  c.send({ type: 'AUTH', token: data.token });
  await c.waitFor((m) => m.type === 'AUTH_OK');
  return c;
}

describe('Security, Role Secrecy, Channel Isolation & Forgery Prevention', () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      await cleanups.pop()!();
    }
  });

  it('prevents hidden-role leakage across players & spectators, isolates werewolf/dead chat, and blocks forged actions', async () => {
    const instance = createAppServer({ dbPath: ':memory:' });
    await new Promise<void>((resolve) => instance.server.listen(0, '127.0.0.1', resolve));
    const addr = instance.server.address() as { port: number };
    const baseUrl = `http://127.0.0.1:${addr.port}`;
    const wsUrl = `ws://127.0.0.1:${addr.port}/ws`;
    cleanups.push(() => instance.close());

    const players = await Promise.all([
      createSecClient(baseUrl, wsUrl, 'sec_p1'),
      createSecClient(baseUrl, wsUrl, 'sec_p2'),
      createSecClient(baseUrl, wsUrl, 'sec_p3'),
      createSecClient(baseUrl, wsUrl, 'sec_p4'),
      createSecClient(baseUrl, wsUrl, 'sec_p5'),
      createSecClient(baseUrl, wsUrl, 'sec_p6'),
    ]);
    const spectator = await createSecClient(baseUrl, wsUrl, 'sec_spec');
    cleanups.push(async () => {
      for (const p of players) p.ws.close();
      spectator.ws.close();
    });

    // p1 creates 6-player room with Seer, Witch, Guard, 2 Werewolves, 1 Villager
    players[0].send({
      type: 'CREATE_ROOM',
      name: 'Security Room',
      settings: {
        mode: 'classic',
        minPlayers: 6,
        maxPlayers: 6,
        roleComposition: { werewolf: 2, seer: 1, witch: 1, guard: 1, villager: 1 },
        roleRevealSeconds: 1,
        nightDurationSeconds: 20,
        dawnSeconds: 1,
        discussionDurationSeconds: 20,
        votingDurationSeconds: 20,
        allowSpectators: true,
        allowDeadChat: true,
      },
    });
    await players[0].waitFor((m) => m.type === 'ROOM_STATE');
    const code = players[0].latestRoom!.code;

    for (let i = 1; i < 6; i++) {
      players[i].send({ type: 'JOIN_ROOM', code });
      await players[i].waitFor((m) => m.type === 'ROOM_STATE' && m.room.code === code);
      players[i].send({ type: 'SET_READY', ready: true });
    }
    spectator.send({ type: 'JOIN_ROOM', code, asSpectator: true });
    await spectator.waitFor((m) => m.type === 'ROOM_STATE' && m.room.isSpectator);

    // Non-host cannot kick or start
    players[1].send({ type: 'START_GAME' });
    await players[1].waitFor((m) => m.type === 'ERROR' && m.code === 'START_FAILED');

    // Start game
    players[0].send({ type: 'START_GAME' });
    await Promise.all([
      ...players.map((p) => p.waitFor((m) => m.type === 'ROOM_STATE' && m.room.phase === 'NIGHT')),
      spectator.waitFor((m) => m.type === 'ROOM_STATE' && m.room.phase === 'NIGHT'),
    ]);

    // 1. Inspect raw WS frames for EVERY player and spectator -> ZERO leaked roles of living players!
    for (const p of players) {
      const r = p.latestRoom!;
      expect(r.privateState.moderatorRoles).toBeUndefined();
      for (const seat of r.players) {
        if (seat.alive) {
          expect(seat.role).toBeNull();
        }
      }
      // Non-werewolves must NOT know teammateIds or wolfVotes
      if (r.privateState.myRole !== 'werewolf' && r.privateState.myRole !== 'white_werewolf') {
        expect(r.privateState.teammateIds).toEqual([]);
        expect(Object.keys(r.privateState.wolfVotes)).toEqual([]);
      }
      // Non-witch must NOT know tonightWolfVictimId
      if (r.privateState.myRole !== 'witch') {
        expect(r.privateState.tonightWolfVictimId).toBeNull();
      }
    }

    // Spectator sees zero private role data
    expect(spectator.latestRoom!.privateState.myRole).toBeNull();
    expect(spectator.latestRoom!.privateState.teammateIds).toEqual([]);
    expect(spectator.latestRoom!.privateState.moderatorRoles).toBeUndefined();
    for (const seat of spectator.latestRoom!.players) {
      expect(seat.role).toBeNull();
    }

    // 2. Werewolf chat isolation: wolf sends secret chat, non-wolves & spectator MUST NOT receive it!
    const wolves = players.filter((p) => p.latestRoom!.privateState.myRole === 'werewolf');
    const villager = players.find((p) => p.latestRoom!.privateState.myRole === 'villager')!;
    const seer = players.find((p) => p.latestRoom!.privateState.myRole === 'seer')!;
    const witch = players.find((p) => p.latestRoom!.privateState.myRole === 'witch')!;
    const guard = players.find((p) => p.latestRoom!.privateState.myRole === 'guard')!;

    wolves[0].send({ type: 'SEND_CHAT', channel: 'werewolf', text: 'PACK_SECRET_TARGET_V' });
    await wolves[1].waitFor(
      (m) => m.type === 'CHAT_MESSAGE' && m.message.text === 'PACK_SECRET_TARGET_V'
    );
    await new Promise((r) => setTimeout(r, 60));

    expect(villager.rawFrames.some((f) => f.includes('PACK_SECRET_TARGET_V'))).toBe(false);
    expect(seer.rawFrames.some((f) => f.includes('PACK_SECRET_TARGET_V'))).toBe(false);
    expect(spectator.rawFrames.some((f) => f.includes('PACK_SECRET_TARGET_V'))).toBe(false);

    // Villager cannot send werewolf chat or public chat at night
    villager.send({ type: 'SEND_CHAT', channel: 'werewolf', text: 'Trying to snoop' });
    await villager.waitFor((m) => m.type === 'ERROR' && m.code === 'CHAT_FAILED');

    villager.send({ type: 'SEND_CHAT', channel: 'public', text: 'Talking in my sleep' });
    await villager.waitFor((m) => m.type === 'ERROR' && m.code === 'CHAT_FAILED');

    // Wrong-role night action rejected
    villager.send({ type: 'SUBMIT_NIGHT_ACTION', actionType: 'seer_investigate', targetId: wolves[0].userId });
    await villager.waitFor((m) => m.type === 'ERROR' && m.code === 'ACTION_FAILED');

    // Complete night 1 killing Villager
    wolves[0].send({ type: 'SUBMIT_NIGHT_ACTION', actionType: 'werewolf_kill', targetId: villager.userId });
    wolves[1].send({ type: 'SUBMIT_NIGHT_ACTION', actionType: 'werewolf_kill', targetId: villager.userId });
    seer.send({ type: 'SUBMIT_NIGHT_ACTION', actionType: 'seer_investigate', targetId: wolves[0].userId });
    guard.send({ type: 'SUBMIT_NIGHT_ACTION', actionType: 'guard_protect', targetId: seer.userId });

    // Wait for WITCH_DECISION stage -> verify ONLY witch knows tonightWolfVictimId
    await witch.waitFor(
      (m) => m.type === 'ROOM_STATE' && m.room.nightStage === 'WITCH_DECISION'
    );
    expect(witch.latestRoom!.privateState.tonightWolfVictimId).toBe(villager.userId);
    expect(seer.latestRoom!.privateState.tonightWolfVictimId).toBeNull();
    expect(spectator.latestRoom!.privateState.tonightWolfVictimId).toBeNull();

    // Witch skips -> Dawn -> Discussion
    witch.send({ type: 'SUBMIT_NIGHT_ACTION', actionType: 'witch_skip', targetId: null });
    await Promise.all(
      players.map((p) => p.waitFor((m) => m.type === 'ROOM_STATE' && m.room.phase === 'DISCUSSION', 5000))
    );

    // Dead villager cannot speak in public chat or vote, MUST use dead chat (and living players don't receive dead chat!)
    villager.send({ type: 'SEND_CHAT', channel: 'public', text: 'Ghost trying public' });
    await villager.waitFor((m) => m.type === 'ERROR' && m.code === 'CHAT_FAILED');

    villager.send({ type: 'SEND_CHAT', channel: 'dead', text: 'GHOST_CHANNEL_ONLY' });
    await villager.waitFor((m) => m.type === 'CHAT_MESSAGE' && m.message.text === 'GHOST_CHANNEL_ONLY');
    await new Promise((r) => setTimeout(r, 60));

    expect(seer.rawFrames.some((f) => f.includes('GHOST_CHANNEL_ONLY'))).toBe(false);
    expect(spectator.rawFrames.some((f) => f.includes('GHOST_CHANNEL_ONLY'))).toBe(false);

    // Dead player cannot vote
    for (const p of players.filter((x) => x.userId !== villager.userId)) {
      p.send({ type: 'SKIP_DISCUSSION' });
    }
    await villager.waitFor((m) => m.type === 'ROOM_STATE' && m.room.phase === 'VOTING');
    villager.send({ type: 'CAST_VOTE', targetId: wolves[0].userId });
    await villager.waitFor((m) => m.type === 'ERROR' && m.code === 'VOTE_FAILED');
  });
});
