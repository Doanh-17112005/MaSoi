import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ALL_ROLE_IDS, ROLE_REGISTRY } from '@shared/roles';
import { QUICK_CHAT_PRESETS, REACTION_EMOJIS } from '@shared/werewolfRules';
import type {
  ChatChannel,
  EmojiReactionPayload,
  Language,
  NightActionType,
  RoleId,
  RoomView,
  TeamId,
} from '@shared/types';
import { wsClient } from '../lib/wsClient';
import { apiFetch } from '../lib/api';
import { soundEngine } from '../lib/audio';
import { getFactionTextClass, getRoleGoalText } from '../lib/roleHelpers';
import { useI18n } from '../i18n/I18nContext';
import {
  formatAnnouncementText,
  formatDeathCause,
  formatNightAction,
  formatPhase,
  formatPublicEvent,
  formatTeam,
} from '../i18n/translations';
import { RoleIconSvg } from '../components/WerewolfArtwork';
import {
  type AbilityEffectKind,
  type ActiveAbilityEffect,
} from '../components/RoleAbilityEffectLayer';
import { RoleRouletteOverlay } from '../components/RoleRouletteOverlay';
import { PhaseTimerRing } from '../components/PhaseTimerRing';
import { TownVillageStage, type VillageStagePlayer } from '../components/TownVillageStage';
import { RulesDrawer } from '../components/RulesDrawer';
import {
  Ban,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Crosshair,
  Crown,
  Eye,
  EyeOff,
  Flag,
  FlaskConical,
  Heart,
  LogOut,
  MessageSquare,
  Moon,
  Pause,
  Play,
  Scale,
  ScrollText,
  Search,
  Send,
  Shield,
  Skull,
  SkipForward,
  Smile,
  Sun,
  Users,
  X,
} from 'lucide-react';

interface GameRoomScreenProps {
  userId: string;
  room: RoomView;
  reactions: EmojiReactionPayload[];
}

export { getFactionTextClass, getRoleGoalText };

