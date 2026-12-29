import crypto from 'node:crypto';
import { ROLE_REGISTRY, validateRoleComposition } from '../../../shared/roles.js';
import { sanitizeRoomSettings } from '../../../shared/werewolfRules.js';
import type {
  DeathCause,
  GameAnnouncement,
  GameLogEvent,
  GamePhase,
  GameResultPlayer,
  GameResultSummary,
  NightActionType,
  NightStage,
  PrivatePlayerState,
  PublicPlayerView,
  RoleId,
  RoomSettings,
  RoundHistorySummary,
  SeerInvestigationResult,
  SubmittedNightActionView,
  TeamId,
  VoteTallyEntry,
  WinnerTeam,
} from '../../../shared/types.js';

export interface EngineParticipantInput {
  id: string;
  username: string;
  displayName: string;
  avatarId: string;
  seatNumber: number;
  isHost: boolean;
  isModerator: boolean;
  isReady: boolean;
  connected: boolean;
}

interface InternalMatchPlayer extends EngineParticipantInput {
  alive: boolean;
  role: RoleId;
  team: TeamId;
  loverId: string | null;
  diedRound: number | null;
  deathCause: DeathCause | null;
  mayorRevealed: boolean;
  elderLives: number;
  witchHealRemaining: boolean;
  witchPoisonRemaining: boolean;
  lastGuardTargetId: string | null;
  lastBodyguardTargetId: string | null;
  seerResults: SeerInvestigationResult[];
  killsInvolved: number;
  votesCast: number;
}

interface PendingNightAction {
  actorId: string;
  roleId: RoleId;
  actionType: NightActionType;
  targetId: string | null;
  secondTargetId: string | null;
  timestamp: number;
}

interface RecordedVote {
  round: number;
  revoteRound: number;
  voterId: string;
  targetId: string | null;
  weight: number;
  timestamp: number;
}

const ALLOWED_TRANSITIONS: Record<GamePhase, GamePhase[]> = {
  LOBBY: ['ROLE_ASSIGNMENT'],
  ROLE_ASSIGNMENT: ['NIGHT', 'GAME_FINISHED'],
  NIGHT: ['NIGHT_RESOLUTION', 'GAME_FINISHED'],
  NIGHT_RESOLUTION: ['HUNTER_SHOT', 'DAY_ANNOUNCEMENT', 'WIN_CHECK', 'GAME_FINISHED'],
  HUNTER_SHOT: ['DAY_ANNOUNCEMENT', 'WIN_CHECK', 'GAME_FINISHED'],
  DAY_ANNOUNCEMENT: ['DISCUSSION', 'WIN_CHECK', 'GAME_FINISHED'],
  DISCUSSION: ['VOTING', 'WIN_CHECK', 'GAME_FINISHED'],
  VOTING: ['VOTE_RESOLUTION', 'GAME_FINISHED'],
  VOTE_RESOLUTION: ['VOTING', 'HUNTER_SHOT', 'WIN_CHECK', 'GAME_FINISHED'],
  WIN_CHECK: ['NIGHT', 'GAME_FINISHED'],
  GAME_FINISHED: [],
};

export type RngFn = (maxExclusive: number) => number;

export class WerewolfMatch {
  public readonly gameId: string;
  public readonly roomCode: string;
  public readonly settings: RoomSettings;
  public readonly startedAt: number;
  public endedAt: number | null = null;

  public phase: GamePhase = 'ROLE_ASSIGNMENT';
  public nightStage: NightStage | null = null;
  public round = 0;
  public revoteRound = 0;
  public revoteCandidateIds: string[] | null = null;
  public pendingTieForModerator: string[] | null = null;

  public players = new Map<string, InternalMatchPlayer>();
  public moderatorId: string | null = null;
  public announcements: GameAnnouncement[] = [];
  public events: GameLogEvent[] = [];
  public roundHistory: RoundHistorySummary[] = [];
  public rawVotes: RecordedVote[] = [];
  public rawNightActions: Array<{
    round: number;
    actorId: string;
    roleId: RoleId;
    actionType: NightActionType;
    targetId: string | null;
    secondTargetId: string | null;
    timestamp: number;
  }> = [];

  public villagePowersDisabled = false;
  public hunterShooterId: string | null = null;
  public hunterContext: 'after_night' | 'after_day' | null = null;
  public winningTeam: WinnerTeam | null = null;
  public winReasonKey = '';
  public jesterWinnerId: string | null = null;

  private nightActions: PendingNightAction[] = [];
  private witchCompletedTonight = false;
  private tonightWolfVictimId: string | null = null;
  private lastNightGuardProtectedId: string | null = null;
  private pendingNightDeathsForDawn: Array<{ playerId: string; cause: DeathCause }> = [];
  private currentVotes = new Map<string, string | null>(); // voterId -> targetId (null = abstain)
  private skipDiscussionVoters = new Set<string>();
  private rng: RngFn;

  constructor(params: {
    gameId?: string;
    roomCode: string;
    settings: RoomSettings;
    participants: EngineParticipantInput[];
    fixedRoles?: Record<string, RoleId>;
    rng?: RngFn;
  }) {
    this.gameId = params.gameId || crypto.randomUUID();
    this.roomCode = params.roomCode;
    this.settings = sanitizeRoomSettings(params.settings);
    this.startedAt = Date.now();
    this.rng = params.rng || ((max) => crypto.randomInt(0, max));

    const activePlayers = params.participants.filter((p) => !p.isModerator);
    const mod = params.participants.find((p) => p.isModerator);
    this.moderatorId = mod ? mod.id : null;

    if (activePlayers.length < this.settings.minPlayers) {
      throw new Error(`Need at least ${this.settings.minPlayers} active players to start`);
    }

    let rolePool: RoleId[] = [];
    if (params.fixedRoles) {
      for (const p of activePlayers) {
        const r = params.fixedRoles[p.id];
        if (!r || !ROLE_REGISTRY[r]) {
          throw new Error(`Missing or invalid fixed role for player ${p.username}`);
        }
        rolePool.push(r);
      }
    } else {
      const check = validateRoleComposition(this.settings.roleComposition, activePlayers.length);
      if (!check.ok) {
        throw new Error(check.error || 'Invalid role composition');
      }
      for (const [roleKey, count] of Object.entries(this.settings.roleComposition)) {
        const cnt = Number(count || 0);
        for (let i = 0; i < cnt; i++) {
          rolePool.push(roleKey as RoleId);
        }
      }
      // Cryptographically fair Fisher-Yates shuffle
      for (let i = rolePool.length - 1; i > 0; i--) {
        const j = this.rng(i + 1);
        [rolePool[i], rolePool[j]] = [rolePool[j], rolePool[i]];
      }
    }

    activePlayers.forEach((p, idx) => {
      const role = params.fixedRoles ? params.fixedRoles[p.id] : rolePool[idx];
      const def = ROLE_REGISTRY[role];
      this.players.set(p.id, {
        ...p,
        alive: true,
        role,
        team: def.team,
        loverId: null,
        diedRound: null,
        deathCause: null,
        mayorRevealed: false,
        elderLives: role === 'elder' ? 2 : 0,
        witchHealRemaining: role === 'witch',
        witchPoisonRemaining: role === 'witch',
        lastGuardTargetId: null,
        lastBodyguardTargetId: null,
        seerResults: [],
        killsInvolved: 0,
        votesCast: 0,
      });
    });

    this.addEvent({
      round: 0,
      phase: 'ROLE_ASSIGNMENT',
      visibility: 'public',
      type: 'GAME_STARTED',
      summaryKey: 'log_game_started',
      params: { playerCount: activePlayers.length, mode: this.settings.mode },
    });
    this.addAnnouncement('info', 'ann_roles_assigned', { playerCount: activePlayers.length });
  }

  public transitionTo(nextPhase: GamePhase): void {
    const allowed = ALLOWED_TRANSITIONS[this.phase];
    if (!allowed || !allowed.includes(nextPhase)) {
      throw new Error(`Invalid phase transition: ${this.phase} -> ${nextPhase}`);
    }
    this.phase = nextPhase;
  }

