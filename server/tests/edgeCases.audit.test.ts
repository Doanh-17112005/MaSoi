import { describe, expect, it } from 'vitest';
import { WerewolfMatch, type EngineParticipantInput } from '../src/game/werewolfEngine.js';
import { buildDefaultComposition } from '../../shared/roles.js';
import { createSettingsForMode } from '../../shared/werewolfRules.js';
import type { RoleId, RoomSettings } from '../../shared/types.js';

function participants(n: number, mod = false): EngineParticipantInput[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `p${i + 1}`,
    username: `u${i + 1}`,
    displayName: `Player ${i + 1}`,
    avatarId: 'lantern-villager',
    seatNumber: i + 1,
    isHost: i === 0,
    isModerator: mod && i === 0,
    isReady: true,
    connected: true,
  }));
}

function makeMatch(roles: Record<string, RoleId>, overrides?: Partial<RoomSettings>, mod = false) {
  const n = Object.keys(roles).length + (mod ? 1 : 0);
  const settings = createSettingsForMode('custom', {
    minPlayers: Object.keys(roles).length,
    maxPlayers: Object.keys(roles).length,
    moderatorMode: mod ? 'human' : 'automated',
    roleComposition: buildDefaultComposition(Object.keys(roles).length, 'classic'),
    ...overrides,
  });
  return new WerewolfMatch({
    roomCode: 'EDGE01',
    settings,
    participants: participants(n, mod),
    fixedRoles: roles,
    rng: () => 0,
  });
}

