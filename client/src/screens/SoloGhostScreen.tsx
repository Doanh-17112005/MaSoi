import React, { useEffect, useRef, useState } from 'react';
import { generateRandomChunk, pickParagraph, RACING_MAPS } from '@shared/catalog';
import {
  calculateAccuracy,
  calculateProgress,
  calculateWpm,
  countPrefixMatches,
} from '@shared/gameLogic';
import type {
  DifficultyMode,
  GraphicsQuality,
  LanguageMode,
  PlayerPublicState,
  VehicleCustomization,
} from '@shared/types';
import { apiFetch } from '../lib/api';
import { RacingTrack } from '../components/RacingTrack';
import { TypingArea } from '../components/TypingArea';
import { soundEngine } from '../lib/audio';

function safeUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `race-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

interface Props {
  userId: string;
  username: string;
  vehicle: VehicleCustomization;
  bestWpm: number;
  graphicsQuality: GraphicsQuality;
  onRefreshUser: () => void;
}

interface GhostRecord {
  race_id: string;
  wpm: number;
  accuracy: number;
  finish_time_ms: number;
  replay_json: string;
}

export const SoloGhostScreen: React.FC<Props> = ({
  userId,
  username,
  vehicle,
  bestWpm,
  graphicsQuality,
  onRefreshUser,
}) => {
  const [mapId, setMapId] = useState('neon-city');
  const [difficulty, setDifficulty] = useState<DifficultyMode>('normal');
  const [language, setLanguage] = useState<LanguageMode>('en');
  const [timeLimitSec, setTimeLimitSec] = useState<number>(0);
  const [timeLeftSec, setTimeLeftSec] = useState<number | null>(null);
  const [raceKey, setRaceKey] = useState<string>(() => safeUuid());
  const [withAiPacemaker, setWithAiPacemaker] = useState(true);
  const [aiWpm, setAiWpm] = useState(65);
  const [paragraph, setParagraph] = useState(() => pickParagraph('en', 'normal'));
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);
  const [myCorrectChars, setMyCorrectChars] = useState(0);
  const [myProgress, setMyProgress] = useState(0);
  const [myWpm, setMyWpm] = useState(0);
  const [myAcc, setMyAcc] = useState(100);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [totalKeys, setTotalKeys] = useState(0);
  const [aiProgress, setAiProgress] = useState(0);
  const [ghostProgress, setGhostProgress] = useState(0);
  const [ghosts, setGhosts] = useState<GhostRecord[]>([]);
  const [selectedGhostId, setSelectedGhostId] = useState<string>('');
  const [rewardBanner, setRewardBanner] = useState<string | null>(null);
  const replayFramesRef = useRef<Array<{ t: number; p: number }>>([]);
  const mistypedRef = useRef<Record<string, number>>({});

  useEffect(() => {
    apiFetch<{ ghosts: GhostRecord[] }>('/ghosts')
      .then((d) => setGhosts(d.ghosts))
      .catch(() => {});
  }, []);

  const resetRace = (
    nextLang: LanguageMode = language,
    nextDiff: DifficultyMode = difficulty,
    nextLimit: number = timeLimitSec
  ) => {
    setRaceKey(safeUuid());
    setParagraph(pickParagraph(nextLang, nextDiff, 'quick_race', nextLimit > 0));
    setStartedAt(null);
    setFinished(false);
    setTimeLeftSec(nextLimit > 0 ? nextLimit : null);
    setMyCorrectChars(0);
    setMyProgress(0);
    setMyWpm(0);
    setMyAcc(100);
    setCombo(0);
    setMaxCombo(0);
    setTotalKeys(0);
    setAiProgress(0);
    setGhostProgress(0);
    setRewardBanner(null);
    replayFramesRef.current = [];
    mistypedRef.current = {};
  };

  useEffect(() => {
    if (!startedAt || finished) return;
    const selectedGhost = ghosts.find((g) => g.race_id === selectedGhostId);
    let frames: Array<{ t: number; p: number }> = [];
    if (selectedGhost?.replay_json) {
      try {
        frames = JSON.parse(selectedGhost.replay_json);
      } catch {
        frames = [];
      }
    }

    const timer = window.setInterval(() => {
      const elapsed = Date.now() - startedAt;
      if (timeLimitSec > 0) {
        const rem = Math.max(0, Math.ceil((timeLimitSec * 1000 - elapsed) / 1000));
        setTimeLeftSec(rem);
        if (elapsed >= timeLimitSec * 1000) {
          finishSoloRace(myCorrectChars, totalKeys, timeLimitSec * 1000);
          return;
        }
      }
      if (withAiPacemaker) {
        const charsPerMs = (aiWpm * 5) / 60000;
        const pct = Math.min(100, ((charsPerMs * elapsed) / paragraph.length) * 100);
        setAiProgress(pct);
      }
      if (frames.length > 0) {
        const latest = frames.filter((f) => f.t <= elapsed).pop();
        if (latest) setGhostProgress(latest.p);
      }
    }, 150);

    return () => clearInterval(timer);
  }, [startedAt, finished, timeLimitSec, myCorrectChars, totalKeys, withAiPacemaker, aiWpm, paragraph.length, ghosts, selectedGhostId]);

  const finishSoloRace = (correctChars: number, keys: number, elapsedMs: number) => {
    if (finished) return;
    setFinished(true);
    setMyProgress(100);
    soundEngine.playFinish();
    apiFetch<{ coinsEarned: number; xpEarned: number; wpm: number }>('/solo/complete', {
      method: 'POST',
      body: JSON.stringify({
        raceId: safeUuid(),
        mode: selectedGhostId ? 'ghost' : 'solo',
        mapId,
        difficulty,
        language,
        correctChars,
        totalKeystrokes: Math.max(correctChars, keys),
        elapsedMs: Math.max(1000, elapsedMs),
        maxCombo,
        replayFrames: replayFramesRef.current,
        mistypedChars: mistypedRef.current,
      }),
    })
      .then((res) => {
        setRewardBanner(`Completed at ${res.wpm} WPM! +${res.coinsEarned} Rush Coins, +${res.xpEarned} XP`);
        onRefreshUser();
      })
      .catch(() => {});
  };

  const handleProgress = (typedText: string, delta: number, hadError: boolean) => {
    if (finished) return;
    const now = Date.now();
    const start = startedAt ?? now;
    if (!startedAt) setStartedAt(now);

    const matched = countPrefixMatches(paragraph, typedText);
    const nextTotal = Math.max(matched, totalKeys + delta);
    setTotalKeys(nextTotal);
    setMyCorrectChars(matched);

    if (timeLimitSec > 0 && paragraph.length - matched < 100) {
      setParagraph((prev) => `${prev} ${generateRandomChunk(language, difficulty, 45)}`);
    }

    if (hadError && matched < paragraph.length) {
      const expectedChar = paragraph[matched];
      mistypedRef.current[expectedChar] = (mistypedRef.current[expectedChar] || 0) + 1;
      setCombo(0);
    } else {
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      setMaxCombo((m) => Math.max(m, nextCombo));
    }

    const elapsed = Math.max(500, now - start);
    const wpm = calculateWpm(matched, elapsed);
    const acc = calculateAccuracy(matched, nextTotal);
    const prog =
      timeLimitSec > 0
        ? Math.min(99, Math.round((matched / Math.max(200, timeLimitSec * 6)) * 100))
        : calculateProgress(matched, paragraph.length);
    setMyWpm(wpm);
    setMyAcc(acc);
    setMyProgress(prog);

    replayFramesRef.current.push({ t: now - start, p: prog });

    if (timeLimitSec === 0 && matched >= paragraph.length) {
      finishSoloRace(matched, nextTotal, elapsed);
    }
  };

  const players: PlayerPublicState[] = [
    {
      id: userId,
      username,
      isHost: true,
      isReady: true,
      connected: true,
      typedLength: 0,
      correctChars: 0,
      totalKeystrokes: totalKeys,
      progress: myProgress,
      wpm: myWpm,
      accuracy: myAcc,
      combo,
      maxCombo,
      nitroActive: combo >= 15 && myWpm >= 35,
      finished,
      finishTimeMs: null,
      rank: null,
      vehicle,
    },
  ];

  if (selectedGhostId) {
    players.push({
      id: 'pb-ghost',
      username: 'PB Ghost (Replay)',
      isHost: false,
      isReady: true,
      connected: true,
      typedLength: 0,
      correctChars: 0,
      totalKeystrokes: 0,
      progress: ghostProgress,
      wpm: ghosts.find((g) => g.race_id === selectedGhostId)?.wpm || 0,
      accuracy: 100,
      combo: 0,
      maxCombo: 0,
      nitroActive: false,
      finished: ghostProgress >= 100,
      finishTimeMs: null,
      rank: null,
      vehicle: { ...vehicle, bodyColor: '#a855f7' },
    });
  }

  if (withAiPacemaker) {
    players.push({
      id: 'ai-pacemaker',
      username: `AI Pacemaker (${aiWpm} WPM)`,
      isHost: false,
      isReady: true,
      connected: true,
      typedLength: 0,
      correctChars: 0,
      totalKeystrokes: 0,
      progress: aiProgress,
      wpm: aiWpm,
      accuracy: 100,
      combo: 0,
      maxCombo: 0,
      nitroActive: false,
      finished: aiProgress >= 100,
      finishTimeMs: null,
      rank: null,
      vehicle: {
        vehicleId: 'starter-volt',
        bodyColor: '#64748b',
        wheelStyle: 'stock',
        decalId: 'none',
        stripeStyle: 'none',
        effectId: 'standard',
      },
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-slate-900 border border-slate-800 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={mapId}
            onChange={(e) => setMapId(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-slate-200"
          >
            {RACING_MAPS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <select
            value={difficulty}
            onChange={(e) => {
              const next = e.target.value as DifficultyMode;
              setDifficulty(next);
              resetRace(language, next);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-slate-200"
          >
            <option value="beginner">Beginner</option>
            <option value="normal">Normal</option>
            <option value="advanced">Advanced</option>
            <option value="expert">Expert</option>
          </select>
          <select
            value={language}
            onChange={(e) => {
              const next = e.target.value as LanguageMode;
              setLanguage(next);
              resetRace(next, difficulty, timeLimitSec);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-slate-200"
          >
            <option value="en">English</option>
            <option value="vi">Tiếng Việt (Có dấu)</option>
            <option value="bilingual">Song ngữ (EN + VI)</option>
          </select>
          <select
            value={timeLimitSec}
            onChange={(e) => {
              const next = Number(e.target.value);
              setTimeLimitSec(next);
              resetRace(language, difficulty, next);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-slate-200"
          >
            <option value={0}>Đủ đoạn văn</option>
            <option value={30}>Vô tận 30s</option>
            <option value={60}>Vô tận 60s</option>
            <option value={120}>Vô tận 120s</option>
          </select>
          <select
            value={selectedGhostId}
            onChange={(e) => setSelectedGhostId(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-slate-200"
          >
            <option value="">No Personal Ghost</option>
            {ghosts.map((g) => (
              <option key={g.race_id} value={g.race_id}>
                Ghost: {g.wpm} WPM ({g.accuracy}%)
              </option>
            ))}
          </select>
          <label className="flex items-center gap-1.5 text-slate-300">
            <input
              type="checkbox"
              checked={withAiPacemaker}
              onChange={(e) => setWithAiPacemaker(e.target.checked)}
            />
            AI Pacemaker
          </label>
          {withAiPacemaker && (
            <input
              type="number"
              min={20}
              max={150}
              value={aiWpm}
              onChange={(e) => setAiWpm(Number(e.target.value) || 60)}
              className="w-16 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-slate-200"
            />
          )}
        </div>
        <button
          type="button"
          onClick={() => resetRace()}
          className="px-3.5 py-1.5 rounded-lg bg-sky-500 text-slate-950 font-bold"
        >
          New Track
        </button>
      </div>

      <RacingTrack
        mapId={mapId}
        players={players}
        currentUserId={userId}
        isRacing={Boolean(startedAt) && !finished}
        countdownSeconds={null}
        graphicsQuality={graphicsQuality}
      />

      {rewardBanner && (
        <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-sm font-semibold">
          {rewardBanner}
        </div>
      )}

      <TypingArea
        paragraph={paragraph}
        raceKey={raceKey}
        disabled={finished}
        wpm={myWpm}
        accuracy={myAcc}
        combo={combo}
        nitroActive={combo >= 15 && myWpm >= 35}
        bestWpm={bestWpm}
        timeLeftSec={timeLeftSec}
        onProgress={handleProgress}
      />
    </div>
  );
};
