import { describe, expect, it } from 'vitest';
import { WerewolfMatch, type EngineParticipantInput } from '../src/game/werewolfEngine.js';
import { buildDefaultComposition, validateRoleComposition } from '../../shared/roles.js';
import { createSettingsForMode } from '../../shared/werewolfRules.js';
import type { RoleId, RoomSettings } from '../../shared/types.js';

function makeParticipants(count: number, hasModerator = false): EngineParticipantInput[] {
  const list: EngineParticipantInput[] = [];
  for (let i = 0; i < count; i++) {
    const isMod = hasModerator && i === 0;
    list.push({
      id: `p${i + 1}`,
      username: `player${i + 1}`,
      displayName: `Player ${i + 1}`,
      avatarId: 'lantern-villager',
      seatNumber: i + 1,
      isHost: i === 0,
      isModerator: isMod,
      isReady: true,
      connected: true,
    });
  }
  return list;
}

function makeFixedMatch(
  roles: Record<string, RoleId>,
  overrides?: Partial<RoomSettings>,
  hasModerator = false
): WerewolfMatch {
  const count = Object.keys(roles).length + (hasModerator ? 1 : 0);
  const participants = makeParticipants(count, hasModerator);
  const settings = createSettingsForMode('custom', {
    minPlayers: Object.keys(roles).length,
    maxPlayers: Object.keys(roles).length,
    moderatorMode: hasModerator ? 'human' : 'automated',
    roleComposition: buildDefaultComposition(Object.keys(roles).length, 'classic'),
    ...overrides,
  });
  return new WerewolfMatch({
    roomCode: 'TEST01',
    settings,
    participants,
    fixedRoles: roles,
    rng: () => 0,
  });
}

describe('Role Composition & State Machine Validation', () => {
  it('validates compositions for 4-20 players and rejects unbalanced setups', () => {
    for (let n = 4; n <= 20; n++) {
      const comp = buildDefaultComposition(n, 'classic');
      expect(validateRoleComposition(comp, n).ok).toBe(true);
    }

    // Zero evil roles -> invalid
    expect(validateRoleComposition({ villager: 6 }, 6).ok).toBe(false);
    // Duplicate unique role -> invalid
    expect(validateRoleComposition({ werewolf: 1, seer: 2, villager: 3 }, 6).ok).toBe(false);
    // Evil >= half -> invalid
    expect(validateRoleComposition({ werewolf: 3, villager: 3 }, 6).ok).toBe(false);
    // Total mismatch -> invalid
    expect(validateRoleComposition({ werewolf: 1, villager: 3 }, 6).ok).toBe(false);
  });

  it('enforces explicit state transitions and prevents actions after GAME_FINISHED', () => {
    const match = makeFixedMatch({
      p1: 'werewolf',
      p2: 'seer',
      p3: 'villager',
      p4: 'villager',
    });

    // Cannot jump directly from ROLE_ASSIGNMENT to VOTING
    expect(() => match.transitionTo('VOTING')).toThrow(/Invalid phase transition/);

    match.startFirstNight();
    expect(match.phase).toBe('NIGHT');

    // Wolf kills p3, Seer investigates p1
    expect(match.submitNightAction('p1', 'werewolf_kill', 'p3').ok).toBe(true);
    const seerRes = match.submitNightAction('p2', 'seer_investigate', 'p1');
    expect(seerRes.ok).toBe(true);
    expect(seerRes.nightComplete).toBe(true);

    const nightOut = match.resolveNight();
    expect(nightOut.deaths.map((d) => d.playerId)).toEqual(['p3']);
    expect(match.phase).toBe('DAY_ANNOUNCEMENT');

    // Seer received evil result
    const seerPrivate = match.buildPrivateState('p2');
    expect(seerPrivate.seerResults).toHaveLength(1);
    expect(seerPrivate.seerResults[0].resultValue).toBe('evil');

    match.advanceFromDawn();
    expect(match.phase).toBe('DISCUSSION');
    match.startVoting();
    expect(match.phase).toBe('VOTING');

    // Dead player p3 cannot vote
    expect(match.castVote('p3', 'p1').ok).toBe(false);

    // Alive players vote p1 (the Werewolf) out -> Village wins!
    expect(match.castVote('p1', 'p2').ok).toBe(true);
    expect(match.castVote('p2', 'p1').ok).toBe(true);
    expect(match.castVote('p4', 'p1').ok).toBe(true);

    const voteRes = match.resolveVoting();
    expect(voteRes.eliminatedId).toBe('p1');
    expect(voteRes.phase).toBe('GAME_FINISHED');
    expect(match.winningTeam).toBe('village');

    // Terminal state lockout
    expect(match.castVote('p2', 'p4').ok).toBe(false);
    expect(match.submitNightAction('p1', 'werewolf_kill', 'p2').ok).toBe(false);
    expect(() => match.transitionTo('NIGHT')).toThrow();
  });
});