  private addAnnouncement(
    severity: GameAnnouncement['severity'],
    key: string,
    params: Record<string, string | number | boolean> = {},
    customText?: string
  ): void {
    this.announcements.push({
      id: crypto.randomUUID(),
      round: this.round,
      phase: this.phase,
      severity,
      key,
      params,
      customText,
      timestamp: Date.now(),
    });
    if (this.announcements.length > 40) {
      this.announcements.shift();
    }
  }

  private addEvent(input: {
    round?: number;
    phase?: GamePhase;
    visibility: GameLogEvent['visibility'];
    type: string;
    actorId?: string | null;
    targetId?: string | null;
    summaryKey: string;
    params?: Record<string, string | number | boolean>;
  }): void {
    this.events.push({
      id: crypto.randomUUID(),
      round: input.round ?? this.round,
      phase: input.phase ?? this.phase,
      visibility: input.visibility,
      type: input.type,
      actorId: input.actorId ?? null,
      targetId: input.targetId ?? null,
      summaryKey: input.summaryKey,
      params: input.params ?? {},
      timestamp: Date.now(),
    });
  }

  public getAlivePlayers(): InternalMatchPlayer[] {
    return Array.from(this.players.values()).filter((p) => p.alive);
  }

  public getLivingPackWolves(): InternalMatchPlayer[] {
    return this.getAlivePlayers().filter(
      (p) => p.role === 'werewolf' || p.role === 'white_werewolf'
    );
  }

  public startFirstNight(): void {
    this.startNextNight();
  }

  private startNextNight(): void {
    this.round += 1;
    this.transitionTo('NIGHT');
    this.nightStage = 'PACK_AND_ROLES';
    this.nightActions = [];
    this.witchCompletedTonight = false;
    this.tonightWolfVictimId = null;
    this.lastNightGuardProtectedId = null;
    this.currentVotes.clear();
    this.revoteRound = 0;
    this.revoteCandidateIds = null;
    this.pendingTieForModerator = null;
    this.skipDiscussionVoters.clear();

    this.ensureRoundHistory(this.round);
    this.addAnnouncement('info', 'ann_night_begins', { round: this.round });
    this.addEvent({
      visibility: 'public',
      type: 'NIGHT_STARTED',
      summaryKey: 'log_night_started',
      params: { round: this.round },
    });

    // If no Stage-1 actors exist at all, skip straight to WITCH_DECISION if alive Witch exists
    if (this.areStage1ActionsComplete()) {
      this.advanceNightStageIfNeeded();
    }
  }

  private ensureRoundHistory(round: number): RoundHistorySummary {
    let entry = this.roundHistory.find((r) => r.round === round);
    if (!entry) {
      entry = {
        round,
        nightDeaths: [],
        dayElimination: null,
        dayExtraDeaths: [],
        votes: [],
        nightActions: [],
      };
      this.roundHistory.push(entry);
    }
    return entry;
  }

  private getAllowedActionsForPlayer(player: InternalMatchPlayer): {
    allowedActions: NightActionType[];
    validTargetIds: string[];
  } {
    if (this.phase === 'GAME_FINISHED' || !player.alive) {
      return { allowedActions: [], validTargetIds: [] };
    }

    if (this.phase === 'HUNTER_SHOT') {
      if (this.hunterShooterId === player.id) {
        return {
          allowedActions: ['skip'],
          validTargetIds: this.getAlivePlayers()
            .filter((p) => p.id !== player.id)
            .map((p) => p.id),
        };
      }
      return { allowedActions: [], validTargetIds: [] };
    }

    if (this.phase !== 'NIGHT') {
      return { allowedActions: [], validTargetIds: [] };
    }

    const alive = this.getAlivePlayers();

    // Witch stage vs Stage 1
    if (player.role === 'witch') {
      if (this.villagePowersDisabled) return { allowedActions: [], validTargetIds: [] };
      const needStage2 = this.settings.witchRules.knowsWolfVictim && this.getLivingPackWolves().length > 0;
      if (needStage2 && this.nightStage !== 'WITCH_DECISION') {
        return { allowedActions: [], validTargetIds: [] };
      }

      const actions: NightActionType[] = [];
      const alreadyUsedTonight = this.nightActions.filter(
        (a) => a.actorId === player.id && (a.actionType === 'witch_heal' || a.actionType === 'witch_poison')
      );
      const usedHeal = alreadyUsedTonight.some((a) => a.actionType === 'witch_heal');
      const usedPoison = alreadyUsedTonight.some((a) => a.actionType === 'witch_poison');

      if (!this.settings.witchRules.canUseBothPotionsSameNight && alreadyUsedTonight.length > 0) {
        return { allowedActions: [], validTargetIds: [] };
      }

      if (
        player.witchHealRemaining &&
        !usedHeal &&
        (!this.settings.witchRules.knowsWolfVictim || this.tonightWolfVictimId !== null)
      ) {
        if (!this.settings.witchRules.knowsWolfVictim) {
          actions.push('witch_heal');
        } else if (
          this.tonightWolfVictimId &&
          (this.settings.witchRules.canSelfHeal || this.tonightWolfVictimId !== player.id)
        ) {
          actions.push('witch_heal');
        }
      }

      if (player.witchPoisonRemaining && !usedPoison) {
        actions.push('witch_poison');
      }
      if (!this.witchCompletedTonight) {
        actions.push('witch_skip');
      }

      return {
        allowedActions: actions,
        validTargetIds: alive.map((p) => p.id),
      };
    }

    if (this.nightStage === 'WITCH_DECISION') {
      return { allowedActions: [], validTargetIds: [] };
    }

    switch (player.role) {
      case 'werewolf':
      case 'white_werewolf': {
        const actions: NightActionType[] = ['werewolf_kill'];
        if (player.role === 'white_werewolf' && this.round % 2 === 0) {
          const otherWolves = alive.filter(
            (p) => p.id !== player.id && (p.role === 'werewolf' || p.role === 'white_werewolf')
          );
          if (otherWolves.length > 0) {
            actions.push('white_wolf_kill', 'skip');
          }
        }
        const targets = alive
          .filter((p) => p.role !== 'werewolf' && p.role !== 'white_werewolf')
          .map((p) => p.id);
        return { allowedActions: actions, validTargetIds: targets };
      }
      case 'seer': {
        if (this.villagePowersDisabled) return { allowedActions: [], validTargetIds: [] };
        return {
          allowedActions: ['seer_investigate'],
          validTargetIds: alive.filter((p) => p.id !== player.id).map((p) => p.id),
        };
      }
      case 'guard': {
        if (this.villagePowersDisabled) return { allowedActions: [], validTargetIds: [] };
        return {
          allowedActions: ['guard_protect'],
          validTargetIds: alive
            .filter((p) => {
              if (!this.settings.guardRules.canProtectSelf && p.id === player.id) return false;
              if (!this.settings.guardRules.allowConsecutiveSameTarget && p.id === player.lastGuardTargetId) {
                return false;
              }
              return true;
            })
            .map((p) => p.id),
        };
      }
      case 'bodyguard': {
        if (this.villagePowersDisabled) return { allowedActions: [], validTargetIds: [] };
        return {
          allowedActions: ['bodyguard_protect'],
          validTargetIds: alive
            .filter((p) => p.id !== player.id && p.id !== player.lastBodyguardTargetId)
            .map((p) => p.id),
        };
      }
      case 'cupid': {
        if (this.villagePowersDisabled || this.round !== 1) {
          return { allowedActions: [], validTargetIds: [] };
        }
        return {
          allowedActions: ['cupid_link'],
          validTargetIds: alive
            .filter((p) => this.settings.cupidRules.allowSelfLink || p.id !== player.id)
            .map((p) => p.id),
        };
      }
      case 'serial_killer': {
        return {
          allowedActions: ['sk_kill'],
          validTargetIds: alive.filter((p) => p.id !== player.id).map((p) => p.id),
        };
      }
      default:
        return { allowedActions: [], validTargetIds: [] };
    }
  }