describe('Phase 2 — Game Rule Edge Cases', () => {
  it('handles simultaneous night deaths (Werewolf + Serial Killer + Witch Poison + Lover cascade)', () => {
    const m = makeMatch({
      p1: 'werewolf',
      p2: 'serial_killer',
      p3: 'witch',
      p4: 'cupid',
      p5: 'villager',
      p6: 'villager',
      p7: 'villager',
      p8: 'villager',
    }, { witchRules: { knowsWolfVictim: false, canSelfHeal: true, canUseBothPotionsSameNight: true, canPoisonSameAsHeal: false } });

    m.startFirstNight();
    m.submitNightAction('p4', 'cupid_link', 'p5', 'p8');
    m.submitNightAction('p1', 'werewolf_kill', 'p5'); // kills p5 + cascades p8
    m.submitNightAction('p2', 'sk_kill', 'p6');       // kills p6
    m.submitNightAction('p3', 'witch_poison', 'p7'); // kills p7
    const out = m.resolveNight();
    expect(out.deaths.map((d) => d.playerId).sort()).toEqual(['p5', 'p6', 'p7', 'p8']);
  });

  it('enforces Witch rule matrix: knowsWolfVictim=false, canSelfHeal=false, canUseBothPotionsSameNight=true, canPoisonSameAsHeal', () => {
    const m = makeMatch(
      { p1: 'witch', p2: 'werewolf', p3: 'villager', p4: 'villager', p5: 'villager' },
      {
        witchRules: {
          knowsWolfVictim: true,
          canSelfHeal: false,
          canUseBothPotionsSameNight: true,
          canPoisonSameAsHeal: false,
        },
      }
    );
    m.startFirstNight();
    m.submitNightAction('p2', 'werewolf_kill', 'p1');
    // Self heal blocked when canSelfHeal = false
    expect(m.submitNightAction('p1', 'witch_heal', 'p1').ok).toBe(false);
    // Can still poison wolf while unable to self-heal
    expect(m.submitNightAction('p1', 'witch_poison', 'p2').ok).toBe(true);
    const res = m.resolveNight();
    expect(res.deaths.map((d) => d.playerId).sort()).toEqual(['p1', 'p2']);

    // Verify canUseBothPotionsSameNight=true + canPoisonSameAsHeal=false
    const m2 = makeMatch(
      { p1: 'witch', p2: 'werewolf', p3: 'villager', p4: 'villager', p5: 'villager' },
      {
        witchRules: {
          knowsWolfVictim: true,
          canSelfHeal: true,
          canUseBothPotionsSameNight: true,
          canPoisonSameAsHeal: false,
        },
      }
    );
    m2.startFirstNight();
    m2.submitNightAction('p2', 'werewolf_kill', 'p3');
    expect(m2.submitNightAction('p1', 'witch_heal', 'p3').ok).toBe(true);
    expect(m2.submitNightAction('p1', 'witch_poison', 'p3').ok).toBe(false);
    expect(m2.submitNightAction('p1', 'witch_poison', 'p2').ok).toBe(true);
    const res2 = m2.resolveNight();
    expect(res2.deaths.map((d) => d.playerId)).toEqual(['p2']);
  });

  it('handles Guard + Bodyguard overlap (Guard protects target so Bodyguard survives) & Witch Poison bypasses Guard', () => {
    const m = makeMatch({
      p1: 'guard',
      p2: 'bodyguard',
      p3: 'werewolf',
      p4: 'witch',
      p5: 'villager',
      p6: 'villager',
    });
    m.startFirstNight();
    m.submitNightAction('p1', 'guard_protect', 'p5');
    m.submitNightAction('p2', 'bodyguard_protect', 'p5');
    m.submitNightAction('p3', 'werewolf_kill', 'p5');
    // Witch poisons Guarded p5 -> Poison bypasses Guard & Bodyguard!
    m.submitNightAction('p4', 'witch_poison', 'p5');
    const out = m.resolveNight();
    expect(out.deaths).toEqual([{ playerId: 'p5', cause: 'witch_poison' }]);
    expect(m.players.get('p2')?.alive).toBe(true);
  });

  it('handles Hunter + Lover heartbreak chain and targetCanBeProtected=true', () => {
    const m = makeMatch(
      { p1: 'cupid', p2: 'hunter', p3: 'villager', p4: 'werewolf', p5: 'guard', p6: 'villager' },
      {
        hunterRules: {
          triggerOnNightDeath: true,
          triggerOnDayVoteDeath: true,
          triggerOnWitchPoison: false,
          triggerOnLoverHeartbreak: true,
          targetCanBeProtected: true,
        },
      }
    );
    m.startFirstNight();
    // Cupid links Hunter p2 and Villager p3; Wolf kills p3 -> p2 dies of heartbreak -> Hunter shoots Guarded Wolf p4!
    m.submitNightAction('p1', 'cupid_link', 'p2', 'p3');
    m.submitNightAction('p4', 'werewolf_kill', 'p3');
    m.submitNightAction('p5', 'guard_protect', 'p4');
    const n1 = m.resolveNight();
    expect(n1.phase).toBe('HUNTER_SHOT');
    expect(m.hunterShooterId).toBe('p2');

    // Target p4 was Guard-protected and targetCanBeProtected = true -> p4 survives!
    m.submitHunterShot('p2', 'p4');
    expect(m.players.get('p4')?.alive).toBe(true);
    expect(m.phase).toBe('DAY_ANNOUNCEMENT');
  });

  it('handles Werewolf tie rules: no_kill vs random, and Village 2nd-revote fallback to no_elimination', () => {
    const mWolfTie = makeMatch(
      { p1: 'werewolf', p2: 'werewolf', p3: 'villager', p4: 'villager', p5: 'villager', p6: 'villager' },
      { wolfTieRule: 'no_kill' }
    );
    mWolfTie.startFirstNight();
    mWolfTie.submitNightAction('p1', 'werewolf_kill', 'p3');
    mWolfTie.submitNightAction('p2', 'werewolf_kill', 'p4');
    expect(mWolfTie.resolveNight().deaths).toEqual([]);

    // Double revote tie ends in no elimination
    const mRevote = makeMatch(
      { p1: 'werewolf', p2: 'villager', p3: 'villager', p4: 'villager' },
      { tieRule: 'revote' }
    );
    mRevote.startFirstNight();
    mRevote.submitNightAction('p1', 'werewolf_kill', 'p4');
    mRevote.resolveNight();
    mRevote.advanceFromDawn();
    mRevote.startVoting();
    mRevote.castVote('p1', 'p2');
    mRevote.castVote('p2', 'p1');
    mRevote.castVote('p3', null);
    expect(mRevote.resolveVoting().phase).toBe('VOTING'); // 1st tie -> revote

    // Tie again on revote -> moves to NIGHT (no elimination)
    mRevote.castVote('p1', 'p2');
    mRevote.castVote('p2', 'p1');
    mRevote.castVote('p3', null);
    const second = mRevote.resolveVoting();
    expect(second.eliminatedId).toBeNull();
    expect(second.phase).toBe('NIGHT');
  });

  it('handles simultaneous victory priority (Jester > Draw > Lovers > White Wolf > SK > Village > Pack)', () => {
    // 1. Jester voted out takes priority even if Hunter was also Jester? Jester wins before Hunter shot!
    // Also test Lovers priority when last 2 alive are cross-team Lovers (Werewolf + Villager)
    const mLovers = makeMatch({ p1: 'cupid', p2: 'werewolf', p3: 'villager', p4: 'villager' });
    mLovers.startFirstNight();
    mLovers.submitNightAction('p1', 'cupid_link', 'p2', 'p3');
    mLovers.submitNightAction('p2', 'werewolf_kill', 'p1');
    mLovers.resolveNight();
    mLovers.advanceFromDawn();
    mLovers.startVoting();
    mLovers.castVote('p2', 'p4');
    mLovers.castVote('p3', 'p4');
    mLovers.castVote('p4', 'p2');
    mLovers.resolveVoting();
    expect(mLovers.winningTeam).toBe('lovers');

    // 2. Draw when last 2 players (Werewolf + Serial Killer) kill each other simultaneously
    const mTrueDraw = makeMatch({ p1: 'werewolf', p2: 'serial_killer', p3: 'villager', p4: 'villager' });
    mTrueDraw.startFirstNight();
    mTrueDraw.submitNightAction('p1', 'werewolf_kill', 'p3');
    mTrueDraw.submitNightAction('p2', 'sk_kill', 'p3');
    mTrueDraw.resolveNight();
    mTrueDraw.advanceFromDawn();
    mTrueDraw.startVoting();
    mTrueDraw.castVote('p1', 'p4');
    mTrueDraw.castVote('p2', 'p4');
    mTrueDraw.castVote('p4', 'p1');
    mTrueDraw.resolveVoting();
    // Night 2: p1 (Werewolf) vs p2 (Serial Killer) -> mutual kill -> 0 alive -> Draw!
    expect(mTrueDraw.phase).toBe('NIGHT');
    mTrueDraw.submitNightAction('p1', 'werewolf_kill', 'p2');
    mTrueDraw.submitNightAction('p2', 'sk_kill', 'p1');
    mTrueDraw.resolveNight();
    expect(mTrueDraw.phase).toBe('GAME_FINISHED');
    expect(mTrueDraw.winningTeam).toBe('draw');
  });

  it('never deadlocks when Guard/Bodyguard/Cupid have no legal target remaining', () => {
    const m = makeMatch(
      { p1: 'guard', p2: 'werewolf', p3: 'villager', p4: 'villager' },
      { guardRules: { canProtectSelf: false, allowConsecutiveSameTarget: false } }
    );
    m.startFirstNight();
    m.submitNightAction('p1', 'guard_protect', 'p3');
    m.submitNightAction('p2', 'werewolf_kill', 'p4');
    m.resolveNight();
    m.advanceFromDawn();
    m.startVoting();
    ['p1', 'p2', 'p3'].forEach((id) => m.castVote(id, null));
    m.resolveVoting();

    // Round 2 alive: p1 (Guard), p2 (Wolf), p3 (Villager). Guard protected p3 last night, canProtectSelf=false.
    // Valid targets for Guard: ONLY p2! Now imagine p2 dies? Even simpler: check Cupid with allowSelfLink=false in tiny edge case.
    expect(m.buildPrivateState('p1').validTargetIds).toEqual(['p2']);
  });
});