export const GameRoomScreen: React.FC<GameRoomScreenProps> = ({ userId, room, reactions }) => {
  const { lang, t } = useI18n();
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [showRole, setShowRole] = useState(true);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [reactionTrayOpen, setReactionTrayOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );

  // Classic Town of Salem HUD window controls
  const [minGraveyard, setMinGraveyard] = useState(false);
  const [minRoleList, setMinRoleList] = useState(false);
  const [minChat, setMinChat] = useState(false);
  const [willOpen, setWillOpen] = useState(false);
  const [willText, setWillText] = useState('');

  const [selectedTarget, setSelectedTarget] = useState<string | null>(null);
  const [selectedSecondTarget, setSelectedSecondTarget] = useState<string | null>(null);
  const [selectedAction, setSelectedAction] = useState<NightActionType | null>(null);

  const [chatTab, setChatTab] = useState<'public' | 'werewolf' | 'dead' | 'log'>('public');
  const [chatText, setChatText] = useState('');
  const [modText, setModText] = useState('');

  // Track most recent public speech per player for overhead Town-of-Salem speech bubbles
  const [speechBubbles, setSpeechBubbles] = useState<Record<string, { text: string; at: number }>>(
    {}
  );

  // Role Roulette, Role Ability VFX & 2D Gallows Execution Walk animation states
  const [rouletteOpen, setRouletteOpen] = useState(false);
  const rouletteShownMatchRef = useRef<string | null>(null);
  const [executingPlayerId, setExecutingPlayerId] = useState<string | null>(null);
  const [executionStage, setExecutionStage] = useState<'walking' | 'drop' | null>(null);
  const [activeAbilityEffect, setActiveAbilityEffect] = useState<ActiveAbilityEffect | null>(null);
  const execTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const abilityTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevPhaseRef = useRef<string>(room.phase);
  const prevAliveIdsRef = useRef<Set<string>>(
    new Set(room.players.filter((p) => p.alive).map((p) => p.id))
  );
  const prevMayorRevealedRef = useRef<Set<string>>(
    new Set(room.players.filter((p) => p.mayorRevealed).map((p) => p.id))
  );
  const prevHunterShotIdsRef = useRef<Set<string>>(
    new Set(
      room.players.filter((p) => !p.alive && p.deathCause === 'hunter_shot').map((p) => p.id)
    )
  );
  const prevSeerResultCountRef = useRef<number>(room.privateState.seerResults.length);
  const prevElderLivesRef = useRef<number | null>(room.privateState.elderLives);
  const prevBgSacrificeIdsRef = useRef<Set<string>>(
    new Set(
      room.players
        .filter((p) => !p.alive && p.deathCause === 'bodyguard_sacrifice')
        .map((p) => p.id)
    )
  );
  const prevLoverIdRef = useRef<string | null>(room.privateState.loverId);
  const prevJesterExecIdsRef = useRef<Set<string>>(
    new Set(
      room.players
        .filter((p) => !p.alive && p.deathCause === 'day_vote' && p.role === 'jester')
        .map((p) => p.id)
    )
  );
  const hunterLocalFiredRef = useRef<string | null>(null);
  const dismissRoulette = useCallback(() => setRouletteOpen(false), []);

  const triggerAbilityEffect = useCallback(
    (
      kind: AbilityEffectKind,
      targetId: string,
      secondTargetId?: string | null,
      auraHint?: 'good' | 'evil'
    ) => {
      if (abilityTimerRef.current) {
        clearTimeout(abilityTimerRef.current);
      }
      const targetName = room.players.find((p) => p.id === targetId)?.displayName;
      const secondTargetName = secondTargetId
        ? room.players.find((p) => p.id === secondTargetId)?.displayName
        : undefined;
      soundEngine.playAbilitySound(kind);
      setActiveAbilityEffect({
        id: Date.now() + Math.floor(Math.random() * 1000),
        kind,
        targetId,
        secondTargetId: secondTargetId ?? null,
        targetName,
        secondTargetName,
        auraHint,
      });
      abilityTimerRef.current = setTimeout(() => {
        abilityTimerRef.current = null;
        setActiveAbilityEffect(null);
      }, 1750);
    },
    [room.players]
  );

  useEffect(() => {
    return () => {
      execTimersRef.current.forEach((id) => clearTimeout(id));
      execTimersRef.current = [];
      if (abilityTimerRef.current) {
        clearTimeout(abilityTimerRef.current);
        abilityTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!willOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setWillOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [willOpen]);

  useEffect(() => {
    const latestPublic = room.chatMessages.filter((m) => m.channel === 'public').slice(-1)[0];
    if (!latestPublic) return;
    setSpeechBubbles((prev) => ({
      ...prev,
      [latestPublic.senderId]: { text: latestPublic.text, at: latestPublic.createdAt },
    }));
    const id = setTimeout(() => {
      setSpeechBubbles((prev) => {
        const cur = prev[latestPublic.senderId];
        if (!cur || cur.at !== latestPublic.createdAt) return prev;
        const next = { ...prev };
        delete next[latestPublic.senderId];
        return next;
      });
    }, 5000);
    return () => clearTimeout(id);
  }, [room.chatMessages.length]);

  const ps = room.privateState;
  const me = room.players.find((p) => p.id === userId);
  const isMod = room.moderatorId === userId;
  const isWerewolf = ps.myRole === 'werewolf' || ps.myRole === 'white_werewolf';
  const isDeadPlayer = Boolean(me && !me.alive);

  useEffect(() => {
    const tick = () => {
      if (!room.phaseEndsAt) {
        setSecondsLeft(0);
      } else {
        setSecondsLeft(Math.max(0, Math.ceil((room.phaseEndsAt - Date.now()) / 1000)));
      }
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [room.phaseEndsAt]);

  useEffect(() => {
    setSelectedTarget(null);
    setSelectedSecondTarget(null);
    const submittedSet = new Set(ps.myNightActions.map((a) => a.actionType));
    const nextAction =
      ps.allowedActions.find((a) => !submittedSet.has(a)) ?? ps.allowedActions[0] ?? null;
    setSelectedAction(nextAction);
  }, [room.phase, room.nightStage, room.round, ps.allowedActions.join(','), ps.myNightActions.length]);

  const roleDef = ps.myRole ? ROLE_REGISTRY[ps.myRole] : null;
  const isNight = room.phase === 'NIGHT' || room.phase === 'ROLE_ASSIGNMENT';

  useEffect(() => {
    if (room.phase === 'LOBBY' || room.phase === 'GAME_FINISHED' || room.round === 0) {
      rouletteShownMatchRef.current = null;
    }
    if (
      room.phase === 'ROLE_ASSIGNMENT' &&
      room.round === 1 &&
      !room.isSpectator &&
      !isMod &&
      ps.myRole
    ) {
      const matchKey = `${room.code}:${room.round}`;
      if (rouletteShownMatchRef.current !== matchKey) {
        rouletteShownMatchRef.current = matchKey;
        setRouletteOpen(true);
      }
    } else if (room.phase !== 'ROLE_ASSIGNMENT') {
      setRouletteOpen(false);
    }
  }, [room.phase, room.round, room.code, room.isSpectator, isMod, ps.myRole]);

  useEffect(() => {
    const prevPhase = prevPhaseRef.current;
    const prevAlive = prevAliveIdsRef.current;

    if (prevPhase === 'VOTING' && room.phase !== 'VOTING') {
      const victim =
        room.players.find(
          (p) => prevAlive.has(p.id) && !p.alive && p.deathCause === 'day_vote'
        ) || room.players.find((p) => prevAlive.has(p.id) && !p.alive);

      if (victim) {
        execTimersRef.current.forEach((id) => clearTimeout(id));
        setExecutingPlayerId(victim.id);
        setExecutionStage('walking');

        const dropTimer = setTimeout(() => {
          setExecutionStage('drop');
          soundEngine.playExecutionDrop();
        }, 1350);

        const endTimer = setTimeout(() => {
          setExecutingPlayerId(null);
          setExecutionStage(null);
          execTimersRef.current = [];
        }, 2200);

        execTimersRef.current = [dropTimer, endTimer];
      }
    }

    prevPhaseRef.current = room.phase;
    prevAliveIdsRef.current = new Set(room.players.filter((p) => p.alive).map((p) => p.id));
  }, [room.phase, room.players]);

  useEffect(() => {
    if (room.phase === 'LOBBY' || room.round === 0) {
      prevMayorRevealedRef.current = new Set();
      prevHunterShotIdsRef.current = new Set();
      prevBgSacrificeIdsRef.current = new Set();
      prevJesterExecIdsRef.current = new Set();
      prevSeerResultCountRef.current = 0;
      prevElderLivesRef.current = null;
      prevLoverIdRef.current = null;
      hunterLocalFiredRef.current = null;
      return;
    }

    const newMayor = room.players.find(
      (p) => p.mayorRevealed && !prevMayorRevealedRef.current.has(p.id)
    );
    if (newMayor) {
      triggerAbilityEffect('mayor_reveal', newMayor.id);
    }
    prevMayorRevealedRef.current = new Set(
      room.players.filter((p) => p.mayorRevealed).map((p) => p.id)
    );

    const newHunterVictim = room.players.find(
      (p) => !p.alive && p.deathCause === 'hunter_shot' && !prevHunterShotIdsRef.current.has(p.id)
    );
    if (newHunterVictim) {
      if (hunterLocalFiredRef.current === newHunterVictim.id) {
        hunterLocalFiredRef.current = null;
      } else {
        triggerAbilityEffect('hunter_shot', newHunterVictim.id);
      }
    }
    prevHunterShotIdsRef.current = new Set(
      room.players.filter((p) => !p.alive && p.deathCause === 'hunter_shot').map((p) => p.id)
    );

    const newBgVictim = room.players.find(
      (p) =>
        !p.alive &&
        p.deathCause === 'bodyguard_sacrifice' &&
        !prevBgSacrificeIdsRef.current.has(p.id)
    );
    if (newBgVictim) {
      triggerAbilityEffect('bodyguard_protect', newBgVictim.id);
    }
    prevBgSacrificeIdsRef.current = new Set(
      room.players
        .filter((p) => !p.alive && p.deathCause === 'bodyguard_sacrifice')
        .map((p) => p.id)
    );

    const newJesterExec = room.players.find(
      (p) =>
        !p.alive &&
        p.deathCause === 'day_vote' &&
        p.role === 'jester' &&
        !prevJesterExecIdsRef.current.has(p.id)
    );
    if (newJesterExec) {
      triggerAbilityEffect('jester_triumph', newJesterExec.id);
    }
    prevJesterExecIdsRef.current = new Set(
      room.players
        .filter((p) => !p.alive && p.deathCause === 'day_vote' && p.role === 'jester')
        .map((p) => p.id)
    );
  }, [room.players, room.phase, room.round, triggerAbilityEffect]);

  // Seer result flash, Elder 2nd life trigger, and Lover link alert
  useEffect(() => {
    if (ps.seerResults.length > prevSeerResultCountRef.current) {
      const latest = ps.seerResults[ps.seerResults.length - 1];
      if (latest) {
        const isEvil = /evil|werewolf|killer|ác|sói|sát nhân/i.test(latest.resultValue);
        triggerAbilityEffect('seer_investigate', latest.targetId, null, isEvil ? 'evil' : 'good');
      }
    }
    prevSeerResultCountRef.current = ps.seerResults.length;

    if (prevElderLivesRef.current === 2 && ps.elderLives === 1) {
      triggerAbilityEffect('elder_survive', userId);
    }
    prevElderLivesRef.current = ps.elderLives;

    if (!prevLoverIdRef.current && ps.loverId && ps.myRole !== 'cupid') {
      triggerAbilityEffect('cupid_link', userId, ps.loverId);
    }
    prevLoverIdRef.current = ps.loverId;
  }, [ps.seerResults, ps.elderLives, ps.loverId, ps.myRole, userId, triggerAbilityEffect]);

  // Auto-switch living Werewolves to pack chat at Night, back to public chat at Discussion
  const prevChatPhaseRef = useRef<string>(room.phase);
  useEffect(() => {
    const prev = prevChatPhaseRef.current;
    if (prev !== room.phase) {
      if (room.phase === 'NIGHT' && isWerewolf && Boolean(me?.alive) && !room.isSpectator) {
        setChatTab('werewolf');
      } else if (room.phase === 'DISCUSSION' && Boolean(me?.alive) && !room.isSpectator) {
        setChatTab('public');
      }
      prevChatPhaseRef.current = room.phase;
    }
  }, [room.phase, isWerewolf, me?.alive, room.isSpectator]);

  const totalPhaseSeconds = useMemo(() => {
    switch (room.phase) {
      case 'ROLE_ASSIGNMENT':
        return Math.max(1, room.settings.roleRevealSeconds || 6);
      case 'NIGHT':
        return Math.max(1, room.settings.nightDurationSeconds || 30);
      case 'DAY_ANNOUNCEMENT':
        return Math.max(1, room.settings.dawnSeconds || 5);
      case 'DISCUSSION':
        return Math.max(1, room.settings.discussionDurationSeconds || 45);
      case 'VOTING':
        return Math.max(1, room.settings.votingDurationSeconds || 30);
      case 'HUNTER_SHOT':
        return Math.max(1, room.settings.hunterShotSeconds || 15);
      default:
        return 0;
    }
  }, [room.phase, room.settings]);

  const isUrgentTimer =
    totalPhaseSeconds > 0 && secondsLeft > 0 && secondsLeft <= 10 && !room.paused;
  const timerProgressPct =
    totalPhaseSeconds > 0
      ? Math.max(0, Math.min(100, (secondsLeft / totalPhaseSeconds) * 100))
      : 0;

  const rosterSlots = useMemo(() => {
    const revealedDeadByRole = new Map<RoleId, number>();
    for (const p of room.players) {
      if (!p.alive && p.role) {
        revealedDeadByRole.set(p.role, (revealedDeadByRole.get(p.role) || 0) + 1);
      }
    }
    const slots: Array<{ key: string; roleId: RoleId; eliminated: boolean }> = [];
    for (const rid of ALL_ROLE_IDS) {
      const count = Number(room.settings.roleComposition[rid] || 0);
      if (count <= 0) continue;
      const deadCount = revealedDeadByRole.get(rid) || 0;
      for (let i = 0; i < count; i++) {
        slots.push({
          key: `${rid}-${i}`,
          roleId: rid,
          eliminated: i >= count - deadCount,
        });
      }
    }
    return slots;
  }, [room.settings.roleComposition, room.players]);

  const graveyardPlayers = useMemo(() => room.players.filter((p) => !p.alive), [room.players]);

  const stagePlayers: VillageStagePlayer[] = useMemo(() => {
    return room.players.map((p) => {
      const revealedRole =
        p.role || (isMod && ps.moderatorRoles ? ps.moderatorRoles[p.id] : null);
      const isTeammate = ps.teammateIds.includes(p.id);
      const isLover = ps.loverId === p.id;
      const isSelf = p.id === userId;
      const recentReaction = reactions.find((r) => r.targetId === p.id || r.senderId === p.id);

      const badgeRole: RoleId | null = revealedRole
        ? revealedRole
        : isSelf && showRole && ps.myRole
        ? ps.myRole
        : isTeammate && ps.myRole
        ? 'werewolf'
        : null;

      let actionButtonTestId: string | undefined;
      let onActionClick: (() => void) | undefined;
      let isSelected = false;

      if (room.phase === 'VOTING' && me?.alive && !room.isSpectator) {
        const canVoteTarget =
          p.alive && (!room.revoteCandidateIds || room.revoteCandidateIds.includes(p.id));
        if (canVoteTarget) {
          actionButtonTestId = `vote-${p.username}`;
          onActionClick = () => {
            triggerAbilityEffect('villager_vote', p.id);
            wsClient.send({ type: 'CAST_VOTE', targetId: p.id });
          };
          isSelected = ps.myVote === p.id;
        }
      } else if (room.phase === 'HUNTER_SHOT' && ps.pendingHunterShot) {
        if (p.alive && p.id !== userId) {
          actionButtonTestId = `hunter-shoot-${p.username}`;
          onActionClick = () => {
            hunterLocalFiredRef.current = p.id;
            triggerAbilityEffect('hunter_shot', p.id);
            wsClient.send({ type: 'HUNTER_SHOOT', targetId: p.id });
          };
        }
      } else if (
        room.phase === 'NIGHT' &&
        ps.canActNow &&
        ps.myRole !== 'witch' &&
        selectedAction &&
        selectedAction !== 'skip'
      ) {
        const validForAction =
          selectedAction === 'white_wolf_kill'
            ? p.alive && ps.teammateIds.includes(p.id)
            : ps.validTargetIds.includes(p.id);
        if (validForAction) {
          actionButtonTestId = `target-${p.username}`;
          isSelected = selectedTarget === p.id || selectedSecondTarget === p.id;
          onActionClick = () => {
            if (selectedAction === 'cupid_link') {
              if (selectedTarget === p.id) setSelectedTarget(null);
              else if (selectedSecondTarget === p.id) setSelectedSecondTarget(null);
              else if (!selectedTarget) setSelectedTarget(p.id);
              else setSelectedSecondTarget(p.id);
            } else {
              setSelectedTarget(p.id);
            }
          };
        }
      }

      return {
        id: p.id,
        seatNumber: p.seatNumber,
        username: p.username,
        displayName: p.displayName,
        avatarId: p.avatarId,
        alive: p.alive,
        connected: p.connected,
        mayorRevealed: p.mayorRevealed,
        isSelf,
        isTeammate,
        isLover,
        revealedRole,
        badgeRole,
        voteCount: p.voteCount,
        hasSubmittedVote: p.hasSubmittedVote,
        actionButtonTestId,
        onActionClick,
        isSelected,
        speechText: !isNight && p.alive ? speechBubbles[p.id]?.text : undefined,
        reactionEmoji: recentReaction?.emoji,
      };
    });
  }, [
    room.players,
    room.phase,
    room.isSpectator,
    room.revoteCandidateIds,
    ps,
    userId,
    isMod,
    showRole,
    me?.alive,
    selectedAction,
    selectedTarget,
    selectedSecondTarget,
    reactions,
    speechBubbles,
    isNight,
    triggerAbilityEffect,
  ]);

  const handleSubmitNightAction = () => {
    if (!selectedAction) return;
    if (selectedAction !== 'skip' && selectedTarget) {
      const effectKind: AbilityEffectKind =
        selectedAction === 'white_wolf_kill'
          ? 'white_werewolf_kill'
          : (selectedAction as AbilityEffectKind);
      triggerAbilityEffect(effectKind, selectedTarget, selectedSecondTarget);
    }
    wsClient.send({
      type: 'SUBMIT_NIGHT_ACTION',
      actionType: selectedAction,
      targetId: selectedTarget,
      secondTargetId: selectedSecondTarget,
    });
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim() || chatTab === 'log') return;
    wsClient.send({
      type: 'SEND_CHAT',
      channel: chatTab as ChatChannel,
      text: chatText,
    });
    setChatText('');
  };

  const handleReport = async (username: string) => {
    await apiFetch('/social/report', {
      method: 'POST',
      body: JSON.stringify({
        username,
        roomCode: room.code,
        reason: 'In-game misconduct report',
      }),
    }).catch(() => {});
  };

  const handleBlock = async (username: string) => {
    await apiFetch('/social/block', {
      method: 'POST',
      body: JSON.stringify({ username }),
    }).catch(() => {});
  };

  const canWriteInTab =
    (chatTab === 'public' &&
      !room.isSpectator &&
      (isMod || (Boolean(me?.alive) && !isNight))) ||
    (chatTab === 'werewolf' && !room.isSpectator && isWerewolf && Boolean(me?.alive) && room.phase === 'NIGHT') ||
    (chatTab === 'dead' && !room.isSpectator && isDeadPlayer && room.settings.allowDeadChat);

  const wolfVictimName = ps.tonightWolfVictimId
    ? room.players.find((p) => p.id === ps.tonightWolfVictimId)?.displayName
    : null;

  const hasAttributes = Boolean(
    ps.teammateIds.length > 0 ||
      ps.loverName ||
      ps.elderLives !== null ||
      ps.witchPotions ||
      ps.seerResults.length > 0
  );

  const PlaquePhaseIcon =
    room.phase === 'HUNTER_SHOT'
      ? Crosshair
      : room.phase === 'VOTING'
      ? Scale
      : isNight
      ? Moon
      : Sun;

  const aliveCount = room.players.filter((p) => p.alive).length;
  const effectiveTeam = ps.myTeam || roleDef?.team || 'village';
  const roleCardAccent = !roleDef
    ? {
        border: 'rgba(234, 179, 8, 0.35)',
        glow: 'rgba(124, 58, 237, 0.14)',
        pill: 'bg-slate-800/80 border-slate-600/40 text-slate-200',
      }
    : roleDef.id === 'serial_killer'
    ? {
        border: 'rgba(96, 165, 250, 0.55)',
        glow: 'rgba(37, 99, 235, 0.22)',
        pill: 'bg-sky-500/15 border-sky-400/40 text-sky-200',
      }
    : roleDef.id === 'jester'
    ? {
        border: 'rgba(232, 121, 249, 0.55)',
        glow: 'rgba(192, 38, 211, 0.2)',
        pill: 'bg-fuchsia-500/15 border-fuchsia-400/40 text-fuchsia-200',
      }
    : effectiveTeam === 'werewolf'
    ? {
        border: 'rgba(248, 113, 113, 0.58)',
        glow: 'rgba(220, 38, 38, 0.22)',
        pill: 'bg-rose-500/15 border-rose-400/40 text-rose-200',
      }
    : effectiveTeam === 'lovers'
    ? {
        border: 'rgba(244, 114, 182, 0.58)',
        glow: 'rgba(219, 39, 119, 0.2)',
        pill: 'bg-pink-500/15 border-pink-400/40 text-pink-200',
      }
    : {
        border: 'rgba(240, 185, 64, 0.5)',
        glow: 'rgba(16, 185, 129, 0.16)',
        pill: 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200',
      };

  const intelCollapsed = minGraveyard && minRoleList;

  return (
    <div className="relative flex-1 w-full min-h-screen md:h-screen flex flex-col gap-2 p-2 md:p-0 overflow-x-hidden md:overflow-hidden">
      <RulesDrawer open={rulesOpen} onClose={() => setRulesOpen(false)} />

      {/* 1. FULL-BLEED ANIMATED VILLAGE MAP */}
      <div className="order-2 md:order-none md:absolute md:inset-0 z-0 h-[360px] sm:h-[430px] md:h-full w-full">
        <TownVillageStage
          players={stagePlayers}
          isNight={isNight}
          phase={room.phase}
          showVoteStats={room.phase === 'VOTING'}
          insetHud={isDesktop}
          executingPlayerId={executingPlayerId}
          executionStage={executionStage}
          abilityEffect={activeAbilityEffect}
        />
      </div>

      {ps.myRole && (
        <RoleRouletteOverlay
          open={rouletteOpen && room.phase === 'ROLE_ASSIGNMENT'}
          myRole={ps.myRole}
          poolRoles={rosterSlots.map((s) => s.roleId)}
          teamOverride={ps.myTeam || undefined}
          onDismiss={dismissRoulette}
        />
      )}

      {/* 2. TOP-LEFT TACTICAL INTEL RAIL */}
      <div className="order-1 md:order-none md:absolute md:top-3 md:left-3 md:w-[238px] lg:w-[288px] xl:w-[308px] z-20 space-y-2 relative">
        {/* Identity Bar + Utility Buttons */}
        <div className="flex items-center gap-1.5">
          <div className="flex-1 min-w-0 hud-surface px-3 py-1.5 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-50 truncate">
              {me?.displayName || room.name}
            </span>
            <span
              className="font-retro text-[10px] px-1.5 py-0.5 rounded-md bg-violet-500/20 border border-violet-400/35 text-amber-300 shrink-0 tabular-nums"
              data-testid="room-code-badge"
            >
              {room.code}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setWillOpen((v) => !v)}
            title={lang === 'vi' ? 'Di chúc / Ghi chú cá nhân' : 'Last Will / Notes'}
            aria-label={lang === 'vi' ? 'Di chúc / Ghi chú' : 'Notes'}
            className={`hud-icon-btn shrink-0 ${willOpen ? 'border-amber-400/70 text-amber-300' : ''}`}
          >
            <ScrollText className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            aria-label={t('rulesBtn')}
            title={t('rulesBtn')}
            className="hud-icon-btn shrink-0"
          >
            <BookOpen className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => wsClient.send({ type: 'LEAVE_ROOM' })}
            title={t('leaveRoomBtn')}
            aria-label={t('leaveRoomBtn')}
            className="hud-icon-btn shrink-0 text-rose-300 hover:text-rose-200 hover:border-rose-400/50"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        {/* Last Will / Notes Absolute Popup (never div.fixed so RulesDrawer selector stays unique) */}
        {willOpen && (
          <div className="absolute top-11 left-0 right-0 z-40 hud-surface-gold p-3 space-y-2">
            <div className="flex items-center justify-between border-b border-slate-500/20 pb-1.5">
              <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                <ScrollText className="w-3.5 h-3.5" />
                {lang === 'vi' ? 'Di chúc & ghi chú' : 'Last will & notes'}
              </span>
              <button
                type="button"
                onClick={() => setWillOpen(false)}
                className="hud-mini-toggle"
                aria-label="Close Notes"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
            <textarea
              rows={4}
              value={willText}
              onChange={(e) => setWillText(e.target.value)}
              placeholder={
                lang === 'vi'
                  ? 'Ghi chú nghi phạm hoặc kết quả soi đêm của bạn...'
                  : 'Record leads, seer checks, or suspects...'
              }
              className="salem-input w-full p-2.5 rounded-lg text-[11px] leading-relaxed"
            />
          </div>
        )}

        {/* Unified Compact Intel Card: Alive Counter + Graveyard & Role List */}
        <div className="hud-surface overflow-hidden">
          <div className="px-3 py-1.5 border-b border-slate-500/15 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-200">
              <Users className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>
                {lang === 'vi' ? 'Còn sống' : 'Alive'}{' '}
                <strong className="font-retro text-emerald-300 tabular-nums">
                  {aliveCount}/{room.players.length}
                </strong>
              </span>
              {room.round > 0 && (
                <span className="text-[10px] font-retro px-1.5 py-0.2 rounded bg-slate-800/80 border border-slate-600/35 text-amber-300 tabular-nums">
                  {lang === 'vi' ? `V${room.round}` : `R${room.round}`}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                const next = !intelCollapsed;
                setMinGraveyard(next);
                setMinRoleList(next);
              }}
              className="hud-mini-toggle"
              aria-label={intelCollapsed ? 'Expand intel' : 'Collapse intel'}
              title={intelCollapsed ? (lang === 'vi' ? 'Mở rộng' : 'Expand') : lang === 'vi' ? 'Thu gọn' : 'Collapse'}
            >
              {intelCollapsed ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
            </button>
          </div>

          {!intelCollapsed && (
            <div className="grid grid-cols-2 divide-x divide-slate-500/15">
              {/* Graveyard */}
              <div className="p-2 flex flex-col max-h-[192px] lg:max-h-[244px]">
                <div className="flex items-center justify-between mb-1.5 px-1">
                  <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                    <Skull className="w-3 h-3 text-rose-400/80" />
                    {lang === 'vi' ? 'Nghĩa trang' : 'Graveyard'}
                  </span>
                  {graveyardPlayers.length > 0 && (
                    <span className="text-[10px] font-retro text-rose-300 tabular-nums">
                      {graveyardPlayers.length}
                    </span>
                  )}
                </div>
                <div className="flex-1 overflow-y-auto hud-scroll space-y-1 pr-0.5 text-[11px]">
                  {graveyardPlayers.length === 0 ? (
                    <div className="text-slate-500 italic text-center py-4 text-[10px]">
                      {lang === 'vi' ? 'Chưa có ai mất' : 'No deaths yet'}
                    </div>
                  ) : (
                    graveyardPlayers.map((gp) => (
                      <div
                        key={gp.id}
                        className="px-1.5 py-1 rounded-lg bg-slate-950/60 border border-slate-700/35 leading-tight"
                      >
                        <div className="font-semibold text-slate-100 truncate">
                          {gp.seatNumber}. {gp.displayName}
                        </div>
                        <div
                          className={`text-[10px] truncate flex items-center gap-1 mt-0.5 ${
                            gp.role ? getFactionTextClass(gp.role) : 'text-rose-300 font-semibold'
                          }`}
                        >
                          {gp.role && <RoleIconSvg roleId={gp.role} className="w-3 h-3 shrink-0" />}
                          <span className="truncate">
                            {gp.role
                              ? ROLE_REGISTRY[gp.role].name[lang]
                              : formatDeathCause(gp.deathCause, lang)}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Role List */}
              <div className="p-2 flex flex-col max-h-[192px] lg:max-h-[244px]">
                <div className="flex items-center justify-between mb-1.5 px-1">
                  <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                    <Shield className="w-3 h-3 text-violet-300/80" />
                    {lang === 'vi' ? 'Danh sách vai' : 'Role list'}
                  </span>
                  <span className="text-[10px] font-retro text-slate-400 tabular-nums">
                    {rosterSlots.length}
                  </span>
                </div>
                <div className="flex-1 overflow-y-auto hud-scroll space-y-1 pr-0.5 text-[11px]">
                  {rosterSlots.map((slot) => (
                    <div
                      key={slot.key}
                      className={`flex items-center gap-1.5 px-1 py-0.5 rounded-md truncate ${
                        slot.eliminated
                          ? 'line-through opacity-60 bg-slate-950/35'
                          : 'bg-slate-900/40'
                      } ${getFactionTextClass(slot.roleId)}`}
                    >
                      <RoleIconSvg roleId={slot.roleId} className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate font-medium">
                        {ROLE_REGISTRY[slot.roleId].name[lang]}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 3. TOP-RIGHT FACTION-TINTED TAROT ROLE CARD */}
      <div
        className="order-4 md:order-none md:absolute md:top-3 md:right-3 md:w-[218px] lg:w-[252px] xl:w-[268px] z-20 rounded-2xl p-3 backdrop-blur-xl transition-colors"
        style={{
          background: `radial-gradient(circle at 50% 0%, ${roleCardAccent.glow}, rgba(9, 13, 25, 0.92) 72%)`,
          border: `1.5px solid ${roleCardAccent.border}`,
          boxShadow:
            'inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 18px 40px -14px rgba(0, 0, 0, 0.92)',
        }}
        data-testid="private-role-card"
      >
        <div className="flex flex-col text-xs space-y-2.5">
          {room.isSpectator ? (
            <div className="text-slate-100 font-semibold flex items-center gap-2 py-2">
              <Eye className="w-4 h-4 text-sky-300 shrink-0" />
              <span>{t('spectatorNotice')}</span>
            </div>
          ) : isMod ? (
            <div className="text-fuchsia-200 font-semibold flex items-center gap-2 py-2">
              <Crown className="w-4 h-4 text-fuchsia-300 shrink-0" />
              <span>{t('moderatorNotice')}</span>
            </div>
          ) : (
            <>
              {/* Header: Pixel Emblem + Role Name + Hide/Show */}
              <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-500/20">
                {showRole && roleDef ? (
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-slate-950/90 border border-amber-400/40 flex items-center justify-center shrink-0 shadow-inner">
                      <RoleIconSvg roleId={roleDef.id} className="w-6 h-6" />
                    </div>
                    <div className="min-w-0">
                      <div
                        className="font-chronicle font-black text-base leading-tight text-slate-50 truncate"
                        data-testid="my-role-name"
                        data-role={roleDef.id}
                      >
                        {roleDef.name[lang]}
                      </div>
                      <span
                        className={`inline-block mt-0.5 px-1.5 py-0.2 rounded-md border text-[10px] font-semibold ${roleCardAccent.pill}`}
                      >
                        {formatTeam(effectiveTeam, lang)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <span className="font-chronicle font-bold text-sm text-amber-300 truncate pt-1">
                    {t('yourRoleCard')}
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => setShowRole(!showRole)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900/90 border border-slate-600/45 text-slate-200 text-[10px] font-semibold hover:border-amber-300/60 hover:text-white shrink-0 transition"
                >
                  {showRole ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  {showRole ? t('hideRole') : t('peekRole')}
                </button>
              </div>

              {showRole && roleDef ? (
                <div className="space-y-2 text-[11px] leading-relaxed">
                  <p className="text-slate-200">{roleDef.abilitySummary[lang]}</p>

                  {hasAttributes && (
                    <div className="p-2 rounded-xl bg-slate-950/65 border border-slate-700/45 space-y-1">
                      <div className="text-[10px] font-bold text-amber-300">
                        {lang === 'vi' ? 'Thông tin mật' : 'Secret intel'}
                      </div>
                      {ps.teammateIds.length > 0 && (
                        <div className="text-rose-300 font-semibold flex items-center gap-1.5">
                          <RoleIconSvg roleId="werewolf" className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">
                            {ps.teammateIds
                              .map((tid) => room.players.find((p) => p.id === tid)?.displayName)
                              .filter(Boolean)
                              .join(', ')}
                          </span>
                        </div>
                      )}
                      {ps.loverName && (
                        <div className="text-pink-300 font-semibold flex items-center gap-1.5">
                          <Heart className="w-3 h-3 shrink-0 fill-current" />
                          <span className="truncate">{ps.loverName}</span>
                        </div>
                      )}
                      {ps.elderLives !== null && (
                        <div className="text-amber-200 font-semibold">
                          {t('elderLivesLabel')}:{' '}
                          <span className="font-retro tabular-nums">{ps.elderLives}</span>
                        </div>
                      )}
                      {ps.witchPotions && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          <span
                            className={`px-1.5 py-0.5 rounded-md border font-semibold inline-flex items-center gap-1 text-[10px] ${
                              ps.witchPotions.healRemaining
                                ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200'
                                : 'bg-slate-900/60 border-slate-700/40 text-slate-500 line-through'
                            }`}
                          >
                            <FlaskConical className="w-2.5 h-2.5" />
                            {ps.witchPotions.healRemaining ? t('available') : t('spent')}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded-md border font-semibold inline-flex items-center gap-1 text-[10px] ${
                              ps.witchPotions.poisonRemaining
                                ? 'bg-violet-500/15 border-violet-400/45 text-violet-200'
                                : 'bg-slate-900/60 border-slate-700/40 text-slate-500 line-through'
                            }`}
                          >
                            <Skull className="w-2.5 h-2.5" />
                            {ps.witchPotions.poisonRemaining ? t('available') : t('spent')}
                          </span>
                        </div>
                      )}
                      {ps.seerResults.slice(-2).map((sr, i) => (
                        <div key={i} className="text-sky-300 font-semibold flex items-center gap-1.5">
                          <Search className="w-3 h-3 shrink-0" />
                          <span className="truncate">
                            {sr.targetName} → {sr.resultValue}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="pt-2 border-t border-amber-400/20 text-[11px] leading-snug text-slate-300">
                    <span className="font-bold text-amber-300">
                      {lang === 'vi' ? 'Mục tiêu: ' : 'Goal: '}
                    </span>
                    {getRoleGoalText(roleDef.id, effectiveTeam, lang)}
                  </div>
                </div>
              ) : (
                <div className="hud-tarot-back py-7 rounded-xl border border-amber-400/30 flex flex-col items-center justify-center gap-2 text-center">
                  <div className="w-10 h-10 rounded-full border border-amber-400/55 bg-slate-950/90 flex items-center justify-center">
                    <Moon className="w-4 h-4 text-amber-300" />
                  </div>
                  <span className="text-[11px] font-medium text-slate-300">
                    {lang === 'vi' ? 'Thẻ bài đang úp bí mật' : 'Card hidden face down'}
                  </span>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* 4. BOTTOM-CENTER ARCANA COMMAND DOCK + RADIAL TIMER RING */}
      <div
        className="order-3 md:order-none md:absolute md:bottom-3 md:left-[284px] md:right-3 lg:left-[360px] lg:right-3 xl:left-1/2 xl:right-auto xl:-translate-x-1/2 xl:w-[500px] z-20"
        data-testid="action-panel"
      >
        <div className="relative overflow-hidden hud-surface-gold px-3 py-2.5 flex items-center gap-3">
          {totalPhaseSeconds > 0 && (
            <div className="absolute top-0 left-0 right-0 h-[2px] bg-slate-800/70 pointer-events-none">
              <div
                className={`h-full transition-[width] duration-300 ease-linear ${
                  isUrgentTimer ? 'bg-rose-500' : isNight ? 'bg-violet-400' : 'bg-amber-400'
                }`}
                style={{ width: `${timerProgressPct}%` }}
              />
            </div>
          )}

          {/* Phase Icon Badge */}
          <div
            className={`w-10 h-10 shrink-0 rounded-xl border flex items-center justify-center ${
              room.phase === 'HUNTER_SHOT'
                ? 'bg-rose-500/15 border-rose-400/45 text-rose-300'
                : room.phase === 'VOTING'
                ? 'bg-amber-500/15 border-amber-400/45 text-amber-300'
                : isNight
                ? 'bg-indigo-500/20 border-violet-400/45 text-sky-300'
                : 'bg-amber-500/15 border-amber-400/40 text-amber-300'
            }`}
          >
            <PlaquePhaseIcon className="w-5 h-5" />
          </div>

          {/* Center Action Content */}
          <div className="flex-1 min-w-0 flex flex-col justify-center gap-1 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="font-bold text-slate-50 truncate"
                data-testid="room-phase-badge"
                data-phase={room.phase}
              >
                {formatPhase(room.phase, lang)}
              </span>
              {room.nightStage && (
                <span
                  className="text-[10px] font-retro px-1.5 py-0.2 rounded-md bg-violet-500/20 text-violet-200 border border-violet-400/40"
                  data-testid="night-stage-badge"
                >
                  {room.nightStage === 'WITCH_DECISION' ? 'WITCH' : 'STG1'}
                </span>
              )}
              {room.paused && (
                <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-amber-400 text-slate-950 font-bold">
                  {t('pausedBadge')}
                </span>
              )}
            </div>

            {ps.villagePowersDisabled && (
              <div className="text-rose-300 font-semibold text-[11px]">
                {t('powersDisabledWarning')}
              </div>
            )}

            {/* NIGHT ACTIONS */}
            {room.phase === 'NIGHT' && (
              <>
                {!ps.canActNow ? (
                  <div className="flex items-center justify-between gap-2 text-slate-300 text-[11px]">
                    <span className="truncate">
                      {ps.myRole === 'witch' && room.nightStage === 'PACK_AND_ROLES'
                        ? t('witchStageWait')
                        : t('waitingNightNotice')}
                    </span>
                    {ps.myNightActions.length > 0 && (
                      <span className="text-emerald-300 font-semibold shrink-0">
                        ✓ {t('actionSubmitted')}
                      </span>
                    )}
                  </div>
                ) : ps.myRole === 'witch' ? (
                  <div className="space-y-1">
                    {wolfVictimName && (
                      <div className="text-rose-300 font-semibold text-[11px]">
                        {t('wolfVictimAlert')}: {wolfVictimName}
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {ps.allowedActions.includes('witch_heal') && (
                        <button
                          type="button"
                          onClick={() => {
                            if (ps.tonightWolfVictimId) {
                              triggerAbilityEffect('witch_heal', ps.tonightWolfVictimId);
                            }
                            wsClient.send({
                              type: 'SUBMIT_NIGHT_ACTION',
                              actionType: 'witch_heal',
                              targetId: ps.tonightWolfVictimId,
                            });
                          }}
                          data-testid="witch-heal-btn"
                          className="px-2.5 py-1 rounded-lg wolf-btn-emerald font-bold inline-flex items-center gap-1 text-[11px]"
                        >
                          <Heart className="w-3 h-3" /> {t('healActionBtn')}
                        </button>
                      )}
                      {ps.allowedActions.includes('witch_skip') && (
                        <button
                          type="button"
                          onClick={() =>
                            wsClient.send({
                              type: 'SUBMIT_NIGHT_ACTION',
                              actionType: 'witch_skip',
                              targetId: null,
                            })
                          }
                          data-testid="witch-skip-btn"
                          className="px-2.5 py-1 rounded-lg salem-btn-oak text-slate-200 font-semibold text-[11px]"
                        >
                          {t('skipWitchBtn')}
                        </button>
                      )}
                      {ps.allowedActions.includes('witch_poison') &&
                        room.players
                          .filter((p) => ps.validTargetIds.includes(p.id))
                          .map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => {
                                triggerAbilityEffect('witch_poison', p.id);
                                wsClient.send({
                                  type: 'SUBMIT_NIGHT_ACTION',
                                  actionType: 'witch_poison',
                                  targetId: p.id,
                                });
                              }}
                              data-testid={`witch-poison-${p.username}`}
                              className="px-2 py-0.5 rounded-lg bg-violet-700 hover:bg-violet-600 border border-violet-300/40 text-white font-semibold inline-flex items-center gap-1 text-[11px]"
                            >
                              <Skull className="w-3 h-3 shrink-0" />
                              <span>{p.displayName}</span>
                            </button>
                          ))}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      {ps.allowedActions.length > 1 &&
                        ps.allowedActions.map((act) => (
                          <button
                            key={act}
                            type="button"
                            onClick={() => {
                              setSelectedAction(act);
                              setSelectedTarget(null);
                            }}
                            className={`px-2 py-0.5 rounded-md font-semibold border text-[11px] transition ${
                              selectedAction === act
                                ? 'bg-violet-500 text-white border-violet-300'
                                : 'bg-slate-900/80 text-slate-300 border-slate-600/45 hover:text-white'
                            }`}
                          >
                            {formatNightAction(act, lang)}
                          </button>
                        ))}
                      <span className="text-slate-300 text-[11px] truncate">
                        {selectedAction === 'cupid_link'
                          ? t('cupidPickHint')
                          : selectedAction === 'skip'
                          ? lang === 'vi'
                            ? 'Nhấn Xác nhận để bỏ qua đêm nay.'
                            : 'Click confirm to skip.'
                          : selectedAction === 'seer_investigate'
                          ? lang === 'vi'
                            ? 'Chọn 1 ngôi nhà trên bản đồ để soi phe/vai.'
                            : 'Pick a cottage to inspect their aura/role.'
                          : selectedAction === 'guard_protect' || selectedAction === 'bodyguard_protect'
                          ? lang === 'vi'
                            ? 'Chọn 1 ngôi nhà để che chở khỏi đòn đêm.'
                            : 'Pick a cottage to protect tonight.'
                          : selectedAction === 'werewolf_kill' ||
                            selectedAction === 'sk_kill' ||
                            selectedAction === 'white_wolf_kill'
                          ? lang === 'vi'
                            ? 'Chọn 1 ngôi nhà mục tiêu để tấn công.'
                            : 'Pick a target cottage to hunt tonight.'
                          : lang === 'vi'
                          ? 'Chọn ngôi nhà trên bản đồ rồi xác nhận.'
                          : 'Select a house on the map, then confirm.'}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={
                        !selectedAction ||
                        (selectedAction !== 'skip' && !selectedTarget) ||
                        (selectedAction === 'cupid_link' && !selectedSecondTarget) ||
                        ps.myNightActions.some((a) => a.actionType === selectedAction)
                      }
                      onClick={handleSubmitNightAction}
                      data-testid="submit-night-action-btn"
                      className="px-3 py-1 rounded-lg salem-btn-gold disabled:opacity-40 font-bold inline-flex items-center gap-1 text-[11px] shrink-0"
                    >
                      <Check className="w-3.5 h-3.5" /> {t('confirmActionBtn')}
                    </button>
                  </div>
                )}
              </>
            )}

            {/* DISCUSSION */}
            {room.phase === 'DISCUSSION' && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-300 text-[11px] truncate">{t('dayDiscussionTitle')}</span>
                {me?.alive && !room.isSpectator && (
                  <button
                    type="button"
                    onClick={() => wsClient.send({ type: 'SKIP_DISCUSSION' })}
                    data-testid="skip-discussion-btn"
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-bold text-[11px] transition shrink-0 ${
                      room.skipDiscussionVoterIds.includes(userId)
                        ? 'salem-btn-gold'
                        : 'wolf-btn-violet'
                    }`}
                  >
                    <SkipForward className="w-3.5 h-3.5" /> {t('skipToVoteBtn')} (
                    {room.skipDiscussionVoterIds.length})
                  </button>
                )}
              </div>
            )}

            {/* VOTING */}
            {room.phase === 'VOTING' && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-300 text-[11px] truncate">
                  {room.revoteCandidateIds
                    ? t('revoteNotice')
                    : lang === 'vi'
                    ? 'Bấm nhân vật ở vòng tròn để bỏ phiếu!'
                    : 'Click a villager in the circle to vote!'}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {ps.myVote !== undefined && (
                    <span className="text-emerald-300 font-semibold text-[11px]">
                      ✓ {t('voteLockedBadge')}
                    </span>
                  )}
                  {me?.alive && !room.isSpectator && room.settings.allowAbstain && (
                    <button
                      type="button"
                      onClick={() => wsClient.send({ type: 'CAST_VOTE', targetId: null })}
                      data-testid="vote-abstain-btn"
                      className={`px-2.5 py-1 rounded-lg font-semibold text-[11px] transition ${
                        ps.myVote === null ? 'salem-btn-gold' : 'salem-btn-oak text-slate-200'
                      }`}
                    >
                      {t('abstainBtn')}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* HUNTER SHOT */}
            {room.phase === 'HUNTER_SHOT' && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-amber-200 font-semibold text-[11px]">
                  {ps.pendingHunterShot ? t('hunterShotDesc') : `${t('hunterShotTitle')}...`}
                </span>
                {ps.pendingHunterShot && (
                  <button
                    type="button"
                    onClick={() => wsClient.send({ type: 'HUNTER_SHOOT', targetId: null })}
                    data-testid="hunter-hold-fire-btn"
                    className="px-2.5 py-1 rounded-lg salem-btn-oak text-slate-100 font-semibold text-[11px]"
                  >
                    {t('holdFireBtn')}
                  </button>
                )}
              </div>
            )}

            {/* ROLE REVEAL / DAWN TRANSITION */}
            {(room.phase === 'ROLE_ASSIGNMENT' ||
              room.phase === 'DAY_ANNOUNCEMENT' ||
              room.phase === 'NIGHT_RESOLUTION' ||
              room.phase === 'VOTE_RESOLUTION') && (
              <div className="flex items-center gap-1.5 text-slate-300 font-medium text-[11px]">
                <Clock className="w-3.5 h-3.5 text-amber-300" />
                <span>{formatPhase(room.phase, lang)}...</span>
              </div>
            )}

            {/* Human Moderator Controls */}
            {isMod && (
              <div className="pt-1.5 border-t border-slate-500/20 space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => wsClient.send({ type: 'MOD_ADVANCE_PHASE' })}
                    data-testid="mod-advance-btn"
                    className="px-2.5 py-0.5 rounded-md wolf-btn-violet font-semibold text-[11px] inline-flex items-center gap-1"
                  >
                    <SkipForward className="w-3 h-3" /> {t('modAdvanceBtn')}
                  </button>
                  <button
                    type="button"
                    onClick={() => wsClient.send({ type: 'MOD_TOGGLE_PAUSE' })}
                    data-testid="mod-pause-btn"
                    className="px-2.5 py-0.5 rounded-md salem-btn-oak text-slate-100 font-semibold text-[11px] inline-flex items-center gap-1"
                  >
                    {room.paused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                    {room.paused ? t('modResumeBtn') : t('modPauseBtn')}
                  </button>
                </div>

                {room.pendingTieForModerator && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-amber-300 font-semibold text-[11px]">{t('modBreakTieTitle')}:</span>
                    {room.pendingTieForModerator.map((cid) => {
                      const cp = room.players.find((x) => x.id === cid);
                      if (!cp) return null;
                      return (
                        <button
                          key={cid}
                          type="button"
                          onClick={() =>
                            wsClient.send({ type: 'MOD_RESOLVE_TIE', targetId: cid })
                          }
                          className="px-2 py-0.5 rounded-md salem-btn-crimson text-[11px] font-semibold"
                        >
                          {cp.displayName}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => wsClient.send({ type: 'MOD_RESOLVE_TIE', targetId: null })}
                      className="px-2 py-0.5 rounded-md salem-btn-oak text-slate-200 font-semibold text-[11px]"
                    >
                      {t('tieNoElim')}
                    </button>
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!modText.trim()) return;
                    wsClient.send({ type: 'MOD_ANNOUNCE', text: modText });
                    setModText('');
                  }}
                  className="flex gap-1.5"
                >
                  <input
                    type="text"
                    value={modText}
                    onChange={(e) => setModText(e.target.value)}
                    placeholder={t('modAnnouncePlaceholder')}
                    className="salem-input flex-1 px-2.5 py-1 rounded-md text-[11px]"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1 rounded-md wolf-btn-violet font-semibold text-[11px]"
                  >
                    {t('modSendBtn')}
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* Right Radial SVG Phase Countdown Ring */}
          <PhaseTimerRing
            secondsLeft={secondsLeft}
            totalSeconds={totalPhaseSeconds}
            isUrgent={isUrgentTimer}
            isNight={isNight}
            isPaused={room.paused}
            testId="phase-timer"
            title={
              lang === 'vi'
                ? 'Hết giờ tự động chuyển vòng (chống treo máy)'
                : 'Auto-advances at 0s (anti-AFK)'
            }
          />
        </div>
      </div>

      {/* 5. BOTTOM-LEFT MODERN COMMS CONSOLE */}
      <div
        className={`order-5 md:order-none md:absolute md:bottom-3 md:left-3 md:w-[264px] lg:w-[338px] xl:w-[382px] z-20 hud-surface overflow-hidden flex flex-col relative ${
          minChat ? 'h-auto' : 'h-[200px] md:h-[184px] lg:h-[214px] xl:h-[228px]'
        }`}
      >
        {/* Clean Segmented Channel Tabs */}
        <div className="flex items-center bg-slate-950/65 border-b border-slate-500/20 text-[11px] font-semibold px-1 pt-1 gap-0.5">
          <button
            type="button"
            onClick={() => setChatTab('public')}
            data-testid="chat-tab-public"
            className={`flex-1 py-1.5 px-2 rounded-t-lg flex items-center justify-center gap-1.5 border-b-2 transition ${
              chatTab === 'public'
                ? 'bg-violet-500/18 text-amber-300 border-amber-400'
                : 'text-slate-400 border-transparent hover:text-slate-100'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{t('tabPublicChat')}</span>
          </button>

          {isWerewolf && !room.isSpectator && (
            <button
              type="button"
              onClick={() => setChatTab('werewolf')}
              data-testid="chat-tab-werewolf"
              className={`flex-1 py-1.5 px-2 rounded-t-lg flex items-center justify-center gap-1.5 border-b-2 transition ${
                chatTab === 'werewolf'
                  ? 'bg-rose-500/20 text-rose-200 border-rose-400'
                  : 'text-rose-300/75 border-transparent hover:text-rose-100'
              }`}
            >
              <RoleIconSvg roleId="werewolf" className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t('tabWolfChat')}</span>
            </button>
          )}

          {isDeadPlayer && room.settings.allowDeadChat && !room.isSpectator && (
            <button
              type="button"
              onClick={() => setChatTab('dead')}
              data-testid="chat-tab-dead"
              className={`flex-1 py-1.5 px-2 rounded-t-lg flex items-center justify-center gap-1.5 border-b-2 transition ${
                chatTab === 'dead'
                  ? 'bg-purple-500/20 text-purple-200 border-purple-400'
                  : 'text-purple-300/75 border-transparent hover:text-purple-100'
              }`}
            >
              <Skull className="w-3 h-3 shrink-0" />
              <span className="truncate">{t('tabDeadChat')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setChatTab('log')}
            data-testid="chat-tab-log"
            title={t('tabGameLog')}
            aria-label={t('tabGameLog')}
            className={`px-2 py-1.5 rounded-t-lg flex items-center justify-center border-b-2 transition ${
              chatTab === 'log'
                ? 'bg-sky-500/20 text-sky-200 border-sky-400'
                : 'text-slate-400 border-transparent hover:text-slate-100'
            }`}
          >
            <ScrollText className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setMinChat((v) => !v)}
            className="hud-mini-toggle ml-0.5 mb-1 shrink-0"
            aria-label="Toggle Chat"
          >
            {minChat ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>

        {!minChat && (
          <>
            {/* Chat & Announcements Feed */}
            <div
              className="flex-1 overflow-y-auto hud-scroll p-2.5 space-y-1.5 text-xs"
              data-testid="game-chat-feed"
            >
              {chatTab === 'public' && room.announcements.length > 0 && (
                <div className="space-y-1 pb-1.5 border-b border-slate-700/35" data-testid="announcements-feed">
                  {room.announcements.slice(-6).map((a) => (
                    <div
                      key={a.id}
                      className={`text-[11px] font-medium leading-snug px-2 py-1 rounded-lg border-l-2 ${
                        a.severity === 'danger'
                          ? 'bg-rose-500/10 border-rose-400 text-rose-200'
                          : a.severity === 'warning'
                          ? 'bg-amber-500/10 border-amber-400 text-amber-200'
                          : a.severity === 'success'
                          ? 'bg-emerald-500/10 border-emerald-400 text-emerald-200'
                          : 'bg-slate-800/45 border-violet-400/60 text-slate-200'
                      }`}
                    >
                      {formatAnnouncementText(a.key, a.params, lang, a.customText)}
                    </div>
                  ))}
                </div>
              )}

              {chatTab === 'log' ? (
                room.publicEvents.length === 0 ? (
                  <div className="text-slate-500 italic text-[11px] text-center py-4">
                    {lang === 'vi' ? 'Chưa có sự kiện nào.' : 'No events recorded yet.'}
                  </div>
                ) : (
                  room.publicEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="px-2 py-1.5 rounded-lg bg-slate-950/60 border border-slate-700/35 text-slate-200 text-[11px]"
                    >
                      {formatPublicEvent(ev, lang)}
                    </div>
                  ))
                )
              ) : (
                room.chatMessages
                  .filter((m) => m.channel === chatTab)
                  .map((m) => (
                    <div key={m.id} className="group flex items-start justify-between gap-2 py-0.5 leading-snug">
                      <div className="min-w-0 break-words">
                        <span
                          className={`font-bold ${
                            m.senderId === userId
                              ? 'text-violet-300'
                              : chatTab === 'werewolf'
                              ? 'text-rose-300'
                              : chatTab === 'dead'
                              ? 'text-purple-300'
                              : 'text-amber-300'
                          }`}
                        >
                          {m.senderName}:{' '}
                        </span>
                        <span className="text-slate-100">{m.text}</span>
                      </div>
                      {m.senderId !== userId && (
                        <div className="flex gap-1 shrink-0 opacity-50 group-hover:opacity-100 transition-opacity">
                          <button
                            type="button"
                            onClick={() => handleReport(m.senderName)}
                            title={t('reportPlayerBtn')}
                            aria-label={t('reportPlayerBtn')}
                            className="text-slate-400 hover:text-amber-300"
                          >
                            <Flag className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleBlock(m.senderName)}
                            title={t('blockPlayerBtn')}
                            aria-label={t('blockPlayerBtn')}
                            className="text-slate-400 hover:text-rose-400"
                          >
                            <Ban className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))
              )}
            </div>

            {/* Quick Reactions & Preset Tray (absolute, never div.fixed) */}
            {reactionTrayOpen && (
              <div className="absolute bottom-11 left-2 right-2 z-30 hud-surface-gold p-2 space-y-1.5">
                {!room.isSpectator && (
                  <div className="flex flex-wrap gap-1 justify-center">
                    {REACTION_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => {
                          wsClient.send({ type: 'SEND_REACTION', emoji: em });
                          setReactionTrayOpen(false);
                        }}
                        className="w-8 h-8 rounded-lg bg-slate-900/90 hover:bg-violet-600/50 border border-slate-700/60 text-sm flex items-center justify-center transition"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                )}
                {!room.isSpectator && me?.alive && !isNight && (
                  <div className="flex flex-wrap gap-1 pt-1.5 border-t border-slate-500/20">
                    {QUICK_CHAT_PRESETS.map((q) => (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => {
                          wsClient.send({
                            type: 'SEND_CHAT',
                            channel: 'public',
                            text: q.text[lang],
                            isPreset: true,
                          });
                          setReactionTrayOpen(false);
                        }}
                        className="px-2 py-1 rounded-lg bg-slate-900/90 hover:bg-violet-600/50 border border-slate-700/60 text-[10px] text-slate-200 transition"
                      >
                        {q.text[lang]}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Chat Input Footer */}
            {chatTab !== 'log' && (
              <form
                onSubmit={handleSendChat}
                className="flex items-center bg-slate-950/80 border-t border-slate-500/20 px-2.5 py-2 gap-1.5"
              >
                <button
                  type="button"
                  onClick={() => setReactionTrayOpen((v) => !v)}
                  className="w-7 h-7 rounded-lg bg-slate-900 hover:bg-violet-600/45 border border-slate-600/45 text-amber-300 flex items-center justify-center shrink-0 transition"
                  title={t('quickChatLabel')}
                  aria-label={t('quickChatLabel')}
                >
                  <Smile className="w-3.5 h-3.5" />
                </button>
                <input
                  type="text"
                  disabled={!canWriteInTab}
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder={
                    canWriteInTab
                      ? t('chatPlaceholder')
                      : lang === 'vi'
                      ? 'Kênh đang khóa'
                      : 'Locked'
                  }
                  maxLength={240}
                  data-testid="game-chat-input"
                  className="flex-1 min-w-0 bg-transparent text-xs text-slate-100 placeholder:text-slate-400 focus:outline-none disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={!canWriteInTab}
                  data-testid="game-chat-send"
                  aria-label={t('sendBtn')}
                  className="w-7 h-7 rounded-lg wolf-btn-violet disabled:opacity-35 flex items-center justify-center shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
};