  public submitNightAction(
    actorId: string,
    actionType: NightActionType,
    targetId: string | null,
    secondTargetId: string | null = null
  ): { ok: boolean; error?: string; stageAdvanced?: boolean; nightComplete?: boolean } {
    if (this.phase !== 'NIGHT') {
      return { ok: false, error: 'Night actions are only allowed during NIGHT phase.' };
    }
    const actor = this.players.get(actorId);
    if (!actor) return { ok: false, error: 'Player is not an active participant in this match.' };
    if (!actor.alive) return { ok: false, error: 'Dead players cannot perform night actions.' };

    const { allowedActions, validTargetIds } = this.getAllowedActionsForPlayer(actor);
    if (!allowedActions.includes(actionType)) {
      return { ok: false, error: `Action '${actionType}' is not currently permitted for your role.` };
    }

    // Check duplicate submission
    const duplicateSameType = this.nightActions.some(
      (a) => a.actorId === actorId && a.actionType === actionType
    );
    if (duplicateSameType) {
      return { ok: false, error: 'You have already submitted this action tonight.' };
    }

    if (actionType === 'witch_skip') {
      this.witchCompletedTonight = true;
      this.nightActions.push({
        actorId,
        roleId: actor.role,
        actionType,
        targetId: null,
        secondTargetId: null,
        timestamp: Date.now(),
      });
      const nightComplete = this.isNightComplete();
      return { ok: true, nightComplete };
    }

    if (actionType === 'skip') {
      if (actor.role === 'white_werewolf') {
        const alreadyBetrayedOrSkipped = this.nightActions.some(
          (a) =>
            a.actorId === actorId &&
            (a.actionType === 'white_wolf_kill' || a.actionType === 'skip')
        );
        if (alreadyBetrayedOrSkipped) {
          return { ok: false, error: 'You already resolved your White Werewolf betrayal choice tonight.' };
        }
      }
      this.nightActions.push({
        actorId,
        roleId: actor.role,
        actionType,
        targetId: null,
        secondTargetId: null,
        timestamp: Date.now(),
      });
      const stageAdvanced = this.advanceNightStageIfNeeded();
      return { ok: true, stageAdvanced, nightComplete: this.isNightComplete() };
    }

    if (actionType === 'cupid_link') {
      if (!targetId || !secondTargetId || targetId === secondTargetId) {
        return { ok: false, error: 'Cupid must choose two distinct players to link.' };
      }
      if (!validTargetIds.includes(targetId) || !validTargetIds.includes(secondTargetId)) {
        return { ok: false, error: 'Invalid Cupid link targets.' };
      }
      this.nightActions.push({
        actorId,
        roleId: actor.role,
        actionType,
        targetId,
        secondTargetId,
        timestamp: Date.now(),
      });
      const stageAdvanced = this.advanceNightStageIfNeeded();
      return { ok: true, stageAdvanced, nightComplete: this.isNightComplete() };
    }

    if (actionType === 'white_wolf_kill') {
      const alreadySkipped = this.nightActions.some(
        (a) => a.actorId === actorId && a.actionType === 'skip'
      );
      if (alreadySkipped) {
        return { ok: false, error: 'You already chose to skip White Werewolf betrayal tonight.' };
      }
      const otherWolves = this.getLivingPackWolves()
        .filter((w) => w.id !== actorId)
        .map((w) => w.id);
      if (!targetId || !otherWolves.includes(targetId)) {
        return { ok: false, error: 'White Werewolf must target another living packmate.' };
      }
      this.nightActions.push({
        actorId,
        roleId: actor.role,
        actionType,
        targetId,
        secondTargetId: null,
        timestamp: Date.now(),
      });
      const stageAdvanced = this.advanceNightStageIfNeeded();
      return { ok: true, stageAdvanced, nightComplete: this.isNightComplete() };
    }

    if (actionType === 'witch_heal') {
      if (!actor.witchHealRemaining) {
        return { ok: false, error: 'Healing potion has already been used.' };
      }
      const resolvedHealTarget = this.settings.witchRules.knowsWolfVictim
        ? this.tonightWolfVictimId
        : targetId;
      if (!resolvedHealTarget) {
        return { ok: false, error: 'No victim available to heal.' };
      }
      if (!this.settings.witchRules.canSelfHeal && resolvedHealTarget === actorId) {
        return { ok: false, error: 'Self-healing is disabled in this room.' };
      }
      const targetPlayer = this.players.get(resolvedHealTarget);
      if (!targetPlayer || !targetPlayer.alive) {
        return { ok: false, error: 'Heal target must be an alive player.' };
      }
      actor.witchHealRemaining = false;
      this.nightActions.push({
        actorId,
        roleId: actor.role,
        actionType,
        targetId: resolvedHealTarget,
        secondTargetId: null,
        timestamp: Date.now(),
      });
      if (!this.settings.witchRules.canUseBothPotionsSameNight || !actor.witchPoisonRemaining) {
        this.witchCompletedTonight = true;
      }
      return { ok: true, nightComplete: this.isNightComplete() };
    }

    if (actionType === 'witch_poison') {
      if (!actor.witchPoisonRemaining) {
        return { ok: false, error: 'Poison potion has already been used.' };
      }
      if (!targetId || !validTargetIds.includes(targetId)) {
        return { ok: false, error: 'Invalid poison target.' };
      }
      const healedTonight = this.nightActions.find(
        (a) => a.actorId === actorId && a.actionType === 'witch_heal'
      );
      if (!this.settings.witchRules.canPoisonSameAsHeal && healedTonight?.targetId === targetId) {
        return { ok: false, error: 'Cannot poison the same player you healed tonight.' };
      }
      actor.witchPoisonRemaining = false;
      this.nightActions.push({
        actorId,
        roleId: actor.role,
        actionType,
        targetId,
        secondTargetId: null,
        timestamp: Date.now(),
      });
      if (!this.settings.witchRules.canUseBothPotionsSameNight || !actor.witchHealRemaining) {
        this.witchCompletedTonight = true;
      }
      return { ok: true, nightComplete: this.isNightComplete() };
    }

    // Standard single-target actions: werewolf_kill, seer_investigate, guard_protect, bodyguard_protect, sk_kill
    if (!targetId || !validTargetIds.includes(targetId)) {
      return { ok: false, error: 'Invalid target for this night action.' };
    }

    this.nightActions.push({
      actorId,
      roleId: actor.role,
      actionType,
      targetId,
      secondTargetId: null,
      timestamp: Date.now(),
    });

    const stageAdvanced = this.advanceNightStageIfNeeded();
    return { ok: true, stageAdvanced, nightComplete: this.isNightComplete() };
  }

  private areStage1ActionsComplete(): boolean {
    for (const p of this.getAlivePlayers()) {
      if (p.role === 'witch') continue;
      if (p.role === 'werewolf' || p.role === 'white_werewolf') {
        const { allowedActions, validTargetIds } = this.getAllowedActionsForPlayer(p);
        if (validTargetIds.length > 0) {
          const hasVoted = this.nightActions.some(
            (a) => a.actorId === p.id && a.actionType === 'werewolf_kill'
          );
          if (!hasVoted) return false;
        }
        if (p.role === 'white_werewolf' && allowedActions.includes('white_wolf_kill')) {
          const actedBetray = this.nightActions.some(
            (a) =>
              a.actorId === p.id &&
              (a.actionType === 'white_wolf_kill' || a.actionType === 'skip')
          );
          if (!actedBetray) return false;
        }
        continue;
      }
      if (p.role === 'cupid' && this.round !== 1) continue;
      if (p.role === 'villager' || p.role === 'hunter' || p.role === 'elder' || p.role === 'mayor' || p.role === 'jester') {
        continue;
      }
      if (
        (p.role === 'seer' || p.role === 'guard' || p.role === 'bodyguard' || p.role === 'cupid') &&
        this.villagePowersDisabled
      ) {
        continue;
      }
      if (p.role === 'seer' || p.role === 'guard' || p.role === 'bodyguard' || p.role === 'cupid' || p.role === 'serial_killer') {
        const { validTargetIds } = this.getAllowedActionsForPlayer(p);
        if (p.role === 'cupid' ? validTargetIds.length < 2 : validTargetIds.length === 0) {
          continue;
        }
        const acted = this.nightActions.some((a) => a.actorId === p.id);
        if (!acted) return false;
      }
    }
    return true;
  }

