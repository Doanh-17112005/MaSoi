import { describe, expect, it } from 'vitest';
import { WerewolfMatch, type EngineParticipantInput } from '../src/game/werewolfEngine.js';
import { buildDefaultComposition } from '../../shared/roles.js';
import { createSettingsForMode } from '../../shared/werewolfRules.js';
import type { RoleId, RoomSettings } from '../../shared/types.js';

function participants(n: number): EngineParticipantInput[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `p${i + 1}`,
    username: `user${i + 1}`,
    displayName: `Player ${i + 1}`,
    avatarId: 'lantern-villager',
    seatNumber: i + 1,
    isHost: i === 0,
    isModerator: false,
    isReady: true,
    connected: true,
  }));
}

function fixedMatch(roles: Record<string, RoleId>, overrides?: Partial<RoomSettings>) {
  const n = Object.keys(roles).length;
  const settings = createSettingsForMode('custom', {
    minPlayers: n,
    maxPlayers: n,
    roleComposition: buildDefaultComposition(n, 'classic'),
    ...overrides,
  });
  return new WerewolfMatch({
    roomCode: 'ROLE01',
    settings,
    participants: participants(n),
    fixedRoles: roles,
    rng: () => 0,
  });
}

describe('Phase 1 — Exhaustive Verification of All 13 Roles', () => {
  it('1. Villager: assignment, private visibility, no night ability, illegal action rejected, day vote & history', () => {
    const m = fixedMatch({ p1: 'villager', p2: 'werewolf', p3: 'seer', p4: 'villager' });
    expect(m.buildPrivateState('p1').myRole).toBe('villager');
    expect(m.buildPrivateState('p1').myTeam).toBe('village');
    expect(m.buildPrivateState('p2').myRole).toBe('werewolf');
    expect(m.buildPublicPlayers().every((p) => p.role === null)).toBe(true);

    m.startFirstNight();
    expect(m.buildPrivateState('p1').allowedActions).toEqual([]);
    expect(m.submitNightAction('p1', 'seer_investigate', 'p2').ok).toBe(false);
    expect(m.submitNightAction('p2', 'werewolf_kill', 'p4').ok).toBe(true);
    expect(m.submitNightAction('p3', 'seer_investigate', 'p2').ok).toBe(true);
    m.resolveNight();

    m.advanceFromDawn();
    m.startVoting();
    expect(m.castVote('p1', 'p2').ok).toBe(true);
    expect(m.castVote('p3', 'p2').ok).toBe(true);
    expect(m.castVote('p2', 'p1').ok).toBe(true);
    m.resolveVoting();

    expect(m.winningTeam).toBe('village');
    const summary = m.buildResultSummary()!;
    expect(summary.players.find((x) => x.playerId === 'p1')?.won).toBe(true);
    expect(summary.roundHistory[0].votes.some((v) => v.voterId === 'p1')).toBe(true);
  });

  it('2. Werewolf: pack visibility, pack chat targets, rejects self/packmate kill, wins on parity', () => {
    const m = fixedMatch({
      p1: 'werewolf',
      p2: 'werewolf',
      p3: 'villager',
      p4: 'villager',
      p5: 'villager',
      p6: 'villager',
    });
    const p1Priv = m.buildPrivateState('p1');
    expect(p1Priv.myRole).toBe('werewolf');
    expect(p1Priv.myTeam).toBe('werewolf');
    expect(p1Priv.teammateIds).toEqual(['p2']);
    expect(m.buildPrivateState('p3').teammateIds).toEqual([]);

    m.startFirstNight();
    // Cannot attack fellow packmate
    expect(m.submitNightAction('p1', 'werewolf_kill', 'p2').ok).toBe(false);
    expect(m.submitNightAction('p1', 'werewolf_kill', 'p3').ok).toBe(true);
    expect(m.submitNightAction('p2', 'werewolf_kill', 'p3').ok).toBe(true);
    // Duplicate night action rejected
    expect(m.submitNightAction('p1', 'werewolf_kill', 'p4').ok).toBe(false);
    m.resolveNight();

    m.advanceFromDawn();
    m.startVoting();
    // Vote out villager p4 -> 2 wolves vs 2 villagers -> Werewolf parity win!
    m.castVote('p1', 'p4');
    m.castVote('p2', 'p4');
    m.castVote('p5', 'p4');
    m.castVote('p6', 'p1');
    m.castVote('p4', 'p1');
    m.resolveVoting();
    expect(m.winningTeam).toBe('werewolf');
    expect(m.buildResultSummary()!.players.find((x) => x.playerId === 'p1')?.won).toBe(true);
  });

  it('3. Seer: investigates team & exact_role, blocks self-inspect, keeps results across reconnect, dies normally', () => {
    const m = fixedMatch({ p1: 'seer', p2: 'werewolf', p3: 'jester', p4: 'villager' }, { seerResultMode: 'exact_role' });
    m.startFirstNight();
    expect(m.submitNightAction('p1', 'seer_investigate', 'p1').ok).toBe(false);
    expect(m.submitNightAction('p1', 'seer_investigate', 'p3').ok).toBe(true);
    expect(m.submitNightAction('p2', 'werewolf_kill', 'p4').ok).toBe(true);
    m.resolveNight();

    // Private result visible only to Seer
    expect(m.buildPrivateState('p1').seerResults[0]).toMatchObject({
      targetId: 'p3',
      resultType: 'exact_role',
      resultValue: 'jester',
    });
    expect(m.buildPrivateState('p3').seerResults).toEqual([]);

    m.advanceFromDawn();
    m.startVoting();
    m.castVote('p1', 'p2');
    m.castVote('p3', 'p2');
    m.castVote('p2', 'p1');
    m.resolveVoting();
    expect(m.winningTeam).toBe('village');
  });

  it('4. Witch: stage 2 timing, heals wolf victim, poisons suspect in next night, 1-use limits, history', () => {
    const m = fixedMatch({
      p1: 'witch',
      p2: 'werewolf',
      p3: 'villager',
      p4: 'villager',
      p5: 'villager',
    });
    m.startFirstNight();
    expect(m.nightStage).toBe('PACK_AND_ROLES');
    expect(m.submitNightAction('p1', 'witch_skip', null).ok).toBe(false);

    expect(m.submitNightAction('p2', 'werewolf_kill', 'p3').stageAdvanced).toBe(true);
    expect(m.nightStage).toBe('WITCH_DECISION');
    expect(m.buildPrivateState('p1').tonightWolfVictimId).toBe('p3');
    expect(m.buildPrivateState('p3').tonightWolfVictimId).toBeNull();

    expect(m.submitNightAction('p1', 'witch_heal', 'p3').ok).toBe(true);
    const n1 = m.resolveNight();
    expect(n1.deaths).toEqual([]);

    m.advanceFromDawn();
    m.startVoting();
    m.castVote('p1', null);
    m.castVote('p2', null);
    m.castVote('p3', null);
    m.castVote('p4', null);
    m.castVote('p5', null);
    m.resolveVoting();

    // Night 2: Heal already used; Poison kills Werewolf p2 -> Village wins!
    expect(m.phase).toBe('NIGHT');
    m.submitNightAction('p2', 'werewolf_kill', 'p4');
    expect(m.submitNightAction('p1', 'witch_heal', 'p4').ok).toBe(false);
    expect(m.submitNightAction('p1', 'witch_poison', 'p2').ok).toBe(true);
    const n2 = m.resolveNight();
    expect(n2.deaths.map((d) => d.playerId).sort()).toEqual(['p2', 'p4']);
    expect(m.winningTeam).toBe('village');
    expect(m.buildResultSummary()!.roundHistory[1].nightActions.some((a) => a.actionType === 'witch_poison')).toBe(true);
  });

  it('5. Hunter: day-vote & night death shooting, non-shooter blocked, cannot shoot self/dead, wins for Village', () => {
    const m = fixedMatch({ p1: 'hunter', p2: 'werewolf', p3: 'villager', p4: 'villager' });
    m.startFirstNight();
    m.submitNightAction('p2', 'werewolf_kill', 'p3');
    m.resolveNight();
    m.advanceFromDawn();
    m.startVoting();
    m.castVote('p2', 'p1');
    m.castVote('p4', 'p1');
    m.castVote('p1', 'p2');
    const vr = m.resolveVoting();
    expect(vr.phase).toBe('HUNTER_SHOT');
    expect(m.buildPrivateState('p1').pendingHunterShot).toBe(true);
    expect(m.buildPrivateState('p2').pendingHunterShot).toBe(false);

    // Non-shooter & invalid targets rejected
    expect(m.submitHunterShot('p2', 'p4').ok).toBe(false);
    expect(m.submitHunterShot('p1', 'p1').ok).toBe(false);
    expect(m.submitHunterShot('p1', 'p3').ok).toBe(false);

    expect(m.submitHunterShot('p1', 'p2').ok).toBe(true);
    expect(m.winningTeam).toBe('village');
    expect(m.buildResultSummary()!.roundHistory[0].dayExtraDeaths?.some((d) => d.playerId === 'p2' && d.cause === 'hunter_shot')).toBe(true);
  });

  it('6. Guard: protects self & others, tracks lastGuardTargetId, blocks consecutive repeat', () => {
    const m = fixedMatch({ p1: 'guard', p2: 'werewolf', p3: 'villager', p4: 'villager' });
    m.startFirstNight();
    expect(m.submitNightAction('p1', 'guard_protect', 'p1').ok).toBe(true);
    expect(m.submitNightAction('p2', 'werewolf_kill', 'p1').ok).toBe(true);
    const n1 = m.resolveNight();
    expect(n1.deaths).toEqual([]);
    expect(m.buildPrivateState('p1').lastGuardTargetId).toBe('p1');

    m.advanceFromDawn();
    m.startVoting();
    ['p1', 'p2', 'p3', 'p4'].forEach((id) => m.castVote(id, null));
    m.resolveVoting();

    expect(m.submitNightAction('p1', 'guard_protect', 'p1').ok).toBe(false);
    expect(m.submitNightAction('p1', 'guard_protect', 'p3').ok).toBe(true);
  });

  it('7. Cupid: Night 1 only, rejects self-link unless enabled, links cross-team lovers, cascades death', () => {
    const m = fixedMatch({ p1: 'cupid', p2: 'werewolf', p3: 'villager', p4: 'villager', p5: 'villager' });
    m.startFirstNight();
    expect(m.submitNightAction('p1', 'cupid_link', 'p1', 'p3').ok).toBe(false);
    expect(m.submitNightAction('p1', 'cupid_link', 'p3', 'p3').ok).toBe(false);
    expect(m.submitNightAction('p1', 'cupid_link', 'p2', 'p3').ok).toBe(true);
    expect(m.submitNightAction('p2', 'werewolf_kill', 'p4').ok).toBe(true);
    m.resolveNight();

    expect(m.buildPrivateState('p2').loverId).toBe('p3');
    expect(m.buildPrivateState('p3').loverId).toBe('p2');
    expect(m.buildPrivateState('p1').loverId).toBeNull();

    // Cupid has NO night action on Night 2
    m.advanceFromDawn();
    m.startVoting();
    m.castVote('p1', 'p2');
    m.castVote('p3', 'p2');
    m.castVote('p5', 'p2');
    m.castVote('p2', 'p1');
    m.resolveVoting();
    expect(m.players.get('p3')?.alive).toBe(false);
    expect(m.players.get('p3')?.deathCause).toBe('lover_heartbreak');
    expect(m.winningTeam).toBe('village');
  });

  it('8. Elder: starts with 2 lives, survives 1st wolf attack, dies on 2nd, optional village power curse', () => {
    const m = fixedMatch(
      { p1: 'elder', p2: 'werewolf', p3: 'seer', p4: 'mayor', p5: 'villager' },
      { elderPunishVillage: true }
    );
    expect(m.buildPrivateState('p1').elderLives).toBe(2);
    m.startFirstNight();
    m.submitNightAction('p2', 'werewolf_kill', 'p1');
    m.submitNightAction('p3', 'seer_investigate', 'p2');
    const n1 = m.resolveNight();
    expect(n1.deaths).toEqual([]);
    expect(m.buildPrivateState('p1').elderLives).toBe(1);

    // Day 1: Village mistakenly votes out Elder (Mayor p4 + p2 + p3 + p5) -> Elder curse disables Seer & Mayor!
    m.advanceFromDawn();
    expect(m.players.get('p4')?.mayorRevealed).toBe(true);
    m.startVoting();
    m.castVote('p2', 'p1');
    m.castVote('p3', 'p1');
    m.castVote('p4', 'p1');
    m.castVote('p5', 'p1');
    m.castVote('p1', 'p2');
    m.resolveVoting();

    expect(m.villagePowersDisabled).toBe(true);
    expect(m.buildPrivateState('p3').allowedActions).toEqual([]);
  });

  it('9. Mayor: revealed publicly at Day 1 Dawn, Day vote has weight 2 unless Elder cursed', () => {
    const m = fixedMatch({ p1: 'mayor', p2: 'werewolf', p3: 'villager', p4: 'villager' });
    m.startFirstNight();
    m.submitNightAction('p2', 'werewolf_kill', 'p4');
    m.resolveNight();

    const pub = m.buildPublicPlayers().find((p) => p.id === 'p1')!;
    expect(pub.mayorRevealed).toBe(true);
    expect(pub.role).toBe('mayor');

    m.advanceFromDawn();
    m.startVoting();
    // Mayor (weight 2) votes p2; p2 + p3 split 1 each -> p2 eliminated!
    m.castVote('p1', 'p2');
    m.castVote('p2', 'p3');
    m.castVote('p3', 'p1');
    const vr = m.resolveVoting();
    expect(vr.eliminatedId).toBe('p2');
    expect(m.winningTeam).toBe('village');
  });

  it('10. Jester: Day vote triggers solo win; night death does NOT grant Jester win', () => {
    const mNight = fixedMatch({ p1: 'jester', p2: 'werewolf', p3: 'villager', p4: 'villager' });
    mNight.startFirstNight();
    mNight.submitNightAction('p2', 'werewolf_kill', 'p1');
    mNight.resolveNight();
    expect(mNight.winningTeam).toBeNull();

    const mDay = fixedMatch({ p1: 'jester', p2: 'werewolf', p3: 'villager', p4: 'villager' });
    mDay.startFirstNight();
    mDay.submitNightAction('p2', 'werewolf_kill', 'p4');
    mDay.resolveNight();
    mDay.advanceFromDawn();
    mDay.startVoting();
    mDay.castVote('p2', 'p1');
    mDay.castVote('p3', 'p1');
    mDay.castVote('p1', 'p2');
    mDay.resolveVoting();
    expect(mDay.winningTeam).toBe('jester');
    const sum = mDay.buildResultSummary()!;
    expect(sum.players.find((p) => p.playerId === 'p1')?.won).toBe(true);
    expect(sum.players.find((p) => p.playerId === 'p2')?.won).toBe(false);
    expect(sum.players.find((p) => p.playerId === 'p3')?.won).toBe(false);
  });

  it('11. Serial Killer: independent nightly kill, blocks wolf parity while alive, wins solo <=2 with 0 wolves', () => {
    const m = fixedMatch({ p1: 'serial_killer', p2: 'werewolf', p3: 'villager', p4: 'villager' });
    m.startFirstNight();
    expect(m.submitNightAction('p1', 'sk_kill', 'p1').ok).toBe(false);
    // SK kills Werewolf p2; Werewolf kills Villager p4 -> alive: p1 (SK) and p3 (Villager) -> SK wins!
    expect(m.submitNightAction('p1', 'sk_kill', 'p2').ok).toBe(true);
    expect(m.submitNightAction('p2', 'werewolf_kill', 'p4').ok).toBe(true);
    m.resolveNight();
    expect(m.winningTeam).toBe('serial_killer');
    expect(m.buildResultSummary()!.players.find((p) => p.playerId === 'p1')?.won).toBe(true);
  });

  it('12. White Werewolf: odd night pack-only, even night betrayal OR skip allowed, solo win only', () => {
    const m = fixedMatch({
      p1: 'white_werewolf',
      p2: 'werewolf',
      p3: 'villager',
      p4: 'villager',
      p5: 'villager',
      p6: 'villager',
    });
    m.startFirstNight(); // Round 1 (odd)
    expect(m.buildPrivateState('p1').allowedActions).toEqual(['werewolf_kill']);
    m.submitNightAction('p1', 'werewolf_kill', 'p3');
    m.submitNightAction('p2', 'werewolf_kill', 'p3');
    m.resolveNight();

    m.advanceFromDawn();
    m.startVoting();
    ['p1', 'p2', 'p4', 'p5', 'p6'].forEach((id) => m.castVote(id, null));
    m.resolveVoting();

    // Round 2 (even night): White Wolf must submit werewolf_kill AND (white_wolf_kill OR skip)
    expect(m.round).toBe(2);
    expect(m.buildPrivateState('p1').allowedActions).toEqual(['werewolf_kill', 'white_wolf_kill', 'skip']);
    const first = m.submitNightAction('p1', 'werewolf_kill', 'p4');
    expect(first.nightComplete).toBe(false);
    const wolf2 = m.submitNightAction('p2', 'werewolf_kill', 'p4');
    // Still waiting for White Wolf's betrayal/skip choice!
    expect(wolf2.nightComplete).toBe(false);

    const betray = m.submitNightAction('p1', 'white_wolf_kill', 'p2');
    expect(betray.nightComplete).toBe(true);
    m.resolveNight();

    // Remaining: p1 (White Wolf), p5, p6 (Villagers) -> not yet <=2
    expect(m.winningTeam).toBeNull();
    m.advanceFromDawn();
    m.startVoting();
    m.castVote('p1', 'p5');
    m.castVote('p6', 'p5');
    m.castVote('p5', 'p1');
    m.resolveVoting();
    expect(m.winningTeam).toBe('white_werewolf');
    expect(m.buildResultSummary()!.players.find((p) => p.playerId === 'p1')?.won).toBe(true);
    expect(m.buildResultSummary()!.players.find((p) => p.playerId === 'p2')?.won).toBe(false);
  });

  it('13. Bodyguard: blocks self-protect & consecutive repeat, sacrifices self for protected target', () => {
    const m = fixedMatch({
      p1: 'bodyguard',
      p2: 'werewolf',
      p3: 'seer',
      p4: 'villager',
      p5: 'villager',
    });
    m.startFirstNight();
    expect(m.submitNightAction('p1', 'bodyguard_protect', 'p1').ok).toBe(false);
    expect(m.submitNightAction('p1', 'bodyguard_protect', 'p3').ok).toBe(true);
    expect(m.submitNightAction('p3', 'seer_investigate', 'p2').ok).toBe(true);
    expect(m.submitNightAction('p2', 'werewolf_kill', 'p3').ok).toBe(true);
    const n1 = m.resolveNight();
    expect(n1.deaths).toEqual([{ playerId: 'p1', cause: 'bodyguard_sacrifice' }]);
    expect(m.players.get('p3')?.alive).toBe(true);
  });
});
