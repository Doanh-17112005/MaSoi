import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { AppDatabase } from '../src/db.js';
import { hashPassword } from '../src/auth.js';
import { WerewolfMatch, type EngineParticipantInput } from '../src/game/werewolfEngine.js';
import { createSettingsForMode } from '../../shared/werewolfRules.js';

const TEST_DB_PATH = path.resolve(process.cwd(), 'audit-db-recovery.db');

function removeDbFiles() {
  for (const suffix of ['', '-shm', '-wal']) {
    const p = `${TEST_DB_PATH}${suffix}`;
    if (fs.existsSync(p)) {
      fs.unlinkSync(p);
    }
  }
}

describe('Phase 5 — SQLite WAL, Idempotency, Orphaned Match & Server Restart Recovery', () => {
  const openDbs: AppDatabase[] = [];

  afterEach(() => {
    while (openDbs.length > 0) {
      try {
        openDbs.pop()!.close();
      } catch {
        // Ignore already closed
      }
    }
    removeDbFiles();
  });

  it('persists full match, prevents duplicate rewards, enforces WAL + integrity, and recovers orphaned IN_PROGRESS games on restart', () => {
    removeDbFiles();
    const db1 = new AppDatabase(TEST_DB_PATH);
    openDbs.push(db1);

    // 1. WAL mode check
    const journal = db1.db.prepare('PRAGMA journal_mode').get() as { journal_mode: string };
    expect(journal.journal_mode.toLowerCase()).toBe('wal');

    // 2. Create 4 accounts & run full deterministic match
    const users = ['rec_a', 'rec_b', 'rec_c', 'rec_d'].map((name) =>
      db1.createUser(name, hashPassword('password123'), 'vi')
    );

    const participants: EngineParticipantInput[] = users.map((u, idx) => ({
      id: u.id,
      username: u.username,
      displayName: u.display_name,
      avatarId: u.avatar_id,
      seatNumber: idx + 1,
      isHost: idx === 0,
      isModerator: false,
      isReady: true,
      connected: true,
    }));

    const settings = createSettingsForMode('classic', { minPlayers: 4, maxPlayers: 4 });
    const match = new WerewolfMatch({
      roomCode: 'REC001',
      settings,
      participants,
      fixedRoles: {
        [users[0].id]: 'werewolf',
        [users[1].id]: 'seer',
        [users[2].id]: 'villager',
        [users[3].id]: 'villager',
      },
    });

    db1.upsertRoomRecord({
      code: 'REC001',
      name: 'Recovery Room',
      hostId: users[0].id,
      isPublic: true,
      settings,
      status: 'IN_PROGRESS',
    });

    db1.createGameSession({
      gameId: match.gameId,
      roomCode: 'REC001',
      settings,
      startedAt: match.startedAt,
      players: users.map((u, idx) => ({
        userId: u.id,
        username: u.username,
        displayName: u.display_name,
        seatNumber: idx + 1,
        isModerator: false,
        roleId: match.players.get(u.id)!.role,
        teamId: match.players.get(u.id)!.team,
      })),
    });

    // Public game details forbidden while IN_PROGRESS!
    expect(db1.getCompletedGameDetails(match.gameId).status).toBe('IN_PROGRESS');

    match.startFirstNight();
    match.submitNightAction(users[0].id, 'werewolf_kill', users[2].id);
    match.submitNightAction(users[1].id, 'seer_investigate', users[0].id);
    match.resolveNight();
    match.advanceFromDawn();
    match.startVoting();
    match.castVote(users[0].id, users[1].id);
    match.castVote(users[1].id, users[0].id);
    match.castVote(users[3].id, users[0].id);
    match.resolveVoting();

    const summary = match.buildResultSummary()!;
    expect(
      db1.recordGameResultIdempotent(summary, match.rawVotes, match.rawNightActions, match.getLoversMap())
    ).toBe(true);
    // Duplicate submission must return false and NOT double-credit XP/wins!
    expect(
      db1.recordGameResultIdempotent(summary, match.rawVotes, match.rawNightActions, match.getLoversMap())
    ).toBe(false);

    // Create an orphaned IN_PROGRESS session (simulating abrupt crash before finish)
    const orphanMatch = new WerewolfMatch({
      roomCode: 'ORPHAN',
      settings,
      participants,
    });
    db1.createGameSession({
      gameId: orphanMatch.gameId,
      roomCode: 'ORPHAN',
      settings,
      startedAt: orphanMatch.startedAt,
      players: users.map((u, idx) => ({
        userId: u.id,
        username: u.username,
        displayName: u.display_name,
        seatNumber: idx + 1,
        isModerator: false,
        roleId: orphanMatch.players.get(u.id)!.role,
        teamId: orphanMatch.players.get(u.id)!.team,
      })),
    });

    // Simulate server restart: close db1 and reopen db2
    db1.close();
    openDbs.pop();

    const db2 = new AppDatabase(TEST_DB_PATH);
    openDbs.push(db2);

    // 3. Verify orphan session automatically marked ABORTED & room marked CLOSED
    const orphanRow = db2.db
      .prepare(`SELECT status, ended_at FROM game_sessions WHERE id = ?`)
      .get(orphanMatch.gameId) as { status: string; ended_at: number | null };
    expect(orphanRow.status).toBe('ABORTED');
    expect(orphanRow.ended_at).toBeTruthy();

    const roomRow = db2.db
      .prepare(`SELECT status FROM rooms WHERE code = 'REC001'`)
      .get() as { status: string };
    expect(roomRow.status).toBe('CLOSED');

    // 4. Completed match, role assignments, votes, night actions, XP & achievements persisted cleanly
    const finished = db2.getCompletedGameDetails(match.gameId);
    expect(finished.status).toBe('FINISHED');
    expect(finished.summary?.winningTeam).toBe('village');

    const voteCount = (
      db2.db.prepare(`SELECT COUNT(*) as c FROM votes WHERE game_id = ?`).get(match.gameId) as { c: number }
    ).c;
    const actionCount = (
      db2.db.prepare(`SELECT COUNT(*) as c FROM night_actions WHERE game_id = ?`).get(match.gameId) as { c: number }
    ).c;
    expect(voteCount).toBe(3);
    expect(actionCount).toBe(2);

    const seerProf = db2.getPublicProfile(users[1].id)!;
    expect(seerProf.gamesPlayed).toBe(1);
    expect(seerProf.wins).toBe(1);
    expect(seerProf.xp).toBe(130); // 120 + 1*10 (not doubled!)
    expect(seerProf.achievements.some((a) => a.id === 'true_sight')).toBe(true);

    // 5. SQLite integrity & foreign key checks
    const integrity = db2.db.prepare('PRAGMA integrity_check').get() as { integrity_check: string };
    expect(integrity.integrity_check).toBe('ok');
    const fkErrors = db2.db.prepare('PRAGMA foreign_key_check').all();
    expect(fkErrors).toEqual([]);
  });
});