  private isWitchDone(): boolean {
    if (this.villagePowersDisabled) return true;
    const witch = this.getAlivePlayers().find((p) => p.role === 'witch');
    if (!witch) return true;
    if (!witch.witchHealRemaining && !witch.witchPoisonRemaining) return true;
    return this.witchCompletedTonight;
  }

  public isNightComplete(): boolean {
    if (this.phase !== 'NIGHT') return false;
    return this.areStage1ActionsComplete() && this.isWitchDone();
  }

  private computeWolfPackTarget(): string | null {
    const wolfVotes = this.nightActions.filter((a) => a.actionType === 'werewolf_kill' && a.targetId);
    if (wolfVotes.length === 0) return null;

    const counts = new Map<string, number>();
    for (const v of wolfVotes) {
      if (!v.targetId) continue;
      counts.set(v.targetId, (counts.get(v.targetId) || 0) + 1);
    }
    let maxVotes = 0;
    let tied: string[] = [];
    for (const [targetId, cnt] of counts.entries()) {
      if (cnt > maxVotes) {
        maxVotes = cnt;
        tied = [targetId];
      } else if (cnt === maxVotes) {
        tied.push(targetId);
      }
    }
    if (tied.length === 0) return null;
    if (tied.length === 1) return tied[0];
    if (this.settings.wolfTieRule === 'no_kill') return null;
    return tied[this.rng(tied.length)];
  }

  public advanceNightStageIfNeeded(): boolean {
    if (this.phase !== 'NIGHT' || this.nightStage !== 'PACK_AND_ROLES') return false;
    if (!this.areStage1ActionsComplete()) return false;

    const witch = this.getAlivePlayers().find((p) => p.role === 'witch');
    const needStage2 =
      witch &&
      !this.villagePowersDisabled &&
      this.settings.witchRules.knowsWolfVictim &&
      (witch.witchHealRemaining || witch.witchPoisonRemaining) &&
      this.getLivingPackWolves().length > 0;

    if (!needStage2) return false;

    this.tonightWolfVictimId = this.computeWolfPackTarget();
    this.nightStage = 'WITCH_DECISION';
    return true;
  }

  public forceEnterWitchStageIfPending(): boolean {
    if (this.phase !== 'NIGHT' || this.nightStage !== 'PACK_AND_ROLES') return false;
    const witch = this.getAlivePlayers().find((p) => p.role === 'witch');
    if (
      !witch ||
      this.villagePowersDisabled ||
      !this.settings.witchRules.knowsWolfVictim ||
      (!witch.witchHealRemaining && !witch.witchPoisonRemaining) ||
      this.getLivingPackWolves().length === 0
    ) {
      return false;
    }
    this.tonightWolfVictimId = this.computeWolfPackTarget();
    this.nightStage = 'WITCH_DECISION';
    return true;
  }

  public resolveNight(): { phase: GamePhase; deaths: Array<{ playerId: string; cause: DeathCause }> } {
    this.transitionTo('NIGHT_RESOLUTION');
    const roundSummary = this.ensureRoundHistory(this.round);

    for (const a of this.nightActions) {
      const actor = this.players.get(a.actorId);
      const target = a.targetId ? this.players.get(a.targetId) : null;
      const second = a.secondTargetId ? this.players.get(a.secondTargetId) : null;
      if (actor) {
        this.rawNightActions.push({
          round: this.round,
          actorId: a.actorId,
          roleId: actor.role,
          actionType: a.actionType,
          targetId: a.targetId,
          secondTargetId: a.secondTargetId,
          timestamp: a.timestamp,
        });
        roundSummary.nightActions.push({
          actorId: a.actorId,
          actorName: actor.displayName,
          role: actor.role,
          actionType: a.actionType,
          targetName: target?.displayName ?? null,
          secondTargetName: second?.displayName ?? null,
        });
      }
    }

    // 1. Cupid (Night 1)
    if (this.round === 1 && !this.villagePowersDisabled) {
      const cupidAction = this.nightActions.find((a) => a.actionType === 'cupid_link');
      if (cupidAction?.targetId && cupidAction.secondTargetId) {
        const p1 = this.players.get(cupidAction.targetId);
        const p2 = this.players.get(cupidAction.secondTargetId);
        if (p1 && p2 && p1.alive && p2.alive) {
          const sameFaction = this.getBaseFaction(p1) === this.getBaseFaction(p2);
          if (sameFaction || this.settings.cupidRules.allowCrossTeamLovers) {
            p1.loverId = p2.id;
            p2.loverId = p1.id;
            this.addEvent({
              visibility: 'private',
              type: 'CUPID_LINKED',
              actorId: cupidAction.actorId,
              targetId: p1.id,
              summaryKey: 'log_cupid_linked',
              params: { playerA: p1.displayName, playerB: p2.displayName },
            });
          }
        }
      }
    }

    // 2. Guard & Bodyguard
    let guardProtectedId: string | null = null;
    if (!this.villagePowersDisabled) {
      const guardAction = this.nightActions.find((a) => a.actionType === 'guard_protect');
      const guardPlayer = guardAction ? this.players.get(guardAction.actorId) : null;
      if (guardAction?.targetId && guardPlayer?.alive) {
        guardProtectedId = guardAction.targetId;
        guardPlayer.lastGuardTargetId = guardAction.targetId;
      } else {
        const aliveGuard = this.getAlivePlayers().find((p) => p.role === 'guard');
        if (aliveGuard) aliveGuard.lastGuardTargetId = null;
      }
    }

    let bodyguardId: string | null = null;
    let bodyguardProtectedId: string | null = null;
    if (!this.villagePowersDisabled) {
      const bgAction = this.nightActions.find((a) => a.actionType === 'bodyguard_protect');
      const bgPlayer = bgAction ? this.players.get(bgAction.actorId) : null;
      if (bgAction?.targetId && bgPlayer?.alive) {
        bodyguardId = bgPlayer.id;
        bodyguardProtectedId = bgAction.targetId;
        bgPlayer.lastBodyguardTargetId = bgAction.targetId;
      } else {
        const aliveBg = this.getAlivePlayers().find((p) => p.role === 'bodyguard');
        if (aliveBg) aliveBg.lastBodyguardTargetId = null;
      }
    }

    // 3. Seer investigation
    if (!this.villagePowersDisabled) {
      const seerAction = this.nightActions.find((a) => a.actionType === 'seer_investigate');
      if (seerAction?.targetId) {
        const seer = this.players.get(seerAction.actorId);
        const target = this.players.get(seerAction.targetId);
        if (seer && seer.alive && target) {
          const resultType = this.settings.seerResultMode;
          const resultValue =
            resultType === 'exact_role' ? target.role : ROLE_REGISTRY[target.role].aura;
          seer.seerResults.push({
            round: this.round,
            targetId: target.id,
            targetName: target.displayName,
            resultType,
            resultValue,
          });
        }
      }
    }

    // 4. Witch heals & poisons
    const healAction = !this.villagePowersDisabled
      ? this.nightActions.find((a) => a.actionType === 'witch_heal')
      : undefined;
    const poisonAction = !this.villagePowersDisabled
      ? this.nightActions.find((a) => a.actionType === 'witch_poison')
      : undefined;
    const healedPlayerId = healAction?.targetId ?? null;

    // 5. Collect lethal attacks
    const pendingKills = new Map<string, { cause: DeathCause; attackerIds: string[] }>();

    const wolfVictimId =
      this.tonightWolfVictimId ?? this.computeWolfPackTarget();
    if (wolfVictimId) {
      const victim = this.players.get(wolfVictimId);
      if (victim && victim.alive) {
        if (guardProtectedId === victim.id || healedPlayerId === victim.id) {
          // Saved by Guard or Witch
        } else if (bodyguardProtectedId === victim.id && bodyguardId) {
          // Bodyguard intercepts
          if (healedPlayerId !== bodyguardId) {
            pendingKills.set(bodyguardId, {
              cause: 'bodyguard_sacrifice',
              attackerIds: this.getLivingPackWolves().map((w) => w.id),
            });
          }
        } else if (victim.role === 'elder' && victim.elderLives > 1) {
          victim.elderLives -= 1;
          this.addEvent({
            visibility: 'result_only',
            type: 'ELDER_SURVIVED',
            targetId: victim.id,
            summaryKey: 'log_elder_survived',
            params: { playerName: victim.displayName },
          });
        } else {
          pendingKills.set(victim.id, {
            cause: 'werewolf_attack',
            attackerIds: this.getLivingPackWolves().map((w) => w.id),
          });
        }
      }
    }

    // White Werewolf even-night betray
    const wwAction = this.nightActions.find((a) => a.actionType === 'white_wolf_kill');
    if (wwAction?.targetId) {
      const target = this.players.get(wwAction.targetId);
      if (target && target.alive) {
        if (guardProtectedId === target.id || healedPlayerId === target.id) {
          // Protected by Guard or healed by Witch
        } else if (bodyguardProtectedId === target.id && bodyguardId) {
          if (healedPlayerId !== bodyguardId) {
            pendingKills.set(bodyguardId, {
              cause: 'bodyguard_sacrifice',
              attackerIds: [wwAction.actorId],
            });
          }
        } else {
          pendingKills.set(target.id, {
            cause: 'white_werewolf_attack',
            attackerIds: [wwAction.actorId],
          });
        }
      }
    }

    // Serial Killer attack
    const skAction = this.nightActions.find((a) => a.actionType === 'sk_kill');
    if (skAction?.targetId) {
      const target = this.players.get(skAction.targetId);
      if (target && target.alive) {
        if (guardProtectedId === target.id || healedPlayerId === target.id) {
          // Protected or healed
        } else if (bodyguardProtectedId === target.id && bodyguardId) {
          if (healedPlayerId !== bodyguardId) {
            pendingKills.set(bodyguardId, {
              cause: 'bodyguard_sacrifice',
              attackerIds: [skAction.actorId],
            });
          }
        } else {
          pendingKills.set(target.id, {
            cause: 'serial_killer_attack',
            attackerIds: [skAction.actorId],
          });
        }
      }
    }

    // Witch Poison bypasses Guard & Bodyguard
    if (poisonAction?.targetId) {
      const target = this.players.get(poisonAction.targetId);
      if (target && target.alive) {
        pendingKills.set(target.id, {
          cause: 'witch_poison',
          attackerIds: [poisonAction.actorId],
        });
      }
    }

    // 6. Apply deaths & lover death cascade
    const appliedDeaths: Array<{ playerId: string; cause: DeathCause }> = [];
    for (const [victimId, info] of pendingKills.entries()) {
      for (const atkId of info.attackerIds) {
        const atk = this.players.get(atkId);
        if (atk) atk.killsInvolved += 1;
      }
      const killed = this.eliminatePlayer(victimId, info.cause);
      for (const d of killed) {
        appliedDeaths.push(d);
        const dp = this.players.get(d.playerId);
        if (dp) {
          roundSummary.nightDeaths.push({
            playerId: dp.id,
            username: dp.displayName,
            role: dp.role,
            cause: d.cause,
          });
        }
      }
    }

    this.nightStage = null;
    this.tonightWolfVictimId = null;

    // 7. Check Hunter trigger
    const hunterDeath = appliedDeaths.find((d) => {
      const p = this.players.get(d.playerId);
      return p?.role === 'hunter' && this.shouldHunterTrigger(d.cause);
    });

    if (hunterDeath && this.getAlivePlayers().length > 0 && !this.villagePowersDisabled) {
      this.hunterShooterId = hunterDeath.playerId;
      this.hunterContext = 'after_night';
      this.lastNightGuardProtectedId = guardProtectedId;
      this.pendingNightDeathsForDawn = appliedDeaths;
      this.transitionTo('HUNTER_SHOT');
      this.addAnnouncement('warning', 'ann_hunter_triggered', {
        playerName: this.players.get(hunterDeath.playerId)!.displayName,
      });
      return { phase: this.phase, deaths: appliedDeaths };
    }

    this.pendingNightDeathsForDawn = [];
    this.enterDayAnnouncement(appliedDeaths);
    return { phase: this.phase, deaths: appliedDeaths };
  }