describe('Core Roles: Guard, Witch, Hunter, Cupid, Werewolf Tie', () => {
  it('Guard blocks Werewolf attack and respects no-consecutive-target rule', () => {
    const match = makeFixedMatch({
      p1: 'werewolf',
      p2: 'guard',
      p3: 'seer',
      p4: 'villager',
      p5: 'villager',
    });

    match.startFirstNight();
    expect(match.submitNightAction('p1', 'werewolf_kill', 'p3').ok).toBe(true);
    expect(match.submitNightAction('p2', 'guard_protect', 'p3').ok).toBe(true);
    expect(match.submitNightAction('p3', 'seer_investigate', 'p4').ok).toBe(true);

    const night1 = match.resolveNight();
    expect(night1.deaths).toHaveLength(0);

    match.advanceFromDawn();
    match.startVoting();
    match.castVote('p1', null);
    match.castVote('p2', null);
    match.castVote('p3', null);
    match.castVote('p4', null);
    match.castVote('p5', null);
    match.resolveVoting();
    expect(match.phase).toBe('NIGHT');
    expect(match.round).toBe(2);

    // Guard cannot protect p3 two nights in a row
    const repeatProtect = match.submitNightAction('p2', 'guard_protect', 'p3');
    expect(repeatProtect.ok).toBe(false);
    expect(match.submitNightAction('p2', 'guard_protect', 'p4').ok).toBe(true);
  });

  it('Witch knows victim in WITCH_DECISION stage, heals victim, and obeys single-potion-per-night limit', () => {
    const match = makeFixedMatch({
      p1: 'werewolf',
      p2: 'witch',
      p3: 'villager',
      p4: 'villager',
      p5: 'villager',
    });

    match.startFirstNight();
    expect(match.nightStage).toBe('PACK_AND_ROLES');
    // Witch cannot act before pack chooses
    expect(match.submitNightAction('p2', 'witch_skip', null).ok).toBe(false);

    const wolfRes = match.submitNightAction('p1', 'werewolf_kill', 'p3');
    expect(wolfRes.stageAdvanced).toBe(true);
    expect(match.nightStage).toBe('WITCH_DECISION');
    expect(match.buildPrivateState('p2').tonightWolfVictimId).toBe('p3');

    // Witch heals p3
    expect(match.submitNightAction('p2', 'witch_heal', 'p3').ok).toBe(true);
    // Cannot also poison on same night when canUseBothPotionsSameNight = false
    expect(match.submitNightAction('p2', 'witch_poison', 'p1').ok).toBe(false);

    const res = match.resolveNight();
    expect(res.deaths).toHaveLength(0);
    expect(match.buildPrivateState('p2').witchPotions).toEqual({
      healRemaining: false,
      poisonRemaining: true,
    });
  });

  it('Cupid links cross-team lovers, cascades heartbreak death, and evaluates Lovers victory', () => {
    const match = makeFixedMatch({
      p1: 'werewolf',
      p2: 'cupid',
      p3: 'villager',
      p4: 'villager',
    });

    match.startFirstNight();
    // Cupid links werewolf p1 and villager p3 as cross-team lovers
    expect(match.submitNightAction('p2', 'cupid_link', 'p1', 'p3').ok).toBe(true);
    expect(match.submitNightAction('p1', 'werewolf_kill', 'p2').ok).toBe(true);

    const n1 = match.resolveNight();
    expect(n1.deaths.map((d) => d.playerId)).toEqual(['p2']);

    // Check lovers got private link info
    expect(match.buildPrivateState('p1').loverId).toBe('p3');
    expect(match.buildPrivateState('p3').loverId).toBe('p1');

    // Remaining alive: p1 (wolf, lover of p3), p3 (villager, lover of p1), p4 (villager)
    match.advanceFromDawn();
    match.startVoting();
    // Vote out p4 -> only the two cross-team lovers remain -> Lovers win!
    match.castVote('p1', 'p4');
    match.castVote('p3', 'p4');
    match.castVote('p4', 'p1');
    const voteOut = match.resolveVoting();
    expect(voteOut.phase).toBe('GAME_FINISHED');
    expect(match.winningTeam).toBe('lovers');

    // Now verify lover death cascade when one lover dies
    const cascadeMatch = makeFixedMatch({
      p1: 'werewolf',
      p2: 'cupid',
      p3: 'villager',
      p4: 'villager',
      p5: 'villager',
    });
    cascadeMatch.startFirstNight();
    cascadeMatch.submitNightAction('p2', 'cupid_link', 'p3', 'p4');
    cascadeMatch.submitNightAction('p1', 'werewolf_kill', 'p3');
    const cascadeOut = cascadeMatch.resolveNight();
    expect(cascadeOut.deaths.map((d) => d.playerId).sort()).toEqual(['p3', 'p4']);
    expect(cascadeOut.deaths.find((d) => d.playerId === 'p4')?.cause).toBe('lover_heartbreak');
  });

  it('Hunter triggers HUNTER_SHOT upon night death and can win the game for Village', () => {
    const match = makeFixedMatch({
      p1: 'werewolf',
      p2: 'hunter',
      p3: 'villager',
      p4: 'villager',
    });

    match.startFirstNight();
    match.submitNightAction('p1', 'werewolf_kill', 'p2');
    const n1 = match.resolveNight();
    expect(n1.phase).toBe('HUNTER_SHOT');
    expect(match.hunterShooterId).toBe('p2');

    // Hunter shoots the lone Werewolf p1 -> Village wins!
    const shot = match.submitHunterShot('p2', 'p1');
    expect(shot.ok).toBe(true);
    expect(match.phase).toBe('GAME_FINISHED');
    expect(match.winningTeam).toBe('village');
  });
});

