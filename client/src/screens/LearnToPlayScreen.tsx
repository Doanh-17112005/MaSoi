import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ALL_ROLE_IDS, ROLE_REGISTRY } from '@shared/roles';
import { QUICK_CHAT_PRESETS, REACTION_EMOJIS } from '@shared/werewolfRules';
import type { RoleId } from '@shared/types';
import { BEGINNER_GUIDE_SECTIONS, type GuideCategory } from '../i18n/beginnerGuideContent';
import { useI18n } from '../i18n/I18nContext';
import { formatPhase, formatTeam } from '../i18n/translations';
import { soundEngine } from '../lib/audio';
import { getFactionTextClass, getRoleGoalText } from '../lib/roleHelpers';
import { RoleIconSvg } from '../components/WerewolfArtwork';
import { TownCharacter2D, TownCharacterPortrait2D } from '../components/TownCharacter2D';
import { ROLE_PREVIEW_AVATAR, RoleDetailModal } from '../components/RoleDetailModal';
import { PhaseTimerRing } from '../components/PhaseTimerRing';
import { RulesDrawer } from '../components/RulesDrawer';
import { type ActiveAbilityEffect } from '../components/RoleAbilityEffectLayer';
import { RoleRouletteOverlay } from '../components/RoleRouletteOverlay';
import { TownVillageStage, type VillageStagePlayer } from '../components/TownVillageStage';
import {
  BookOpen,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  EyeOff,
  LogOut,
  MessageSquare,
  Moon,
  Play,
  RotateCcw,
  Scale,
  ScrollText,
  Search,
  Send,
  Shield,
  Skull,
  Smile,
  Sparkles,
  Sun,
  Users,
  X,
} from 'lucide-react';

interface TutorialBot {
  id: string;
  name: string;
  avatarId: string;
  role: RoleId;
  alive: boolean;
}

type PracticePhase = 'SETUP' | 'ROLE_REVEAL' | 'NIGHT' | 'DAY_DISCUSSION' | 'VOTING' | 'FINISHED';
type TutorialChatChannel = 'public' | 'werewolf' | 'log';

interface TutorialChatMessage {
  id: string;
  channel: TutorialChatChannel;
  senderId: string;
  senderName: string;
  text: string;
  tone?: 'system' | 'info' | 'warning' | 'success' | 'danger';
  isSelf?: boolean;
  isBot?: boolean;
}

const PRACTICE_PHASE_SECONDS: Record<PracticePhase, number> = {
  SETUP: 0,
  ROLE_REVEAL: 20,
  NIGHT: 40,
  DAY_DISCUSSION: 60,
  VOTING: 40,
  FINISHED: 0,
};

interface LearnToPlayScreenProps {
  initialSubTab?: 'guide' | 'practice';
  autoStartRole?: 'seer' | 'werewolf' | 'villager' | null;
  autoStartNonce?: number;
  playerDisplayName?: string;
  playerAvatarId?: string;
  onPracticeFullscreenChange?: (active: boolean) => void;
  onExitToHome?: () => void;
}

const INITIAL_BOTS = (playerRole: 'seer' | 'werewolf' | 'villager'): TutorialBot[] => {
  if (playerRole === 'seer') {
    return [
      { id: 'bot-1', name: 'Alden', avatarId: 'iron-warden', role: 'villager', alive: true },
      { id: 'bot-2', name: 'Morgan', avatarId: 'crimson-fang', role: 'werewolf', alive: true },
      { id: 'bot-3', name: 'Clara', avatarId: 'rose-oracle', role: 'guard', alive: true },
      { id: 'bot-4', name: 'Evelyn', avatarId: 'silver-bow', role: 'villager', alive: true },
      { id: 'bot-5', name: 'Victor', avatarId: 'violet-alchemist', role: 'witch', alive: true },
    ];
  }
  if (playerRole === 'werewolf') {
    return [
      { id: 'bot-1', name: 'Alden', avatarId: 'astral-seer', role: 'seer', alive: true },
      { id: 'bot-2', name: 'Morgan', avatarId: 'lantern-villager', role: 'villager', alive: true },
      { id: 'bot-3', name: 'Clara', avatarId: 'iron-warden', role: 'guard', alive: true },
      { id: 'bot-4', name: 'Evelyn', avatarId: 'rose-oracle', role: 'villager', alive: true },
      { id: 'bot-5', name: 'Victor', avatarId: 'raven-mayor', role: 'villager', alive: true },
    ];
  }
  return [
    { id: 'bot-1', name: 'Alden', avatarId: 'astral-seer', role: 'seer', alive: true },
    { id: 'bot-2', name: 'Morgan', avatarId: 'crimson-fang', role: 'werewolf', alive: true },
    { id: 'bot-3', name: 'Clara', avatarId: 'iron-warden', role: 'guard', alive: true },
    { id: 'bot-4', name: 'Evelyn', avatarId: 'silver-bow', role: 'villager', alive: true },
    { id: 'bot-5', name: 'Victor', avatarId: 'violet-alchemist', role: 'witch', alive: true },
  ];
};

const PRACTICE_ROLE_HIGHLIGHT: Record<'seer' | 'werewolf' | 'villager', { vi: string; en: string }> = {
  seer: {
    vi: 'Luyện soi phe ban đêm & dẫn dắt thảo luận sáng',
    en: 'Practice night inspections & leading day votes',
  },
  werewolf: {
    vi: 'Luyện chat Hang Sói, đi săn & ngụy trang ban ngày',
    en: 'Practice Pack Chat, night hunts & daytime bluffs',
  },
  villager: {
    vi: 'Luyện đọc manh mối, hỏi cung & bỏ phiếu chính xác',
    en: 'Practice reading clues, questioning & voting right',
  },
};