  private getBaseFaction(p: InternalMatchPlayer): string {
    if (p.role === 'werewolf' || p.role === 'white_werewolf') return 'werewolf';
    if (p.role === 'serial_killer') return 'serial_killer';
    if (p.role === 'jester') return 'jester';
    return 'village';
  }

  private shouldHunterTrigger(cause: DeathCause): boolean {
    if (cause === 'werewolf_attack' || cause === 'white_werewolf_attack' || cause === 'serial_killer_attack') {
      return this.settings.hunterRules.triggerOnNightDeath;
    }
    if (cause === 'day_vote') return this.settings.hunterRules.triggerOnDayVoteDeath;
    if (cause === 'witch_poison') return this.settings.hunterRules.triggerOnWitchPoison;
    if (cause === 'lover_heartbreak') return this.settings.hunterRules.triggerOnLoverHeartbreak;
    return false;
  }

  private eliminatePlayer(
    playerId: string,
    cause: DeathCause
  ): Array<{ playerId: string; cause: DeathCause }> {
    const p = this.players.get(playerId);
    if (!p || !p.alive) return [];

    p.alive = false;
    p.diedRound = this.round;
    p.deathCause = cause;
    const results: Array<{ playerId: string; cause: DeathCause }> = [{ playerId: p.id, cause }];

    this.addEvent({
      visibility: 'public',
      type: 'PLAYER_ELIMINATED',
      targetId: p.id,
      summaryKey: 'log_player_died',
      params: {
        playerName: p.displayName,
        cause,
        role: this.settings.revealRoleOnDeath ? p.role : 'hidden',
      },
    });

    if (
      p.role === 'elder' &&
      this.settings.elderPunishVillage &&
      (cause === 'day_vote' || cause === 'witch_poison' || cause === 'hunter_shot')
    ) {
      this.villagePowersDisabled = true;
      this.addAnnouncement('warning', 'ann_elder_curse', { playerName: p.displayName });
    }

    if (this.settings.cupidRules.loverDeathCascade && p.loverId) {
      const partner = this.players.get(p.loverId);
      if (partner && partner.alive) {
        const partnerResults = this.eliminatePlayer(partner.id, 'lover_heartbreak');
        results.push(...partnerResults);
      }
    }

    return results;
  }

  private enterDayAnnouncement(
    nightDeaths: Array<{ playerId: string; cause: DeathCause }>
  ): void {
    this.transitionTo('DAY_ANNOUNCEMENT');

    // Reveal Mayor on Day 1 Dawn if alive
    if (this.round === 1) {
      for (const p of this.players.values()) {
        if (p.role === 'mayor' && p.alive && !p.mayorRevealed) {
          p.mayorRevealed = true;
          this.addAnnouncement('info', 'ann_mayor_revealed', { playerName: p.displayName });
        }
      }
    }

    if (nightDeaths.length === 0) {
      this.addAnnouncement('success', 'ann_dawn_peaceful', { round: this.round });
    } else {
      for (const d of nightDeaths) {
        const dp = this.players.get(d.playerId)!;
        this.addAnnouncement('danger', 'ann_dawn_death', {
          playerName: dp.displayName,
          cause: d.cause,
          role: this.settings.revealRoleOnDeath ? dp.role : 'hidden',
        });
      }
    }

    const win = this.evaluateVictory();
    if (win) {
      this.transitionTo('WIN_CHECK');
      this.finishGame(win.winner, win.reasonKey);
    }
  }

  public advanceFromDawn(): void {
    if (this.phase !== 'DAY_ANNOUNCEMENT') {
      throw new Error('Not in DAY_ANNOUNCEMENT phase');
    }
    this.transitionTo('DISCUSSION');
    this.skipDiscussionVoters.clear();
    this.addAnnouncement('info', 'ann_discussion_begins', { round: this.round });
  }