describe('Voting Tie Policies & Expansion Roles', () => {
  it('supports revote tie handling and Mayor 2x vote weight', () => {
    const match = makeFixedMatch(
      {
        p1: 'werewolf',
        p2: 'mayor',
        p3: 'villager',
        p4: 'villager',
      },
      { tieRule: 'revote' }
    );

    match.startFirstNight();
    // Wolf kills p4
    match.submitNightAction('p1', 'werewolf_kill', 'p4');
    match.resolveNight();
    // Day 1 Mayor is revealed!
    expect(match.players.get('p2')?.mayorRevealed).toBe(true);
    match.advanceFromDawn();
    match.startVoting();

    // Wait: p2 (Mayor, 2 votes) votes p1; p1 + p3 (1 + 1 = 2 votes) vote p3/p2 -> tie 2-2!
    match.castVote('p2', 'p1'); // 2 votes for p1
    match.castVote('p1', 'p3'); // 1 vote
    match.castVote('p3', 'p3'); // 1 vote -> p1 has 2, p3 has 2!
    const tieRes = match.resolveVoting();
    expect(tieRes.phase).toBe('VOTING');
    expect(match.revoteCandidateIds?.sort()).toEqual(['p1', 'p3']);

    // Non-tied target rejected during revote
    expect(match.castVote('p2', 'p2').ok).toBe(false);

    // Revote breaks tie: p2 votes p1 (2 votes), p1 & p3 split or abstain -> Village wins!
    match.castVote('p2', 'p1');
    match.castVote('p1', 'p3');
    match.castVote('p3', 'p1');
    const revoteRes = match.resolveVoting();
    expect(revoteRes.eliminatedId).toBe('p1');
    expect(revoteRes.phase).toBe('GAME_FINISHED');
    expect(match.winningTeam).toBe('village');
  });

  it('Jester wins immediately upon Day elimination', () => {
    const match = makeFixedMatch({
      p1: 'werewolf',
      p2: 'jester',
      p3: 'villager',
      p4: 'villager',
    });

    match.startFirstNight();
    match.submitNightAction('p1', 'werewolf_kill', 'p4');
    match.resolveNight();
    match.advanceFromDawn();
    match.startVoting();

    match.castVote('p1', 'p2');
    match.castVote('p3', 'p2');
    match.castVote('p2', 'p1');

    const res = match.resolveVoting();
    expect(res.eliminatedId).toBe('p2');
    expect(res.phase).toBe('GAME_FINISHED');
    expect(match.winningTeam).toBe('jester');
  });

  it('Elder survives first Werewolf bite, Bodyguard intercepts Serial Killer, and White Werewolf wins solo', () => {
    const match = makeFixedMatch({
      p1: 'werewolf',
      p2: 'white_werewolf',
      p3: 'elder',
      p4: 'bodyguard',
      p5: 'serial_killer',
      p6: 'villager',
      p7: 'villager',
    });

    match.startFirstNight();
    // Both wolves vote to bite Elder p3 (has 2 lives -> survives!)
    match.submitNightAction('p1', 'werewolf_kill', 'p3');
    match.submitNightAction('p2', 'werewolf_kill', 'p3');
    // Bodyguard p4 guards Villager p6; SK p5 attacks p6 -> Bodyguard p4 dies instead!
    match.submitNightAction('p4', 'bodyguard_protect', 'p6');
    match.submitNightAction('p5', 'sk_kill', 'p6');

    const n1 = match.resolveNight();
    expect(n1.deaths).toEqual([{ playerId: 'p4', cause: 'bodyguard_sacrifice' }]);
    expect(match.players.get('p3')?.alive).toBe(true);
    expect(match.players.get('p3')?.elderLives).toBe(1);
    expect(match.players.get('p6')?.alive).toBe(true);

    // Day 1: Vote out SK p5 (remaining: p1 wolf, p2 white_wolf, p3 elder, p6 villager, p7 villager -> 2 vs 3)
    match.advanceFromDawn();
    match.startVoting();
    match.castVote('p1', 'p5');
    match.castVote('p2', 'p5');
    match.castVote('p3', 'p5');
    match.castVote('p6', 'p5');
    match.castVote('p7', 'p5');
    match.castVote('p5', 'p1');
    match.resolveVoting();

    // Night 2 (even night): White Werewolf p2 betrays packmate p1!
    expect(match.phase).toBe('NIGHT');
    expect(match.round).toBe(2);
    expect(match.submitNightAction('p1', 'werewolf_kill', 'p6').ok).toBe(true);
    expect(match.submitNightAction('p2', 'werewolf_kill', 'p6').ok).toBe(true);
    expect(match.submitNightAction('p2', 'white_wolf_kill', 'p1').ok).toBe(true);

    const n2 = match.resolveNight();
    expect(n2.deaths.map((d) => d.playerId).sort()).toEqual(['p1', 'p6']);
    expect(match.phase).toBe('DAY_ANNOUNCEMENT');

    // Day 2: Vote out p7 -> only White Werewolf p2 + Elder p3 remain -> White Werewolf wins solo!
    match.advanceFromDawn();
    match.startVoting();
    match.castVote('p2', 'p7');
    match.castVote('p3', 'p7');
    match.castVote('p7', 'p2');
    match.resolveVoting();
    expect(match.phase).toBe('GAME_FINISHED');
    expect(match.winningTeam).toBe('white_werewolf');
  });

  it('supports Human Moderator host_decides tie breaking and Serial Killer solo win', () => {
    const match = makeFixedMatch(
      {
        p2: 'serial_killer',
        p3: 'villager',
        p4: 'villager',
        p5: 'villager',
      },
      { tieRule: 'host_decides' },
      true
    );

    expect(match.moderatorId).toBe('p1');
    match.startFirstNight();
    match.submitNightAction('p2', 'sk_kill', 'p5');
    match.resolveNight();
    match.advanceFromDawn();
    match.startVoting();

    // Tie between p2 and p3 (1 vote each; p4 abstains)
    match.castVote('p2', 'p3');
    match.castVote('p3', 'p2');
    match.castVote('p4', null);
    const voteOut = match.resolveVoting();
    expect(voteOut.phase).toBe('VOTE_RESOLUTION');
    expect(match.pendingTieForModerator?.sort()).toEqual(['p2', 'p3']);

    // Non-moderator cannot break tie
    expect(match.resolveTieByModerator('p4', 'p3').ok).toBe(false);
    // Human moderator eliminates p3 -> p2 (SK) vs p4 (villager) -> SK wins solo!
    expect(match.resolveTieByModerator('p1', 'p3').ok).toBe(true);
    expect(match.phase).toBe('GAME_FINISHED');
    expect(match.winningTeam).toBe('serial_killer');
  });
});