export const LearnToPlayScreen: React.FC<LearnToPlayScreenProps> = ({
  initialSubTab,
  autoStartRole,
  autoStartNonce,
  playerDisplayName,
  playerAvatarId = 'lantern-villager',
  onPracticeFullscreenChange,
  onExitToHome,
}) => {
  const { lang, t } = useI18n();
  const [subTab, setSubTab] = useState<'guide' | 'practice'>(initialSubTab || 'guide');
  const [query, setQuery] = useState('');
  const [guideCategory, setGuideCategory] = useState<'all' | GuideCategory>('all');
  const [inspectRoleId, setInspectRoleId] = useState<RoleId | null>(null);

  const [chosenRole, setChosenRole] = useState<'seer' | 'werewolf' | 'villager'>('seer');
  const [phase, setPhase] = useState<PracticePhase>('SETUP');
  const [bots, setBots] = useState<TutorialBot[]>(() => INITIAL_BOTS('seer'));
  const [nightResult, setNightResult] = useState<string>('');
  const [outcomeText, setOutcomeText] = useState<string>('');
  const [rouletteOpen, setRouletteOpen] = useState(false);
  const [rouletteNonce, setRouletteNonce] = useState(0);
  const [executingBotId, setExecutingBotId] = useState<string | null>(null);
  const [executionStage, setExecutionStage] = useState<'walking' | 'drop' | null>(null);
  const [activeAbilityEffect, setActiveAbilityEffect] = useState<ActiveAbilityEffect | null>(null);
  const [practiceSecondsLeft, setPracticeSecondsLeft] = useState(0);

  // Interactive tutorial chat state
  const [chatTab, setChatTab] = useState<TutorialChatChannel>('public');
  const [chatMessages, setChatMessages] = useState<TutorialChatMessage[]>([]);
  const [chatText, setChatText] = useState('');
  const [reactionTrayOpen, setReactionTrayOpen] = useState(false);
  const [speechBubbles, setSpeechBubbles] = useState<Record<string, { text: string; at: number }>>({});
  const [botReactions, setBotReactions] = useState<Record<string, { emoji: string; at: number }>>({});

  const execTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const abilityTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const botReplyTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const msgCounterRef = useRef(0);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const latestAutoAdvanceRef = useRef<() => void>(() => {});

  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [showRole, setShowRole] = useState(true);
  const [intelCollapsed, setIntelCollapsed] = useState(false);
  const [minChat, setMinChat] = useState(false);
  const [willOpen, setWillOpen] = useState(false);
  const [willText, setWillText] = useState('');
  const [rulesOpen, setRulesOpen] = useState(false);

  const nextMsgId = useCallback(() => {
    msgCounterRef.current += 1;
    return `tut-msg-${msgCounterRef.current}`;
  }, []);

  const clearBotReplyTimers = useCallback(() => {
    botReplyTimersRef.current.forEach((id) => clearTimeout(id));
    botReplyTimersRef.current = [];
  }, []);

  const clearExecutionSequence = useCallback(() => {
    execTimersRef.current.forEach((id) => clearTimeout(id));
    execTimersRef.current = [];
    if (abilityTimerRef.current) {
      clearTimeout(abilityTimerRef.current);
      abilityTimerRef.current = null;
    }
    clearBotReplyTimers();
    setExecutingBotId(null);
    setExecutionStage(null);
    setActiveAbilityEffect(null);
  }, [clearBotReplyTimers]);

  const showBubble = useCallback((actorId: string, text: string) => {
    const at = Date.now();
    setSpeechBubbles((prev) => ({
      ...prev,
      [actorId]: { text: text.slice(0, 72), at },
    }));
  }, []);

  const showReaction = useCallback((actorId: string, emoji: string) => {
    const at = Date.now();
    setBotReactions((prev) => ({
      ...prev,
      [actorId]: { emoji, at },
    }));
  }, []);

  const appendMessage = useCallback(
    (msg: Omit<TutorialChatMessage, 'id'>) => {
      const id = nextMsgId();
      setChatMessages((prev) => [...prev.slice(-79), { ...msg, id }]);
    },
    [nextMsgId]
  );

  const enterPhase = useCallback((nextPhase: PracticePhase) => {
    setPhase(nextPhase);
    setPracticeSecondsLeft(PRACTICE_PHASE_SECONDS[nextPhase]);
    if (nextPhase !== 'ROLE_REVEAL') {
      setRouletteOpen(false);
    }
    if (nextPhase === 'DAY_DISCUSSION') {
      setChatTab('public');
    }
  }, []);

  const dismissRoulette = useCallback(() => {
    setRouletteOpen(false);
  }, []);

  // Periodically expire old overhead bubbles & reactions
  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      setSpeechBubbles((prev) => {
        let changed = false;
        const next: Record<string, { text: string; at: number }> = {};
        for (const [k, v] of Object.entries(prev)) {
          if (now - v.at < 5500) {
            next[k] = v;
          } else {
            changed = true;
          }
        }
        return changed ? next : prev;
      });
      setBotReactions((prev) => {
        let changed = false;
        const next: Record<string, { emoji: string; at: number }> = {};
        for (const [k, v] of Object.entries(prev)) {
          if (now - v.at < 3500) {
            next[k] = v;
          } else {
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatMessages, chatTab, phase]);

  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    return () => {
      clearExecutionSequence();
    };
  }, [clearExecutionSequence]);

  const startPractice = (role: 'seer' | 'werewolf' | 'villager') => {
    clearExecutionSequence();
    const freshBots = INITIAL_BOTS(role);
    setChosenRole(role);
    setBots(freshBots);
    setNightResult('');
    setOutcomeText('');
    setChatText('');
    setReactionTrayOpen(false);
    setSpeechBubbles({});
    setBotReactions({});
    setChatTab('public');
    setShowRole(true);
    setWillOpen(false);
    setRulesOpen(false);
    setRouletteNonce((n) => n + 1);
    setRouletteOpen(true);

    const botTag = t('tutorialBotTag');
    setChatMessages([
      {
        id: nextMsgId(),
        channel: 'public',
        senderId: 'system',
        senderName: lang === 'vi' ? 'Hệ Thống' : 'System',
        tone: 'warning',
        text:
          lang === 'vi'
            ? 'Mọi người đang đứng tại quảng trường. Bạn có thể chat thử bên dưới hoặc nhấn "Bước vào Đêm 1"!'
            : 'Everyone gathers in the plaza. Try chatting below or press "Begin Night 1"!',
      },
      {
        id: nextMsgId(),
        channel: 'public',
        senderId: 'bot-1',
        senderName: `Alden ${botTag}`,
        isBot: true,
        text:
          lang === 'vi'
            ? 'Chào cả làng! Mình sẵn sàng rồi, đêm nay cẩn thận nhé.'
            : 'Hey town! Ready to play—stay sharp tonight.',
      },
      {
        id: nextMsgId(),
        channel: 'log',
        senderId: 'system',
        senderName: lang === 'vi' ? 'Nhật Ký' : 'Log',
        tone: 'info',
        text:
          lang === 'vi'
            ? `Bắt đầu ván tập chơi với vai trò ${ROLE_REGISTRY[role].name.vi} cùng 5 ${botTag}.`
            : `Started guided practice as ${ROLE_REGISTRY[role].name.en} with 5 ${botTag}.`,
      },
    ]);
    showBubble(
      'bot-1',
      lang === 'vi' ? 'Chào cả làng! Sẵn sàng nhé.' : 'Hey town! Stay sharp tonight.'
    );
    enterPhase('ROLE_REVEAL');
  };

  useEffect(() => {
    if (initialSubTab) {
      setSubTab(initialSubTab);
    }
    if (autoStartRole) {
      setSubTab('practice');
      startPractice(autoStartRole);
    }
  }, [initialSubTab, autoStartRole, autoStartNonce]);

  const isFullscreenPractice = subTab === 'practice' && phase !== 'SETUP';

  useEffect(() => {
    onPracticeFullscreenChange?.(isFullscreenPractice);
  }, [isFullscreenPractice, onPracticeFullscreenChange]);

  useEffect(() => {
    return () => {
      onPracticeFullscreenChange?.(false);
    };
  }, [onPracticeFullscreenChange]);

  const filteredSections = BEGINNER_GUIDE_SECTIONS.filter((sec) => {
    if (guideCategory !== 'all' && sec.category !== guideCategory) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      sec.title[lang].toLowerCase().includes(q) ||
      sec.tldr[lang].toLowerCase().includes(q) ||
      sec.body[lang].toLowerCase().includes(q)
    );
  });

  const handleEnterNight = () => {
    enterPhase('NIGHT');
    if (chosenRole === 'werewolf') {
      setChatTab('werewolf');
      appendMessage({
        channel: 'werewolf',
        senderId: 'system',
        senderName: lang === 'vi' ? 'Hang Sói' : 'Pack Chat',
        tone: 'danger',
        text:
          lang === 'vi'
            ? 'Kênh chat riêng của Ma Sói đã mở! Dân Làng không thấy tin nhắn tại đây.'
            : 'Private Pack Chat is open! Villagers cannot see messages sent here.',
      });
    } else {
      appendMessage({
        channel: 'public',
        senderId: 'system',
        senderName: lang === 'vi' ? 'Ban Đêm' : 'Nightfall',
        tone: 'info',
        text:
          chosenRole === 'seer'
            ? lang === 'vi'
              ? 'Tiên Tri: Nhấn vào ngôi nhà phát sáng của Morgan trên bản đồ để soi!'
              : 'Seer: Tap Morgan’s glowing cottage on the map to inspect!'
            : lang === 'vi'
            ? 'Cả làng đang ngủ trong nhà. Nhấn "Đón Bình Minh" để tiếp tục.'
            : 'Townspeople rest indoors. Press "Advance to Dawn" to continue.',
      });
    }
  };

  const generateBotReply = useCallback(
    (rawText: string, channel: TutorialChatChannel) => {
      const text = rawText.toLowerCase();
      const aliveBots = bots.filter((b) => b.alive);
      if (aliveBots.length === 0) return null;

      if (channel === 'werewolf') {
        return {
          bot: null,
          senderName: lang === 'vi' ? 'Cố Vấn Sói' : 'Pack Guide',
          text:
            lang === 'vi'
              ? 'Tin nhắn này chỉ đồng đội Sói thấy. Chọn 1 ngôi nhà trên bản đồ để đi săn nhé!'
              : 'Only fellow wolves see this channel. Pick a cottage on the map to hunt!',
        };
      }

      const pick = (preferredId?: string) =>
        aliveBots.find((b) => b.id === preferredId) || aliveBots[0];

      if (text.includes('morgan') || text.includes('sói') || text.includes('wolf') || text.includes('ác') || text.includes('evil')) {
        const speaker = pick('bot-3');
        if (chosenRole === 'werewolf') {
          return {
            bot: speaker,
            senderName: `${speaker.name} ${t('tutorialBotTag')}`,
            text:
              lang === 'vi'
                ? 'Thật không? Chúng ta nên kiểm tra kỹ trước khi bỏ phiếu treo cổ.'
                : 'Are you sure? Let us verify carefully before casting votes.',
          };
        }
        return {
          bot: speaker,
          senderName: `${speaker.name} ${t('tutorialBotTag')}`,
          text:
            lang === 'vi'
              ? 'Ồ, nghi vấn về Morgan rất có cơ sở! Qua Bỏ Phiếu mình sẽ theo bạn nhé.'
              : 'Good catch on Morgan! I am ready to vote once voting opens.',
        };
      }

      if (text.includes('tiên tri') || text.includes('seer') || text.includes('soi') || text.includes('check')) {
        const speaker = chosenRole === 'seer' ? pick('bot-1') : pick('bot-1');
        return {
          bot: speaker,
          senderName: `${speaker.name} ${t('tutorialBotTag')}`,
          text:
            chosenRole === 'seer'
              ? lang === 'vi'
                ? 'Mình tin bạn là Tiên Tri! Hãy nêu tên kẻ phe Ác để cả làng bỏ phiếu.'
                : 'I trust your Seer claim! Share the evil suspect so we can vote.'
              : lang === 'vi'
              ? 'Đêm qua Tiên Tri đã soi rồi—Morgan lộ phe Ác!'
              : 'I am the Seer—my night check showed Morgan is EVIL!',
        };
      }

      if (text.includes('vote') || text.includes('treo') || text.includes('nghi') || text.includes('ai') || text.includes('who')) {
        const speaker = pick('bot-5');
        return {
          bot: speaker,
          senderName: `${speaker.name} ${t('tutorialBotTag')}`,
          text:
            chosenRole === 'werewolf'
              ? lang === 'vi'
                ? 'Khó đoán thật... Theo bạn nên bỏ phiếu ai đây?'
                : 'Hard to tell yet... Who looks most suspicious to you?'
              : lang === 'vi'
              ? 'Nhấn "Bỏ Phiếu" rồi chọn trực tiếp nhân vật trong vòng tròn để treo cổ nhé!'
              : 'Open Voting and click a character directly in the plaza to vote!',
        };
      }

      if (text.includes('chào') || text.includes('hi') || text.includes('hello') || text.includes('hey')) {
        const speaker = pick('bot-3');
        return {
          bot: speaker,
          senderName: `${speaker.name} ${t('tutorialBotTag')}`,
          text:
            lang === 'vi'
              ? 'Chào bạn! Ở đây bạn có thể chat tự do hoặc dùng nút Emoji để trao đổi nhanh.'
              : 'Hi! Feel free to chat here or send quick reactions anytime.',
        };
      }

      const fallbackBot = aliveBots[msgCounterRef.current % aliveBots.length];
      return {
        bot: fallbackBot,
        senderName: `${fallbackBot.name} ${t('tutorialBotTag')}`,
        text:
          lang === 'vi'
            ? 'Đã nghe! Bạn thử nêu tên một nghi phạm hoặc nhấn sang bước tiếp theo nhé.'
            : 'Got it! Try naming a suspect or advancing to the next step.',
      };
    },
    [bots, chosenRole, lang, t]
  );

  const sendTutorialChat = useCallback(
    (textToSend: string) => {
      const clean = textToSend.trim().slice(0, 200);
      if (!clean) return;
      const targetChannel: TutorialChatChannel = chatTab === 'werewolf' ? 'werewolf' : 'public';
      const selfLabel = playerDisplayName || (lang === 'vi' ? 'Bạn' : 'You');

      appendMessage({
        channel: targetChannel,
        senderId: 'you',
        senderName: selfLabel,
        text: clean,
        isSelf: true,
      });

      if (targetChannel === 'public' && phase !== 'NIGHT') {
        showBubble('you', clean);
      }

      setChatText('');
      setReactionTrayOpen(false);

      const reply = generateBotReply(clean, targetChannel);
      if (reply) {
        const timerId = setTimeout(() => {
          appendMessage({
            channel: targetChannel,
            senderId: reply.bot?.id || 'system',
            senderName: reply.senderName,
            text: reply.text,
            isBot: Boolean(reply.bot),
            tone: reply.bot ? undefined : 'danger',
          });
          if (reply.bot && targetChannel === 'public' && phase !== 'NIGHT') {
            showBubble(reply.bot.id, reply.text);
          }
        }, 620);
        botReplyTimersRef.current.push(timerId);
      }
    },
    [appendMessage, chatTab, generateBotReply, lang, phase, playerDisplayName, showBubble]
  );

  const handleBotNightAction = (bot: TutorialBot) => {
    if (activeAbilityEffect) return;
    if (chosenRole === 'seer') {
      const aura = ROLE_REGISTRY[bot.role].aura;
      soundEngine.playSeerVision();
      setActiveAbilityEffect({
        id: Date.now(),
        kind: 'seer_investigate',
        targetId: bot.id,
        targetName: bot.name,
        auraHint: aura,
      });
      abilityTimerRef.current = setTimeout(() => {
        abilityTimerRef.current = null;
        setActiveAbilityEffect(null);
        const resultStr =
          lang === 'vi'
            ? `Bạn vừa soi ${bot.name} (${t('tutorialBotTag')}): Thuộc phe ${
                aura === 'evil' ? 'ÁC (Ma Sói)' : 'THIỆN (Dân Làng)'
              }!`
            : `You inspected ${bot.name} (${t('tutorialBotTag')}): Alignment is ${aura.toUpperCase()}!`;
        setNightResult(resultStr);
        setBots((prev) =>
          prev.map((b) => (b.id === 'bot-4' ? { ...b, alive: false } : b))
        );
        const botTag = t('tutorialBotTag');
        const claraMsg =
          lang === 'vi'
            ? 'Đêm qua tôi bảo vệ bản thân. Tiên Tri có kết quả chưa?'
            : 'I guarded myself last night. Does the Seer have a clue?';
        appendMessage({
          channel: 'public',
          senderId: 'system',
          senderName: lang === 'vi' ? 'Bình Minh' : 'Dawn',
          tone: 'warning',
          text:
            lang === 'vi'
              ? `Evelyn ${botTag} bị Ma Sói cắn trong đêm.`
              : `Evelyn ${botTag} was eliminated by Werewolves during the night.`,
        });
        appendMessage({
          channel: 'public',
          senderId: 'system',
          senderName: lang === 'vi' ? 'Kết Quả Soi' : 'Seer Result',
          tone: 'info',
          text: resultStr,
        });
        appendMessage({
          channel: 'public',
          senderId: 'bot-3',
          senderName: `Clara ${botTag}`,
          isBot: true,
          text: claraMsg,
        });
        appendMessage({
          channel: 'log',
          senderId: 'system',
          senderName: lang === 'vi' ? 'Đêm 1' : 'Night 1',
          tone: 'info',
          text: `${resultStr} • Evelyn ${botTag} ${lang === 'vi' ? 'tử vong.' : 'eliminated.'}`,
        });
        showBubble('bot-3', claraMsg);
        enterPhase('DAY_DISCUSSION');
      }, 1250);
    } else if (chosenRole === 'werewolf') {
      soundEngine.playWolfSlash();
      setActiveAbilityEffect({
        id: Date.now(),
        kind: 'werewolf_kill',
        targetId: bot.id,
        targetName: bot.name,
      });
      abilityTimerRef.current = setTimeout(() => {
        abilityTimerRef.current = null;
        setActiveAbilityEffect(null);
        const botTag = t('tutorialBotTag');
        const resultStr =
          lang === 'vi'
            ? `Bạn đã chọn cắn ${bot.name} (${botTag}) trong Đêm 1!`
            : `You hunted ${bot.name} (${botTag}) on Night 1!`;
        setNightResult(resultStr);
        setBots((prev) =>
          prev.map((b) => (b.id === bot.id ? { ...b, alive: false } : b))
        );
        const speaker = bot.id === 'bot-2' ? 'bot-3' : 'bot-2';
        const speakerName = bot.id === 'bot-2' ? 'Clara' : 'Morgan';
        const line =
          lang === 'vi'
            ? 'Chúng ta cần suy luận cẩn thận để không treo nhầm người!'
            : 'Let us carefully discuss before casting any execution vote!';
        appendMessage({
          channel: 'public',
          senderId: 'system',
          senderName: lang === 'vi' ? 'Bình Minh' : 'Dawn',
          tone: 'danger',
          text:
            lang === 'vi'
              ? `${bot.name} ${botTag} đã bị Ma Sói sát hại!`
              : `${bot.name} ${botTag} was killed in the night!`,
        });
        appendMessage({
          channel: 'public',
          senderId: speaker,
          senderName: `${speakerName} ${botTag}`,
          isBot: true,
          text: line,
        });
        appendMessage({
          channel: 'log',
          senderId: 'system',
          senderName: lang === 'vi' ? 'Đêm 1' : 'Night 1',
          tone: 'danger',
          text: resultStr,
        });
        showBubble(speaker, line);
        enterPhase('DAY_DISCUSSION');
      }, 1250);
    }
  };

  const handleVillagerNightAdvance = () => {
    if (activeAbilityEffect) return;
    const evelyn = bots.find((b) => b.id === 'bot-4');
    soundEngine.playWolfSlash();
    setActiveAbilityEffect({
      id: Date.now(),
      kind: 'werewolf_kill',
      targetId: 'bot-4',
      targetName: evelyn?.name || 'Evelyn',
    });
    abilityTimerRef.current = setTimeout(() => {
      abilityTimerRef.current = null;
      setActiveAbilityEffect(null);
      setBots((prev) =>
        prev.map((b) => (b.id === 'bot-4' ? { ...b, alive: false } : b))
      );
      const botTag = t('tutorialBotTag');
      const resultStr =
        lang === 'vi'
          ? 'Trong khi Dân Làng ngủ, Ma Sói đã cắn Evelyn còn Tiên Tri và Bảo Vệ bí mật hành động.'
          : 'While Villagers slept, Werewolves attacked Evelyn while Seer & Guard used their night powers.';
      const aldenMsg =
        lang === 'vi'
          ? 'Tôi là Tiên Tri thật—đêm qua tôi soi Morgan và kết quả là PHE ÁC!'
          : 'I am the Seer—I inspected Morgan last night and saw EVIL!';
      setNightResult(resultStr);
      appendMessage({
        channel: 'public',
        senderId: 'system',
        senderName: lang === 'vi' ? 'Bình Minh' : 'Dawn',
        tone: 'danger',
        text:
          lang === 'vi'
            ? `Evelyn ${botTag} đã tử vong!`
            : `Evelyn ${botTag} perished overnight!`,
      });
      appendMessage({
        channel: 'public',
        senderId: 'bot-1',
        senderName: `Alden ${botTag}`,
        isBot: true,
        text: aldenMsg,
      });
      appendMessage({
        channel: 'log',
        senderId: 'system',
        senderName: lang === 'vi' ? 'Đêm 1' : 'Night 1',
        tone: 'info',
        text: resultStr,
      });
      showBubble('bot-1', aldenMsg);
      enterPhase('DAY_DISCUSSION');
    }, 1100);
  };

  const handleVoteBot = (bot: TutorialBot) => {
    if (executingBotId) return;
    soundEngine.playVoteClick();
    const isWolf = bot.role === 'werewolf';
    const outcome =
      chosenRole === 'werewolf'
        ? lang === 'vi'
          ? `Bạn đánh lạc hướng thành công và loại ${bot.name} (${t('tutorialBotTag')}). Bạn hiểu cách Ma Sói ngụy trang ban ngày!`
          : `You deflected suspicion onto ${bot.name} (${t('tutorialBotTag')}). Practice complete—remember to coordinate Pack Chat and alibis in real matches!`
        : isWolf
        ? lang === 'vi'
          ? `Chính xác! Cả làng cùng treo cổ ${bot.name} (${t('tutorialBotTag')} - Ma Sói). Phe Dân Làng chiến thắng!`
          : `Victory! You and the town executed ${bot.name} (${t('tutorialBotTag')} - Werewolf). The Village wins because zero Werewolves remain!`
        : lang === 'vi'
        ? `Bạn đã bỏ phiếu loại ${bot.name} (${ROLE_REGISTRY[bot.role].name.vi}), nhưng Ma Sói Morgan vẫn đang ẩn náu! Hãy thử lại để bắt đúng Ma Sói.`
        : `You voted out ${bot.name} (${ROLE_REGISTRY[bot.role].name.en}), while Werewolf Morgan survived! Try voting out the wolf next time.`;

    setExecutingBotId(bot.id);
    setExecutionStage('walking');
    soundEngine.playAbilitySound('villager_vote');
    setActiveAbilityEffect({
      id: Date.now(),
      kind: 'villager_vote',
      targetId: bot.id,
      targetName: bot.name,
    });
    const clearVoteFx = setTimeout(() => {
      setActiveAbilityEffect(null);
    }, 950);

    const dropTimer = setTimeout(() => {
      setExecutionStage('drop');
      soundEngine.playExecutionDrop();
    }, 1350);

    const finishTimer = setTimeout(() => {
      setBots((prev) =>
        prev.map((b) => (b.id === bot.id ? { ...b, alive: false } : b))
      );
      setExecutingBotId(null);
      setExecutionStage(null);
      execTimersRef.current = [];
      setOutcomeText(outcome);
      appendMessage({
        channel: 'log',
        senderId: 'system',
        senderName: lang === 'vi' ? 'Kết Quả' : 'Result',
        tone: chosenRole === 'werewolf' || isWolf ? 'success' : 'warning',
        text: outcome,
      });
      if (chosenRole === 'werewolf' || isWolf) {
        soundEngine.playVictory();
      }
      enterPhase('FINISHED');
    }, 2200);

    execTimersRef.current = [clearVoteFx, dropTimer, finishTimer];
  };

  latestAutoAdvanceRef.current = () => {
    if (executingBotId || activeAbilityEffect) return;
    if (phase === 'ROLE_REVEAL') {
      handleEnterNight();
    } else if (phase === 'NIGHT') {
      if (chosenRole === 'villager') {
        handleVillagerNightAdvance();
      } else {
        const target =
          (chosenRole === 'seer' ? bots.find((b) => b.alive && b.role === 'werewolf') : undefined) ||
          bots.find((b) => b.alive);
        if (target) handleBotNightAction(target);
      }
    } else if (phase === 'DAY_DISCUSSION') {
      enterPhase('VOTING');
    } else if (phase === 'VOTING') {
      const target =
        (chosenRole !== 'werewolf' ? bots.find((b) => b.alive && b.role === 'werewolf') : undefined) ||
        bots.find((b) => b.alive);
      if (target) handleVoteBot(target);
    }
  };

  useEffect(() => {
    const duration = PRACTICE_PHASE_SECONDS[phase];
    if (!duration || phase === 'SETUP' || phase === 'FINISHED' || executingBotId || activeAbilityEffect) return;
    const id = setInterval(() => {
      setPracticeSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimeout(() => latestAutoAdvanceRef.current(), 0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [phase, executingBotId, activeAbilityEffect]);

  const rosterRoles: RoleId[] = [chosenRole, ...bots.map((b) => b.role)];
  const isPracticeNight = phase === 'NIGHT';
  const deadBots = bots.filter((b) => !b.alive);
  const aliveCount = 1 + bots.filter((b) => b.alive).length;
  const roleDef = ROLE_REGISTRY[chosenRole];
  const totalPracticeSeconds = PRACTICE_PHASE_SECONDS[phase];
  const isPracticeUrgent =
    totalPracticeSeconds > 0 && practiceSecondsLeft > 0 && practiceSecondsLeft <= 10;

  const canWriteInTab =
    chatTab === 'werewolf'
      ? chosenRole === 'werewolf'
      : chatTab === 'public'
      ? phase !== 'NIGHT'
      : false;

  const stagePlayers: VillageStagePlayer[] = useMemo(() => {
    const list: VillageStagePlayer[] = [
      {
        id: 'you',
        seatNumber: 1,
        username: 'you',
        displayName: playerDisplayName || (lang === 'vi' ? 'Bạn' : 'You'),
        avatarId: playerAvatarId,
        alive: true,
        connected: true,
        isSelf: true,
        badgeRole: showRole ? chosenRole : null,
        speechText: !isPracticeNight ? speechBubbles['you']?.text : undefined,
        reactionEmoji: botReactions['you']?.emoji,
      },
    ];

    bots.forEach((b, idx) => {
      const clickableNight =
        phase === 'NIGHT' &&
        (chosenRole === 'seer' || chosenRole === 'werewolf') &&
        b.alive &&
        !activeAbilityEffect;
      const clickableVote = phase === 'VOTING' && b.alive && !executingBotId;
      const testId = clickableNight
        ? `tutorial-night-${b.name.toLowerCase()}`
        : clickableVote
        ? `tutorial-vote-${b.name.toLowerCase()}`
        : undefined;

      list.push({
        id: b.id,
        seatNumber: idx + 2,
        username: b.name.toLowerCase(),
        displayName: b.name,
        avatarId: b.avatarId,
        alive: b.alive,
        connected: true,
        badgeRole: !b.alive || phase === 'FINISHED' ? b.role : null,
        revealedRole: !b.alive || phase === 'FINISHED' ? b.role : null,
        statusTag: t('tutorialBotTag'),
        statusTagTestId: 'tutorial-bot-badge',
        actionButtonTestId: testId,
        speechText: !isPracticeNight && b.alive ? speechBubbles[b.id]?.text : undefined,
        reactionEmoji: botReactions[b.id]?.emoji,
        onActionClick: clickableNight
          ? () => handleBotNightAction(b)
          : clickableVote
          ? () => handleVoteBot(b)
          : undefined,
      });
    });

    return list;
  }, [
    bots,
    chosenRole,
    phase,
    lang,
    playerDisplayName,
    playerAvatarId,
    showRole,
    executingBotId,
    activeAbilityEffect,
    isPracticeNight,
    speechBubbles,
    botReactions,
    t,
  ]);

  const phaseTitle =
    phase === 'ROLE_REVEAL'
      ? formatPhase('ROLE_ASSIGNMENT', lang)
      : phase === 'NIGHT'
      ? `${formatPhase('NIGHT', lang)} 1`
      : phase === 'DAY_DISCUSSION'
      ? formatPhase('DISCUSSION', lang)
      : phase === 'VOTING'
      ? formatPhase('VOTING', lang)
      : formatPhase('GAME_FINISHED', lang);

  const ringFallback =
    phase === 'ROLE_REVEAL'
      ? 'D1'
      : phase === 'NIGHT'
      ? 'N1'
      : phase === 'DAY_DISCUSSION' || phase === 'VOTING'
      ? 'D2'
      : '★';

  const PlaqueIcon =
    phase === 'VOTING'
      ? Scale
      : phase === 'FINISHED'
      ? CheckCircle2
      : isPracticeNight
      ? Moon
      : Sun;

  const roleCardAccent =
    roleDef.team === 'werewolf'
      ? {
          border: 'rgba(248, 113, 113, 0.58)',
          glow: 'rgba(220, 38, 38, 0.22)',
          pill: 'bg-rose-500/15 border-rose-400/40 text-rose-200',
        }
      : {
          border: 'rgba(240, 185, 64, 0.5)',
          glow: 'rgba(16, 185, 129, 0.16)',
          pill: 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200',
        };

  if (isFullscreenPractice) {
    return (
      <div className="flex-1 w-full min-h-screen md:h-screen flex flex-col" data-testid="learn-screen">
        <RulesDrawer open={rulesOpen} onClose={() => setRulesOpen(false)} />

        <div
          className="relative flex-1 w-full min-h-screen md:h-screen flex flex-col gap-2 p-2 md:p-0 overflow-x-hidden md:overflow-hidden"
          data-testid="tutorial-practice-box"
        >
          {/* 1. FULL-BLEED ANIMATED VILLAGE MAP */}
          <div className="order-2 md:order-none md:absolute md:inset-0 z-0 h-[360px] sm:h-[430px] md:h-full w-full">
            <TownVillageStage
              players={stagePlayers}
              isNight={isPracticeNight}
              phase={phase === 'DAY_DISCUSSION' ? 'DISCUSSION' : phase}
              showVoteStats={phase === 'VOTING'}
              insetHud={isDesktop}
              executingPlayerId={executingBotId}
              executionStage={executionStage}
              abilityEffect={activeAbilityEffect}
            />
          </div>

          <RoleRouletteOverlay
            key={rouletteNonce}
            open={rouletteOpen && phase === 'ROLE_REVEAL'}
            myRole={chosenRole}
            poolRoles={rosterRoles}
            onDismiss={dismissRoulette}
          />

          {/* 2. TOP-LEFT TACTICAL INTEL RAIL */}
          <div className="order-1 md:order-none md:absolute md:top-3 md:left-3 md:w-[238px] lg:w-[288px] xl:w-[308px] z-20 space-y-2 relative">
            <div className="flex items-center gap-1.5">
              <div className="flex-1 min-w-0 hud-surface px-3 py-1.5 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-50 truncate">
                  {playerDisplayName || (lang === 'vi' ? 'Bạn' : 'You')}
                </span>
                <span className="font-retro text-[10px] px-1.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/35 text-amber-300 shrink-0 inline-flex items-center gap-1">
                  <Bot className="w-3 h-3" /> {lang === 'vi' ? 'TẬP' : 'TUT'}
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
                onClick={() => {
                  clearExecutionSequence();
                  enterPhase('SETUP');
                }}
                title={t('resetPracticeBtn')}
                aria-label={t('resetPracticeBtn')}
                className="hud-icon-btn shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  clearExecutionSequence();
                  enterPhase('SETUP');
                  onExitToHome?.();
                }}
                title={lang === 'vi' ? 'Thoát về Sảnh Chính' : 'Back to Hub'}
                aria-label={lang === 'vi' ? 'Thoát về Sảnh Chính' : 'Back to Hub'}
                className="hud-icon-btn shrink-0 text-rose-300 hover:text-rose-200 hover:border-rose-400/50"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>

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
                      ? 'Ghi chú kết quả soi hoặc nghi phạm tại đây...'
                      : 'Record clues and suspects here...'
                  }
                  className="salem-input w-full p-2.5 rounded-lg text-[11px] leading-relaxed"
                />
              </div>
            )}

            {/* Unified Compact Intel Card */}
            <div className="hud-surface overflow-hidden">
              <div className="px-3 py-1.5 border-b border-slate-500/15 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-200">
                  <Users className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>
                    {lang === 'vi' ? 'Còn sống' : 'Alive'}{' '}
                    <strong className="font-retro text-emerald-300 tabular-nums">
                      {aliveCount}/{rosterRoles.length}
                    </strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIntelCollapsed((v) => !v)}
                  className="hud-mini-toggle"
                  aria-label={intelCollapsed ? 'Expand intel' : 'Collapse intel'}
                >
                  {intelCollapsed ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
                </button>
              </div>

              {!intelCollapsed && (
                <div className="grid grid-cols-2 divide-x divide-slate-500/15">
                  <div className="p-2 flex flex-col max-h-[184px] lg:max-h-[224px]">
                    <div className="flex items-center justify-between mb-1.5 px-1">
                      <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                        <Skull className="w-3 h-3 text-rose-400/80" />
                        {lang === 'vi' ? 'Nghĩa trang' : 'Graveyard'}
                      </span>
                      {deadBots.length > 0 && (
                        <span className="text-[10px] font-retro text-rose-300 tabular-nums">
                          {deadBots.length}
                        </span>
                      )}
                    </div>
                    <div className="flex-1 overflow-y-auto hud-scroll space-y-1 pr-0.5 text-[11px]">
                      {deadBots.length === 0 ? (
                        <div className="text-slate-500 italic text-center py-4 text-[10px]">
                          {lang === 'vi' ? 'Chưa có ai mất' : 'No deaths yet'}
                        </div>
                      ) : (
                        deadBots.map((db) => (
                          <div
                            key={db.id}
                            className="px-1.5 py-1 rounded-lg bg-slate-950/60 border border-slate-700/35 leading-tight"
                          >
                            <div className="font-semibold text-slate-100 truncate">{db.name}</div>
                            <div className={`text-[10px] truncate flex items-center gap-1 mt-0.5 ${getFactionTextClass(db.role)}`}>
                              <RoleIconSvg roleId={db.role} className="w-3 h-3 shrink-0" />
                              <span className="truncate">{ROLE_REGISTRY[db.role].name[lang]}</span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="p-2 flex flex-col max-h-[184px] lg:max-h-[224px]">
                    <div className="flex items-center justify-between mb-1.5 px-1">
                      <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                        <Shield className="w-3 h-3 text-violet-300/80" />
                        {lang === 'vi' ? 'Danh sách vai' : 'Role list'}
                      </span>
                      <span className="text-[10px] font-retro text-slate-400 tabular-nums">
                        {rosterRoles.length}
                      </span>
                    </div>
                    <div className="flex-1 overflow-y-auto hud-scroll space-y-1 pr-0.5 text-[11px]">
                      {rosterRoles.map((rid, idx) => {
                        const dead = idx > 0 && !bots[idx - 1]?.alive;
                        return (
                          <div
                            key={`${rid}-${idx}`}
                            className={`flex items-center gap-1.5 px-1 py-0.5 rounded-md truncate ${
                              dead ? 'line-through opacity-60 bg-slate-950/35' : 'bg-slate-900/40'
                            } ${getFactionTextClass(rid)}`}
                          >
                            <RoleIconSvg roleId={rid} className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate font-medium">{ROLE_REGISTRY[rid].name[lang]}</span>
                          </div>
                        );
                      })}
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
          >
            <div className="flex flex-col text-xs space-y-2.5">
              <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-500/20">
                {showRole ? (
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-slate-950/90 border border-amber-400/40 flex items-center justify-center shrink-0 shadow-inner">
                      <RoleIconSvg roleId={chosenRole} className="w-6 h-6" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-chronicle font-black text-base leading-tight text-slate-50 truncate">
                        {roleDef.name[lang]}
                      </div>
                      <span
                        className={`inline-block mt-0.5 px-1.5 py-0.2 rounded-md border text-[10px] font-semibold ${roleCardAccent.pill}`}
                      >
                        {formatTeam(roleDef.team, lang)}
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

              {showRole ? (
                <div className="space-y-2 text-[11px] leading-relaxed">
                  <p className="text-slate-200">{roleDef.abilitySummary[lang]}</p>

                  {nightResult && (
                    <div className="p-2 rounded-xl bg-slate-950/65 border border-sky-400/35 text-sky-300 font-semibold flex items-start gap-1.5">
                      <Search className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{nightResult}</span>
                    </div>
                  )}

                  <div className="pt-2 border-t border-amber-400/20 text-[11px] leading-snug text-slate-300">
                    <span className="font-bold text-amber-300">
                      {lang === 'vi' ? 'Mục tiêu: ' : 'Goal: '}
                    </span>
                    {getRoleGoalText(chosenRole, roleDef.team, lang)}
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
            </div>
          </div>

          {/* 4. BOTTOM-CENTER ARCANA COMMAND DOCK + RADIAL TIMER RING */}
          <div className="order-3 md:order-none md:absolute md:bottom-3 md:left-[284px] md:right-3 lg:left-[360px] lg:right-3 xl:left-1/2 xl:right-auto xl:-translate-x-1/2 xl:w-[500px] z-20">
            <div className="relative overflow-hidden hud-surface-gold px-3 py-2.5 flex items-center gap-3">
              {totalPracticeSeconds > 0 && (
                <div className="absolute top-0 left-0 right-0 h-[2px] bg-slate-800/70 pointer-events-none">
                  <div
                    className={`h-full transition-[width] duration-300 ease-linear ${
                      isPracticeUrgent ? 'bg-rose-500' : isPracticeNight ? 'bg-violet-400' : 'bg-amber-400'
                    }`}
                    style={{
                      width: `${Math.max(
                        0,
                        Math.min(100, (practiceSecondsLeft / totalPracticeSeconds) * 100)
                      )}%`,
                    }}
                  />
                </div>
              )}

              <div
                className={`w-10 h-10 shrink-0 rounded-xl border flex items-center justify-center ${
                  phase === 'VOTING'
                    ? 'bg-amber-500/15 border-amber-400/45 text-amber-300'
                    : isPracticeNight
                    ? 'bg-indigo-500/20 border-violet-400/45 text-sky-300'
                    : phase === 'FINISHED'
                    ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-300'
                    : 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                }`}
              >
                <PlaqueIcon className="w-5 h-5" />
              </div>

              <div className="flex-1 min-w-0 flex flex-col justify-center gap-1 text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-bold text-slate-50 truncate">{phaseTitle}</span>
                  <span className="text-[10px] font-retro px-1.5 py-0.2 rounded-md bg-violet-500/20 border border-violet-400/35 text-violet-200">
                    {phase === 'ROLE_REVEAL'
                      ? '1/3'
                      : phase === 'NIGHT'
                      ? '2/3'
                      : phase === 'DAY_DISCUSSION' || phase === 'VOTING'
                      ? '3/3'
                      : 'OK'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {phase === 'ROLE_REVEAL' && (
                    <button
                      type="button"
                      onClick={handleEnterNight}
                      data-testid="tutorial-enter-night-btn"
                      className="px-3.5 py-1 rounded-lg salem-btn-crimson text-[11px] font-bold shadow"
                    >
                      {lang === 'vi' ? 'Bước vào Đêm 1' : 'Begin Night 1'}
                    </button>
                  )}

                  {phase === 'NIGHT' && chosenRole === 'villager' && (
                    <button
                      type="button"
                      onClick={handleVillagerNightAdvance}
                      data-testid="tutorial-night-continue-btn"
                      className="px-3.5 py-1 rounded-lg wolf-btn-violet text-[11px] font-bold"
                    >
                      {lang === 'vi' ? 'Đón Bình Minh' : 'Advance to Dawn'}
                    </button>
                  )}

                  {phase === 'DAY_DISCUSSION' && (
                    <button
                      type="button"
                      onClick={() => enterPhase('VOTING')}
                      data-testid="tutorial-go-vote-btn"
                      className="px-3.5 py-1 rounded-lg salem-btn-crimson text-[11px] font-bold shadow"
                    >
                      {t('votingTitle')}
                    </button>
                  )}

                  {((phase === 'NIGHT' && chosenRole !== 'villager') || phase === 'VOTING') && (
                    <span className="text-slate-300 font-medium flex items-center gap-1.5 text-[11px]">
                      <Clock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      {executingBotId
                        ? lang === 'vi'
                          ? 'Đang dẫn nghi phạm lên giá treo cổ...'
                          : 'Escorting suspect to the gallows...'
                        : activeAbilityEffect
                        ? lang === 'vi'
                          ? 'Đang thi triển kỹ năng vai trò...'
                          : 'Casting role ability...'
                        : phase === 'NIGHT'
                        ? lang === 'vi'
                          ? 'Bấm chọn ngôi nhà trên bản đồ ngôi làng'
                          : 'Tap a house on the village map'
                        : lang === 'vi'
                        ? 'Bấm chọn nhân vật trong vòng tròn để bỏ phiếu'
                        : 'Tap a character in the town circle to vote'}
                    </span>
                  )}

                  {phase === 'FINISHED' && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-emerald-300 font-semibold text-[11px]">
                        {lang === 'vi' ? 'Hoàn thành tập chơi!' : 'Practice complete!'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          clearExecutionSequence();
                          enterPhase('SETUP');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg wolf-btn-violet text-[11px] font-bold"
                      >
                        <RotateCcw className="w-3 h-3" /> {t('resetPracticeBtn')}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <PhaseTimerRing
                secondsLeft={practiceSecondsLeft}
                totalSeconds={totalPracticeSeconds}
                fallbackLabel={ringFallback}
                isUrgent={isPracticeUrgent}
                isNight={isPracticeNight}
                testId="practice-phase-timer"
                title={
                  lang === 'vi'
                    ? 'Hết giờ tự động chuyển vòng (chống treo máy)'
                    : 'Auto-advances at 0s (anti-AFK)'
                }
              />
            </div>
          </div>

          {/* 5. BOTTOM-LEFT INTERACTIVE TUTORIAL COMMS CONSOLE */}
          <div
            className={`order-5 md:order-none md:absolute md:bottom-3 md:left-3 md:w-[264px] lg:w-[338px] xl:w-[382px] z-20 hud-surface overflow-hidden flex flex-col relative ${
              minChat ? 'h-auto' : 'h-[215px] md:h-[196px] lg:h-[224px] xl:h-[238px]'
            }`}
          >
            {/* Segmented Channel Tabs */}
            <div className="flex items-center bg-slate-950/65 border-b border-slate-500/20 text-[11px] font-semibold px-1 pt-1 gap-0.5">
              <button
                type="button"
                onClick={() => setChatTab('public')}
                data-testid="tutorial-chat-tab-public"
                className={`flex-1 py-1.5 px-2 rounded-t-lg flex items-center justify-center gap-1.5 border-b-2 transition ${
                  chatTab === 'public'
                    ? 'bg-violet-500/18 text-amber-300 border-amber-400'
                    : 'text-slate-400 border-transparent hover:text-slate-100'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{t('tabPublicChat')}</span>
              </button>

              {chosenRole === 'werewolf' && (
                <button
                  type="button"
                  onClick={() => setChatTab('werewolf')}
                  data-testid="tutorial-chat-tab-werewolf"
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

              <button
                type="button"
                onClick={() => setChatTab('log')}
                data-testid="tutorial-chat-tab-log"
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
                <div
                  ref={chatScrollRef}
                  data-testid="tutorial-chat-feed"
                  className="flex-1 overflow-y-auto hud-scroll p-2.5 space-y-1.5 text-xs"
                >
                  {phase === 'FINISHED' && (
                    <div
                      className="p-2.5 rounded-xl bg-emerald-500/12 border border-emerald-400/45 space-y-2"
                      data-testid="tutorial-finished-box"
                    >
                      <div className="flex items-start gap-2 font-semibold text-emerald-200 text-[11px] leading-snug">
                        <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                        <span>{outcomeText}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          clearExecutionSequence();
                          enterPhase('SETUP');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg wolf-btn-violet text-[11px] font-bold"
                      >
                        <RotateCcw className="w-3 h-3" /> {t('resetPracticeBtn')}
                      </button>
                    </div>
                  )}

                  {chatMessages
                    .filter((m) => m.channel === chatTab)
                    .map((m) =>
                      m.tone ? (
                        <div
                          key={m.id}
                          className={`text-[11px] font-medium leading-snug px-2 py-1 rounded-lg border-l-2 ${
                            m.tone === 'danger'
                              ? 'bg-rose-500/10 border-rose-400 text-rose-200'
                              : m.tone === 'warning'
                              ? 'bg-amber-500/10 border-amber-400 text-amber-200'
                              : m.tone === 'success'
                              ? 'bg-emerald-500/10 border-emerald-400 text-emerald-200'
                              : 'bg-slate-800/45 border-violet-400/60 text-slate-200'
                          }`}
                        >
                          <strong className="mr-1">{m.senderName}:</strong>
                          {m.text}
                        </div>
                      ) : (
                        <div key={m.id} className="leading-snug py-0.5 break-words text-[11.5px]">
                          <span
                            className={`font-bold ${
                              m.isSelf
                                ? 'text-violet-300'
                                : chatTab === 'werewolf'
                                ? 'text-rose-300'
                                : 'text-amber-300'
                            }`}
                          >
                            {m.senderName}:{' '}
                          </span>
                          <span className="text-slate-100">{m.text}</span>
                        </div>
                      )
                    )}
                </div>

                {/* Quick Reactions & Preset Tray */}
                {reactionTrayOpen && (
                  <div className="absolute bottom-11 left-2 right-2 z-30 hud-surface-gold p-2 space-y-1.5">
                    <div className="flex flex-wrap gap-1 justify-center">
                      {REACTION_EMOJIS.map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => {
                            showReaction('you', em);
                            appendMessage({
                              channel: chatTab === 'werewolf' ? 'werewolf' : 'public',
                              senderId: 'you',
                              senderName: playerDisplayName || (lang === 'vi' ? 'Bạn' : 'You'),
                              text: em,
                              isSelf: true,
                            });
                            setReactionTrayOpen(false);
                          }}
                          className="w-8 h-8 rounded-lg bg-slate-900/90 hover:bg-violet-600/50 border border-slate-700/60 text-sm flex items-center justify-center transition"
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                    {canWriteInTab && (
                      <div className="flex flex-wrap gap-1 pt-1.5 border-t border-slate-500/20">
                        {QUICK_CHAT_PRESETS.map((q) => (
                          <button
                            key={q.id}
                            type="button"
                            onClick={() => sendTutorialChat(q.text[lang])}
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
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!canWriteInTab) return;
                      sendTutorialChat(chatText);
                    }}
                    className="flex items-center bg-slate-950/80 border-t border-slate-500/20 px-2.5 py-2 gap-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => setReactionTrayOpen((v) => !v)}
                      data-testid="tutorial-quickchat-toggle"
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
                          ? chatTab === 'werewolf'
                            ? lang === 'vi'
                              ? 'Nhắn cho Hang Sói...'
                              : 'Message Pack Chat...'
                            : lang === 'vi'
                            ? 'Thử chat với [BOT HƯỚNG DẪN]...'
                            : 'Chat with [TUTORIAL BOT]...'
                          : lang === 'vi'
                          ? 'Ban đêm chat làng đang khóa'
                          : 'Village chat locked at night'
                      }
                      maxLength={200}
                      data-testid="tutorial-chat-input"
                      className="flex-1 min-w-0 bg-transparent text-xs text-slate-100 placeholder:text-slate-400 focus:outline-none disabled:opacity-50"
                    />
                    <button
                      type="submit"
                      disabled={!canWriteInTab || !chatText.trim()}
                      data-testid="tutorial-chat-send"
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
      </div>
    );
  }

  return (
    <div className="space-y-5" data-testid="learn-screen">
      <RoleDetailModal roleId={inspectRoleId} onClose={() => setInspectRoleId(null)} />

      <div className="salem-panel rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-chronicle text-xl sm:text-2xl font-black text-slate-100 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-amber-400" /> {t('navLearn')}
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            {lang === 'vi'
              ? 'Xem hình nhận diện 13 vai trò, đọc 20 chương hướng dẫn hoặc thực hành chat cùng Bot.'
              : 'Browse visual portraits of all 13 roles, 20 guide chapters, or chat with practice bots.'}
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setSubTab('guide')}
            data-testid="tab-guide"
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              subTab === 'guide' ? 'wolf-btn-violet' : 'salem-btn-oak text-slate-300'
            }`}
          >
            {t('guideTabLabel')}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('practice')}
            data-testid="tab-practice"
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition ${
              subTab === 'practice' ? 'wolf-btn-emerald' : 'salem-btn-oak text-slate-300'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" /> {t('practiceTabLabel')}
          </button>
        </div>
      </div>

      {subTab === 'guide' && (
        <div className="space-y-4">
          {/* 30-Second Visual Quick-Start Strip */}
          <div className="salem-panel rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-sm text-amber-300 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-violet-300" />
                {lang === 'vi' ? 'Hiểu Luật Trong 30 Giây' : 'Understand the Game in 30 Seconds'}
              </h3>
              <button
                type="button"
                onClick={() => setSubTab('practice')}
                className="wolf-btn-emerald px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5" />
                {lang === 'vi' ? 'Vào Tập Chơi Ngay' : 'Try Practice Match'}
              </button>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
              {[
                {
                  step: '1',
                  color: 'text-violet-300 border-violet-400/35',
                  title: lang === 'vi' ? 'Nhận Vai Bí Mật' : 'Get Secret Role',
                  desc:
                    lang === 'vi'
                      ? 'Mỗi người nhận 1 lá bài ẩn từ máy chủ.'
                      : 'Server deals one hidden role card per player.',
                },
                {
                  step: '2',
                  color: 'text-sky-300 border-sky-400/35',
                  title: lang === 'vi' ? 'Ban Đêm Hành Động' : 'Act at Night',
                  desc:
                    lang === 'vi'
                      ? 'Về nhà riêng: Sói cắn, Tiên Tri soi, Bảo Vệ che.'
                      : 'Indoors: Wolves hunt, Seer scans, Guard shields.',
                },
                {
                  step: '3',
                  color: 'text-amber-300 border-amber-400/35',
                  title: lang === 'vi' ? 'Thảo Luận Ban Ngày' : 'Discuss by Day',
                  desc:
                    lang === 'vi'
                      ? 'Ra quảng trường đối chiếu manh mối & chat.'
                      : 'Gather in the plaza, chat, and debate clues.',
                },
                {
                  step: '4',
                  color: 'text-emerald-300 border-emerald-400/35',
                  title: lang === 'vi' ? 'Bỏ Phiếu & Thắng' : 'Vote & Win',
                  desc:
                    lang === 'vi'
                      ? 'Bấm nhân vật để treo cổ nghi phạm và thắng.'
                      : 'Tap a character to vote out wolves and win.',
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className={`salem-well rounded-xl p-3 border ${item.color} space-y-1`}
                >
                  <div className="flex items-center gap-1.5 font-bold text-slate-100">
                    <span className="font-retro text-[11px] px-1.5 py-0.5 rounded bg-slate-900 border border-slate-600/50 text-amber-300">
                      {item.step}
                    </span>
                    <span className="truncate">{item.title}</span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-snug">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* 13-Role Visual Quick-Atlas */}
          <div className="salem-panel rounded-2xl p-4 sm:p-5 space-y-3" data-testid="role-visual-atlas">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-sm text-amber-300 flex items-center gap-1.5">
                  <Shield className="w-4 h-4 text-violet-300" />
                  {lang === 'vi' ? 'Bảng Nhận Diện Nhanh 13 Vai Trò' : 'Visual Atlas: All 13 Roles'}
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {lang === 'vi'
                    ? 'Nhấn vào từng thẻ để xem hình pixel, kỹ năng và hiệu ứng động trong trận.'
                    : 'Click any role tile to preview its pixel portrait, ability, and live VFX.'}
                </p>
              </div>
              <div className="flex items-center gap-2 text-[10px] font-semibold">
                <span className="inline-flex items-center gap-1 text-emerald-300">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  {lang === 'vi' ? 'Dân Làng' : 'Village'}
                </span>
                <span className="inline-flex items-center gap-1 text-rose-300">
                  <span className="w-2 h-2 rounded-full bg-rose-400" />
                  {lang === 'vi' ? 'Ma Sói' : 'Werewolf'}
                </span>
                <span className="inline-flex items-center gap-1 text-sky-300">
                  <span className="w-2 h-2 rounded-full bg-sky-400" />
                  {lang === 'vi' ? 'Đơn Độc' : 'Solo'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-7 gap-2.5">
              {ALL_ROLE_IDS.map((rid) => {
                const role = ROLE_REGISTRY[rid];
                const teamDot =
                  role.team === 'werewolf'
                    ? 'bg-rose-400'
                    : role.team === 'solo'
                    ? 'bg-sky-400'
                    : 'bg-emerald-400';
                return (
                  <button
                    key={rid}
                    type="button"
                    onClick={() => setInspectRoleId(rid)}
                    data-testid={`atlas-role-${rid}`}
                    className="group rounded-xl p-2 bg-slate-950/70 hover:bg-slate-900/90 border border-slate-700/50 hover:border-amber-400/60 transition flex flex-col items-center text-center gap-1.5"
                  >
                    <div className="relative w-14 h-14 rounded-xl overflow-hidden border border-slate-600/40 bg-slate-900 flex items-center justify-center group-hover:scale-105 transition-transform">
                      <TownCharacterPortrait2D
                        avatarId={ROLE_PREVIEW_AVATAR[rid]}
                        username={rid}
                        className="w-full h-full"
                      />
                      <div className="absolute bottom-0.5 right-0.5 w-6 h-6 rounded-md bg-slate-950/92 border border-amber-400/50 flex items-center justify-center shadow">
                        <RoleIconSvg roleId={rid} className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="w-full min-w-0">
                      <div className="flex items-center justify-center gap-1">
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${teamDot}`} />
                        <span className="text-[11px] font-bold text-slate-100 truncate">
                          {role.name[lang]}
                        </span>
                      </div>
                      <span className="text-[9px] text-slate-400">
                        {lang === 'vi'
                          ? role.category === 'core'
                            ? 'Cơ bản'
                            : 'Mở rộng'
                          : role.category === 'core'
                          ? 'Core'
                          : 'Expansion'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Search + Category Filter Pills */}
          <div className="flex flex-col md:flex-row gap-2.5 items-stretch md:items-center">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  lang === 'vi' ? 'Tìm nhanh trong 20 chương...' : 'Search 20 chapters...'
                }
                className="salem-input w-full pl-10 pr-4 py-2.5 rounded-xl text-xs sm:text-sm"
              />
            </div>

            <div className="flex flex-wrap gap-1.5 text-xs">
              {(
                [
                  { id: 'all', label: lang === 'vi' ? 'Tất Cả' : 'All' },
                  { id: 'basics', label: lang === 'vi' ? 'Cơ Bản' : 'Basics' },
                  { id: 'gameplay', label: lang === 'vi' ? 'Đêm & Ngày' : 'Cycle' },
                  { id: 'strategy', label: lang === 'vi' ? 'Chiến Thuật' : 'Tips' },
                  { id: 'examples', label: lang === 'vi' ? 'Ví Dụ & FAQ' : 'FAQ' },
                ] as const
              ).map((cat) => {
                const count =
                  cat.id === 'all'
                    ? BEGINNER_GUIDE_SECTIONS.length
                    : BEGINNER_GUIDE_SECTIONS.filter((s) => s.category === cat.id).length;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setGuideCategory(cat.id)}
                    className={`px-3 py-1.5 rounded-lg font-bold transition ${
                      guideCategory === cat.id
                        ? 'wolf-btn-violet'
                        : 'salem-btn-oak text-slate-300'
                    }`}
                  >
                    {cat.label} ({count})
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-3.5" data-testid="guide-sections-list">
            {filteredSections.map((sec) => (
              <div
                key={sec.id}
                data-testid={`guide-section-${sec.id}`}
                className="salem-panel rounded-2xl p-4 sm:p-5 space-y-2.5 flex flex-col"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-bold text-amber-300 text-sm leading-snug">
                    {sec.title[lang]}
                  </h3>
                  <span className="font-retro text-[10px] px-1.5 py-0.5 rounded bg-violet-500/15 border border-violet-400/30 text-violet-200 shrink-0">
                    {String(sec.id).padStart(2, '0')}
                  </span>
                </div>
                <div className="px-2.5 py-1.5 rounded-lg bg-slate-950/70 border border-slate-700/50 text-[11px] font-semibold text-emerald-300 leading-snug">
                  {sec.tldr[lang]}
                </div>
                <p className="text-xs text-slate-300/90 leading-relaxed flex-1">{sec.body[lang]}</p>

                {sec.roleIds && sec.roleIds.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-700/40">
                    {sec.roleIds.map((rid) => (
                      <button
                        key={rid}
                        type="button"
                        onClick={() => setInspectRoleId(rid)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-950/80 hover:bg-violet-500/20 border border-slate-600/45 hover:border-amber-400/55 text-[10px] font-semibold text-slate-200 transition"
                      >
                        <RoleIconSvg roleId={rid} className="w-3.5 h-3.5 shrink-0" />
                        <span>{ROLE_REGISTRY[rid].name[lang]}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'practice' && (
        <div className="salem-panel rounded-2xl p-4 sm:p-5 space-y-4" data-testid="tutorial-practice-box">
          <div className="salem-well p-3 rounded-xl border border-amber-400/35 text-xs text-amber-200 flex items-center gap-2 font-semibold">
            <Bot className="w-4 h-4 text-amber-300 shrink-0" />
            {lang === 'vi'
              ? `Chế độ tập chơi ngoại tuyến: Có chat trực tiếp, emoji phản ứng và 5 nhân vật máy mang nhãn ${t('tutorialBotTag')}.`
              : `Offline Guided Practice: Includes live chat, emoji reactions, and 5 bots labeled ${t('tutorialBotTag')}.`}
          </div>

          <div className="space-y-4 p-1">
            <div className="text-sm font-bold text-slate-100">
              {lang === 'vi'
                ? 'Chọn vai trò bạn muốn luyện tập:'
                : 'Choose a role to practice:'}
            </div>
            <div className="grid sm:grid-cols-3 gap-3.5">
              {(['seer', 'werewolf', 'villager'] as const).map((r) => {
                const role = ROLE_REGISTRY[r];
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => startPractice(r)}
                    data-testid={`practice-role-${r}`}
                    className="tarot-card-frame salem-card-interactive p-4 text-left flex flex-col gap-3 border-t-2"
                    style={{ borderTopColor: role.accentColor }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="relative w-16 h-20 rounded-xl bg-slate-950/75 border border-slate-600/45 flex items-center justify-center p-1 shrink-0">
                        <TownCharacter2D
                          avatarId={ROLE_PREVIEW_AVATAR[r]}
                          username={r}
                          seatNumber={1}
                          facingCenterAngleDeg={0}
                          isBackView={false}
                          idleBreath
                        />
                        <div className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-lg bg-slate-950 border border-amber-400/60 flex items-center justify-center shadow">
                          <RoleIconSvg roleId={r} className="w-[18px] h-[18px]" />
                        </div>
                      </div>
                      <div className="flex-1 min-w-0 space-y-1">
                        <span
                          className={`inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                            role.team === 'werewolf'
                              ? 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                              : 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                          }`}
                        >
                          {formatTeam(role.team, lang)}
                        </span>
                        <div className="font-chronicle font-black text-base text-amber-300 truncate">
                          {role.name[lang]}
                        </div>
                        <p className="text-[11px] text-slate-300 leading-snug">
                          {role.shortDescription[lang]}
                        </p>
                      </div>
                    </div>

                    <div className="px-2.5 py-1.5 rounded-lg bg-slate-950/65 border border-slate-700/40 text-[11px] text-sky-200 font-medium">
                      {PRACTICE_ROLE_HIGHLIGHT[r][lang]}
                    </div>

                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100 mt-auto pt-0.5">
                      <Play className="w-3.5 h-3.5 text-emerald-400" /> {t('startPracticeBtn')}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