  public toggleSkipDiscussion(userId: string): { ok: boolean; error?: string; majorityReached?: boolean } {
    if (this.phase !== 'DISCUSSION') {
      return { ok: false, error: 'Skip discussion is only available during DISCUSSION.' };
    }
    const p = this.players.get(userId);
    if (!p || !p.alive) {
      return { ok: false, error: 'Only living players can vote to skip discussion.' };
    }
    if (this.skipDiscussionVoters.has(userId)) {
      this.skipDiscussionVoters.delete(userId);
    } else {
      this.skipDiscussionVoters.add(userId);
    }
    const aliveCount = this.getAlivePlayers().length;
    const majorityReached = this.skipDiscussionVoters.size > aliveCount / 2;
    return { ok: true, majorityReached };
  }

  public startVoting(): void {
    if (this.phase !== 'DISCUSSION') {
      throw new Error('Voting can only start from DISCUSSION');
    }
    this.transitionTo('VOTING');
    this.currentVotes.clear();
    this.revoteRound = 0;
    this.revoteCandidateIds = null;
    this.pendingTieForModerator = null;
    this.addAnnouncement('info', 'ann_voting_begins', { round: this.round });
  }

  public castVote(
    voterId: string,
    targetId: string | null
  ): { ok: boolean; error?: string; allVoted?: boolean } {
    if (this.phase !== 'VOTING') {
      return { ok: false, error: 'Voting is only permitted during VOTING phase.' };
    }
    const voter = this.players.get(voterId);
    if (!voter) return { ok: false, error: 'Only active players may vote.' };
    if (!voter.alive) return { ok: false, error: 'Dead players cannot vote.' };

    if (this.currentVotes.has(voterId) && !this.settings.allowVoteChange) {
      return { ok: false, error: 'Vote changes are disabled in this room.' };
    }

    if (targetId === null) {
      if (!this.settings.allowAbstain) {
        return { ok: false, error: 'Abstaining is disabled in this room.' };
      }
    } else {
      const target = this.players.get(targetId);
      if (!target || !target.alive) {
        return { ok: false, error: 'Vote target must be a living player.' };
      }
      if (this.revoteCandidateIds && !this.revoteCandidateIds.includes(targetId)) {
        return { ok: false, error: 'During revote, you may only vote for tied candidates or abstain.' };
      }
    }

    this.currentVotes.set(voterId, targetId);
    const aliveCount = this.getAlivePlayers().length;
    return { ok: true, allVoted: this.currentVotes.size >= aliveCount };
  }

  public getVoteTallies(): VoteTallyEntry[] {
    const map = new Map<string, { targetId: string | null; count: number; voterIds: string[] }>();
    for (const [voterId, targetId] of this.currentVotes.entries()) {
      const voter = this.players.get(voterId);
      if (!voter || !voter.alive) continue;
      const weight = voter.role === 'mayor' && voter.mayorRevealed && !this.villagePowersDisabled ? 2 : 1;
      const key = targetId ?? '__ABSTAIN__';
      const entry = map.get(key) || { targetId, count: 0, voterIds: [] };
      entry.count += weight;
      entry.voterIds.push(voterId);
      map.set(key, entry);
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }

  public resolveVoting(): {
    phase: GamePhase;
    eliminatedId: string | null;
    tiedIds: string[] | null;
  } {
    this.transitionTo('VOTE_RESOLUTION');
    const roundSummary = this.ensureRoundHistory(this.round);

    for (const [voterId, targetId] of this.currentVotes.entries()) {
      const voter = this.players.get(voterId);
      if (!voter || !voter.alive) continue;
      const weight = voter.role === 'mayor' && voter.mayorRevealed && !this.villagePowersDisabled ? 2 : 1;
      voter.votesCast += 1;
      const target = targetId ? this.players.get(targetId) : null;
      this.rawVotes.push({
        round: this.round,
        revoteRound: this.revoteRound,
        voterId,
        targetId,
        weight,
        timestamp: Date.now(),
      });
      roundSummary.votes.push({
        voterId,
        voterName: voter.displayName,
        targetId,
        targetName: target?.displayName ?? null,
        weight,
      });
    }

    const tallies = this.getVoteTallies().filter((t) => t.targetId !== null);
    if (tallies.length === 0) {
      this.addAnnouncement('info', 'ann_vote_no_elimination', {});
      return this.finishVoteOutcome(null);
    }

    const topCount = tallies[0].count;
    const topCandidates = tallies
      .filter((t) => t.count === topCount)
      .map((t) => t.targetId!) as string[];

    if (topCandidates.length > 1) {
      if (this.settings.tieRule === 'revote' && this.revoteRound === 0) {
        this.revoteRound = 1;
        this.revoteCandidateIds = topCandidates;
        this.currentVotes.clear();
        this.transitionTo('VOTING');
        this.addAnnouncement('warning', 'ann_vote_tie_revote', {
          count: topCandidates.length,
        });
        return { phase: this.phase, eliminatedId: null, tiedIds: topCandidates };
      }

      if (this.settings.tieRule === 'host_decides' && this.moderatorId) {
        this.pendingTieForModerator = topCandidates;
        this.addAnnouncement('warning', 'ann_vote_tie_moderator', {});
        return { phase: this.phase, eliminatedId: null, tiedIds: topCandidates };
      }

      this.addAnnouncement('info', 'ann_vote_tie_no_elim', {});
      return this.finishVoteOutcome(null);
    }

    return this.finishVoteOutcome(topCandidates[0]);
  }

  public resolveTieByModerator(
    moderatorId: string,
    targetId: string | null
  ): { ok: boolean; error?: string } {
    if (this.phase !== 'VOTE_RESOLUTION' || !this.pendingTieForModerator) {
      return { ok: false, error: 'No tie pending moderator decision.' };
    }
    if (this.moderatorId !== moderatorId) {
      return { ok: false, error: 'Only the non-playing human moderator can break this tie.' };
    }
    if (targetId !== null && !this.pendingTieForModerator.includes(targetId)) {
      return { ok: false, error: 'Selected target must be one of the tied candidates or null.' };
    }
    this.pendingTieForModerator = null;
    this.finishVoteOutcome(targetId);
    return { ok: true };
  }

  private finishVoteOutcome(eliminatedId: string | null): {
    phase: GamePhase;
    eliminatedId: string | null;
    tiedIds: string[] | null;
  } {
    const roundSummary = this.ensureRoundHistory(this.round);

    if (!eliminatedId) {
      this.transitionTo('WIN_CHECK');
      const win = this.evaluateVictory();
      if (win) {
        this.finishGame(win.winner, win.reasonKey);
      } else {
        this.startNextNight();
      }
      return { phase: this.phase, eliminatedId: null, tiedIds: null };
    }

    const eliminated = this.players.get(eliminatedId)!;
    const deaths = this.eliminatePlayer(eliminatedId, 'day_vote');
    roundSummary.dayElimination = {
      playerId: eliminated.id,
      username: eliminated.displayName,
      role: eliminated.role,
      cause: 'day_vote',
    };
    for (const d of deaths) {
      if (d.playerId !== eliminated.id) {
        const dp = this.players.get(d.playerId);
        if (dp) {
          roundSummary.dayExtraDeaths = roundSummary.dayExtraDeaths || [];
          roundSummary.dayExtraDeaths.push({
            playerId: dp.id,
            username: dp.displayName,
            role: dp.role,
            cause: d.cause,
          });
        }
      }
    }
    this.addAnnouncement('danger', 'ann_day_eliminated', {
      playerName: eliminated.displayName,
      role: this.settings.revealRoleOnDeath ? eliminated.role : 'hidden',
    });

    // Jester instant victory if voted out by the town
    if (eliminated.role === 'jester') {
      this.jesterWinnerId = eliminated.id;
      this.transitionTo('WIN_CHECK');
      this.finishGame('jester', 'win_jester_executed');
      return { phase: this.phase, eliminatedId, tiedIds: null };
    }

    // Hunter shot check
    const hunterDeath = deaths.find((d) => {
      const p = this.players.get(d.playerId);
      return p?.role === 'hunter' && this.shouldHunterTrigger(d.cause);
    });

    if (hunterDeath && this.getAlivePlayers().length > 0 && !this.villagePowersDisabled) {
      this.hunterShooterId = hunterDeath.playerId;
      this.hunterContext = 'after_day';
      this.transitionTo('HUNTER_SHOT');
      this.addAnnouncement('warning', 'ann_hunter_triggered', {
        playerName: this.players.get(hunterDeath.playerId)!.displayName,
      });
      return { phase: this.phase, eliminatedId, tiedIds: null };
    }

    this.transitionTo('WIN_CHECK');
    const win = this.evaluateVictory();
    if (win) {
      this.finishGame(win.winner, win.reasonKey);
    } else {
      this.startNextNight();
    }
    return { phase: this.phase, eliminatedId, tiedIds: null };
  }

  public submitHunterShot(
    shooterId: string,
    targetId: string | null
  ): { ok: boolean; error?: string; phase?: GamePhase } {
    if (this.phase !== 'HUNTER_SHOT' || this.hunterShooterId !== shooterId) {
      return { ok: false, error: 'You do not have an active Hunter shot right now.' };
    }
    const shooter = this.players.get(shooterId)!;
    const roundSummary = this.ensureRoundHistory(this.round);

    let shotDeaths: Array<{ playerId: string; cause: DeathCause }> = [];
    if (targetId !== null) {
      const target = this.players.get(targetId);
      if (!target || !target.alive || target.id === shooterId) {
        return { ok: false, error: 'Hunter shot target must be another living player.' };
      }
      if (
        this.hunterContext === 'after_night' &&
        this.settings.hunterRules.targetCanBeProtected &&
        this.lastNightGuardProtectedId === target.id
      ) {
        this.addAnnouncement('info', 'ann_hunter_target_protected', {
          shooterName: shooter.displayName,
          targetName: target.displayName,
        });
      } else {
        shooter.killsInvolved += 1;
        shotDeaths = this.eliminatePlayer(target.id, 'hunter_shot');
        for (const d of shotDeaths) {
          const dp = this.players.get(d.playerId)!;
          if (this.hunterContext === 'after_night') {
            roundSummary.nightDeaths.push({
              playerId: dp.id,
              username: dp.displayName,
              role: dp.role,
              cause: d.cause,
            });
          } else {
            roundSummary.dayExtraDeaths = roundSummary.dayExtraDeaths || [];
            roundSummary.dayExtraDeaths.push({
              playerId: dp.id,
              username: dp.displayName,
              role: dp.role,
              cause: d.cause,
            });
          }
        }
        this.addAnnouncement('danger', 'ann_hunter_shot_fired', {
          shooterName: shooter.displayName,
          targetName: target.displayName,
          role: this.settings.revealRoleOnDeath ? target.role : 'hidden',
        });
      }
    } else {
      this.addAnnouncement('info', 'ann_hunter_held_fire', {
        shooterName: shooter.displayName,
      });
    }

    const ctx = this.hunterContext;
    const nightDeaths = this.pendingNightDeathsForDawn;
    this.pendingNightDeathsForDawn = [];
    this.hunterShooterId = null;
    this.hunterContext = null;

    if (ctx === 'after_night') {
      this.enterDayAnnouncement([...nightDeaths, ...shotDeaths]);
      return { ok: true, phase: this.phase };
    }

    this.transitionTo('WIN_CHECK');
    const win = this.evaluateVictory();
    if (win) {
      this.finishGame(win.winner, win.reasonKey);
    } else {
      this.startNextNight();
    }
    return { ok: true, phase: this.phase };
  }

  public haveAllAliveVoted(): boolean {
    if (this.phase !== 'VOTING') return false;
    const alive = this.getAlivePlayers();
    return alive.length > 0 && alive.every((p) => this.currentVotes.has(p.id));
  }

  public isSkipDiscussionMajorityReached(): boolean {
    if (this.phase !== 'DISCUSSION') return false;
    const aliveCount = this.getAlivePlayers().length;
    return aliveCount > 0 && this.skipDiscussionVoters.size > aliveCount / 2;
  }

  public handleModeratorLeft(): void {
    this.moderatorId = null;
    if (this.phase === 'VOTE_RESOLUTION' && this.pendingTieForModerator) {
      this.pendingTieForModerator = null;
      this.finishVoteOutcome(null);
    }
  }

  public handleDisconnectForfeit(playerId: string): boolean {
    const p = this.players.get(playerId);
    if (!p || !p.alive || this.phase === 'GAME_FINISHED') return false;
    this.currentVotes.delete(playerId);
    this.skipDiscussionVoters.delete(playerId);
    this.eliminatePlayer(playerId, 'disconnect_forfeit');
    this.addAnnouncement('warning', 'ann_player_forfeit', {
      playerName: p.displayName,
      role: this.settings.revealRoleOnDeath ? p.role : 'hidden',
    });
    const win = this.evaluateVictory();
    if (win) {
      if (this.phase !== 'WIN_CHECK') {
        // Jump safely to terminal state on disconnect forfeit win
        this.phase = 'WIN_CHECK';
      }
      this.finishGame(win.winner, win.reasonKey);
      return true;
    }
    return false;
  }

  public evaluateVictory(): { winner: WinnerTeam; reasonKey: string } | null {
    if (this.jesterWinnerId) {
      return { winner: 'jester', reasonKey: 'win_jester_executed' };
    }

    const alive = this.getAlivePlayers();
    if (alive.length === 0) {
      return { winner: 'draw', reasonKey: 'win_draw_all_dead' };
    }

    // Cross-team Lovers win if only the two linked lovers remain alive
    if (
      this.settings.cupidRules.crossTeamLoversWinCondition &&
      alive.length === 2 &&
      alive[0].loverId === alive[1].id &&
      this.getBaseFaction(alive[0]) !== this.getBaseFaction(alive[1])
    ) {
      return { winner: 'lovers', reasonKey: 'win_lovers_survive' };
    }

    const packWolves = alive.filter((p) => p.role === 'werewolf' || p.role === 'white_werewolf');
    const regularWolves = alive.filter((p) => p.role === 'werewolf');
    const whiteWolf = alive.find((p) => p.role === 'white_werewolf');
    const serialKiller = alive.find((p) => p.role === 'serial_killer');

    // Sole White Werewolf victory
    if (
      whiteWolf &&
      regularWolves.length === 0 &&
      !serialKiller &&
      alive.length <= 2
    ) {
      return { winner: 'white_werewolf', reasonKey: 'win_white_werewolf' };
    }

    // Serial Killer solo victory
    if (serialKiller && packWolves.length === 0 && alive.length <= 2) {
      return { winner: 'serial_killer', reasonKey: 'win_serial_killer' };
    }

    // Village victory: zero Werewolves and zero Serial Killers alive
    if (packWolves.length === 0 && !serialKiller) {
      return { winner: 'village', reasonKey: 'win_village_wolves_eliminated' };
    }

    // Werewolf pack parity victory (only when Serial Killer is eliminated)
    if (!serialKiller && packWolves.length > 0) {
      const nonPackAlive = alive.length - packWolves.length;
      if (packWolves.length >= nonPackAlive) {
        if (whiteWolf && regularWolves.length === 0) {
          return { winner: 'white_werewolf', reasonKey: 'win_white_werewolf' };
        }
        return { winner: 'werewolf', reasonKey: 'win_werewolf_parity' };
      }
    }

    return null;
  }

  private finishGame(winner: WinnerTeam, reasonKey: string): void {
    this.winningTeam = winner;
    this.winReasonKey = reasonKey;
    this.endedAt = Date.now();
    this.transitionTo('GAME_FINISHED');

    this.addAnnouncement('success', reasonKey, { winner });
    this.addEvent({
      visibility: 'public',
      type: 'GAME_FINISHED',
      summaryKey: reasonKey,
      params: { winner, rounds: this.round },
    });
  }

  public didPlayerWin(player: InternalMatchPlayer): boolean {
    if (!this.winningTeam) return false;
    switch (this.winningTeam) {
      case 'village':
        return player.team === 'village';
      case 'werewolf':
        return player.role === 'werewolf';
      case 'white_werewolf':
        return player.role === 'white_werewolf';
      case 'serial_killer':
        return player.role === 'serial_killer';
      case 'jester':
        return player.id === this.jesterWinnerId;
      case 'lovers':
        return Boolean(player.loverId && player.alive);
      case 'draw':
      default:
        return false;
    }
  }

  public buildResultSummary(): GameResultSummary | null {
    if (this.phase !== 'GAME_FINISHED' || !this.winningTeam || !this.endedAt) {
      return null;
    }
    const resultPlayers: GameResultPlayer[] = Array.from(this.players.values()).map((p) => {
      const won = this.didPlayerWin(p);
      return {
        playerId: p.id,
        username: p.username,
        displayName: p.displayName,
        avatarId: p.avatarId,
        role: p.role,
        team: p.team,
        alive: p.alive,
        won,
        diedRound: p.diedRound,
        deathCause: p.deathCause,
        isLover: Boolean(p.loverId),
        killsInvolved: p.killsInvolved,
        votesCast: p.votesCast,
        xpEarned: won ? 120 + this.round * 10 : 45 + this.round * 5,
      };
    });

    return {
      gameId: this.gameId,
      roomCode: this.roomCode,
      mode: this.settings.mode,
      winningTeam: this.winningTeam,
      winReasonKey: this.winReasonKey,
      roundsPlayed: this.round,
      startedAt: this.startedAt,
      endedAt: this.endedAt,
      players: resultPlayers,
      roundHistory: this.roundHistory,
      events: this.events,
    };
  }

  public buildPublicPlayers(): PublicPlayerView[] {
    const tallies = this.phase === 'VOTING' ? this.getVoteTallies() : [];
    const tallyByTarget = new Map<string, number>();
    for (const t of tallies) {
      if (t.targetId) tallyByTarget.set(t.targetId, t.count);
    }

    return Array.from(this.players.values()).map((p) => ({
      id: p.id,
      username: p.username,
      displayName: p.displayName,
      avatarId: p.avatarId,
      seatNumber: p.seatNumber,
      isHost: p.isHost,
      isModerator: p.isModerator,
      isReady: p.isReady,
      connected: p.connected,
      alive: p.alive,
      role:
        this.phase === 'GAME_FINISHED'
          ? p.role
          : !p.alive && this.settings.revealRoleOnDeath
          ? p.role
          : p.mayorRevealed
          ? 'mayor'
          : null,
      diedRound: p.diedRound,
      deathCause: p.deathCause,
      mayorRevealed: p.mayorRevealed,
      voteCount: tallyByTarget.get(p.id) || 0,
      votedForId: null,
      hasSubmittedVote: this.currentVotes.has(p.id),
    }));
  }

  public buildPrivateState(viewerId: string): PrivatePlayerState {
    const isNonPlayingModerator = this.moderatorId === viewerId;
    const player = this.players.get(viewerId);

    if (isNonPlayingModerator) {
      const moderatorRoles: Record<string, RoleId> = {};
      for (const [pid, p] of this.players.entries()) {
        moderatorRoles[pid] = p.role;
      }
      return {
        myRole: null,
        myTeam: null,
        teammateIds: [],
        loverId: null,
        loverName: null,
        seerResults: [],
        witchPotions: null,
        tonightWolfVictimId: null,
        lastGuardTargetId: null,
        lastBodyguardTargetId: null,
        elderLives: null,
        villagePowersDisabled: this.villagePowersDisabled,
        wolfVotes: {},
        myNightActions: [],
        myVote: undefined,
        canActNow: false,
        allowedActions: [],
        validTargetIds: [],
        pendingHunterShot: false,
        moderatorRoles,
      };
    }

    // Spectators or non-participants receive empty private state
    if (!player) {
      return {
        myRole: null,
        myTeam: null,
        teammateIds: [],
        loverId: null,
        loverName: null,
        seerResults: [],
        witchPotions: null,
        tonightWolfVictimId: null,
        lastGuardTargetId: null,
        lastBodyguardTargetId: null,
        elderLives: null,
        villagePowersDisabled: this.villagePowersDisabled,
        wolfVotes: {},
        myNightActions: [],
        myVote: undefined,
        canActNow: false,
        allowedActions: [],
        validTargetIds: [],
        pendingHunterShot: false,
      };
    }

    const isPack = player.role === 'werewolf' || player.role === 'white_werewolf';
    const teammateIds = isPack
      ? Array.from(this.players.values())
          .filter((p) => p.id !== player.id && (p.role === 'werewolf' || p.role === 'white_werewolf'))
          .map((p) => p.id)
      : [];

    const wolfVotes: Record<string, string | null> = {};
    if (isPack && this.phase === 'NIGHT') {
      for (const a of this.nightActions) {
        if (a.actionType === 'werewolf_kill') {
          wolfVotes[a.actorId] = a.targetId;
        }
      }
    }

    const lover =
      player.loverId && this.settings.cupidRules.notifyLoversPrivately
        ? this.players.get(player.loverId)
        : null;

    const { allowedActions, validTargetIds } = this.getAllowedActionsForPlayer(player);
    const myNightActions: SubmittedNightActionView[] = this.nightActions
      .filter((a) => a.actorId === player.id)
      .map((a) => ({
        actionType: a.actionType,
        targetId: a.targetId,
        secondTargetId: a.secondTargetId,
      }));

    return {
      myRole: player.role,
      myTeam: player.team,
      teammateIds,
      loverId: lover?.id ?? null,
      loverName: lover?.displayName ?? null,
      seerResults: player.role === 'seer' ? [...player.seerResults] : [],
      witchPotions:
        player.role === 'witch'
          ? {
              healRemaining: player.witchHealRemaining,
              poisonRemaining: player.witchPoisonRemaining,
            }
          : null,
      tonightWolfVictimId:
        player.role === 'witch' &&
        this.nightStage === 'WITCH_DECISION' &&
        this.settings.witchRules.knowsWolfVictim
          ? this.tonightWolfVictimId
          : null,
      lastGuardTargetId: player.role === 'guard' ? player.lastGuardTargetId : null,
      lastBodyguardTargetId: player.role === 'bodyguard' ? player.lastBodyguardTargetId : null,
      elderLives: player.role === 'elder' ? player.elderLives : null,
      villagePowersDisabled: this.villagePowersDisabled,
      wolfVotes,
      myNightActions,
      myVote: this.currentVotes.has(player.id) ? this.currentVotes.get(player.id) : undefined,
      canActNow:
        (this.phase === 'NIGHT' && allowedActions.length > 0) ||
        (this.phase === 'HUNTER_SHOT' && this.hunterShooterId === player.id),
      allowedActions,
      validTargetIds,
      pendingHunterShot: this.phase === 'HUNTER_SHOT' && this.hunterShooterId === player.id,
    };
  }

  public getPublicEvents(): GameLogEvent[] {
    if (this.phase === 'GAME_FINISHED') {
      return this.events;
    }
    return this.events.filter((e) => e.visibility === 'public');
  }

  public getSkipDiscussionVoterIds(): string[] {
    return Array.from(this.skipDiscussionVoters);
  }

  public hasPendingWitchStage(): boolean {
    if (this.phase !== 'NIGHT' || this.nightStage !== 'PACK_AND_ROLES') return false;
    const witch = this.getAlivePlayers().find((p) => p.role === 'witch');
    return Boolean(
      witch &&
        !this.villagePowersDisabled &&
        this.settings.witchRules.knowsWolfVictim &&
        (witch.witchHealRemaining || witch.witchPoisonRemaining) &&
        this.getLivingPackWolves().length > 0
    );
  }

  public getLoversMap(): Record<string, string | null> {
    const out: Record<string, string | null> = {};
    for (const [id, p] of this.players.entries()) {
      out[id] = p.loverId;
    }
    return out;
  }
}
