import React, { useEffect, useRef, useState } from 'react';
import { countPrefixMatches } from '@shared/gameLogic';
import { Flame, ShieldAlert } from 'lucide-react';
import { soundEngine } from '../lib/audio';

interface TypingAreaProps {
  paragraph: string;
  raceKey?: string | null;
  disabled: boolean;
  wpm: number;
  accuracy: number;
  combo: number;
  nitroActive: boolean;
  bestWpm?: number;
  timeLeftSec?: number | null;
  onProgress: (typedText: string, keystrokeDelta: number, hadError: boolean) => void;
}

export const TypingArea: React.FC<TypingAreaProps> = ({
  paragraph,
  raceKey,
  disabled,
  wpm,
  accuracy,
  combo,
  nitroActive,
  bestWpm,
  timeLeftSec,
  onProgress,
}) => {
  const [typed, setTyped] = useState('');
  const [pasteWarning, setPasteWarning] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const prevLenRef = useRef(0);
  const prevParagraphRef = useRef(paragraph);

  useEffect(() => {
    const prevP = prevParagraphRef.current;
    prevParagraphRef.current = paragraph;
    // Only reset typed input if this is a brand new paragraph (not an endless append)
    if (!paragraph.startsWith(prevP.slice(0, 20))) {
      setTyped('');
      prevLenRef.current = 0;
    }
  }, [paragraph, raceKey]);

  useEffect(() => {
    setTyped('');
    prevLenRef.current = 0;
  }, [raceKey]);

  useEffect(() => {
    if (!disabled) {
      inputRef.current?.focus();
    }
  }, [disabled, paragraph]);

  const matchedLen = countPrefixMatches(paragraph, typed);
  const hasError = typed.length > matchedLen;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (disabled) return;
    const next = e.target.value;
    const delta = next.length - prevLenRef.current;

    // Client-side paste burst guard
    if (delta > 15) {
      setPasteWarning(true);
      setTimeout(() => setPasteWarning(false), 2000);
      return;
    }

    prevLenRef.current = next.length;
    setTyped(next);

    const nextMatched = countPrefixMatches(paragraph, next);
    const err = next.length > nextMatched;
    if (err) soundEngine.playError();
    else if (delta > 0) soundEngine.playKey();

    onProgress(next, Math.max(1, Math.abs(delta)), err);
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    setPasteWarning(true);
    setTimeout(() => setPasteWarning(false), 2000);
  };

  return (
    <div
      className="rounded-2xl bg-slate-900/90 border border-slate-700/80 p-5 shadow-xl cursor-text"
      onClick={() => inputRef.current?.focus()}
    >
      {/* Live Telemetry Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-800">
        <div className="flex items-center gap-4 text-sm font-mono">
          <div>
            <span className="text-slate-400">WPM: </span>
            <span className="text-sky-400 font-bold text-lg" data-testid="live-wpm">
              {wpm}
            </span>
          </div>
          <div>
            <span className="text-slate-400">ACC: </span>
            <span className="text-emerald-400 font-bold text-lg">{accuracy}%</span>
          </div>
          <div>
            <span className="text-slate-400">COMBO: </span>
            <span className="text-amber-400 font-bold text-lg">{combo}</span>
          </div>
          {typeof timeLeftSec === 'number' && (
            <div className="px-2.5 py-0.5 rounded-lg bg-orange-500/20 border border-orange-500/40 text-orange-300 font-bold">
              ⏱ {timeLeftSec}s
            </div>
          )}
          {typeof bestWpm === 'number' && bestWpm > 0 && (
            <div className="text-xs text-slate-400">PB: {bestWpm} WPM</div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {nitroActive && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-orange-500/20 border border-orange-500 text-orange-300 text-xs font-bold animate-pulse">
              <Flame className="w-3.5 h-3.5" /> NITRO ACTIVE
            </span>
          )}
          {pasteWarning && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/20 border border-rose-500 text-rose-300 text-xs font-semibold">
              <ShieldAlert className="w-3.5 h-3.5" /> Paste blocked!
            </span>
          )}
        </div>
      </div>

      {/* Paragraph Display */}
      <div
        className="font-mono text-lg leading-relaxed tracking-wide select-none mb-4 break-words max-h-40 overflow-y-auto pr-2"
        data-testid="race-paragraph"
      >
        <span className="text-emerald-400 bg-emerald-500/10 rounded-xs">
          {paragraph.slice(0, matchedLen)}
        </span>
        {hasError && (
          <span className="text-rose-400 bg-rose-500/25 underline decoration-rose-500">
            {paragraph.slice(matchedLen, typed.length)}
          </span>
        )}
        {!hasError && matchedLen < paragraph.length && (
          <span className="bg-sky-500/35 text-white border-b-2 border-sky-400">
            {paragraph[matchedLen]}
          </span>
        )}
        <span className="text-slate-400">
          {paragraph.slice(hasError ? typed.length : matchedLen + 1)}
        </span>
      </div>

      {/* Typing Input */}
      <input
        ref={inputRef}
        type="text"
        value={typed}
        onChange={handleChange}
        onPaste={handlePaste}
        disabled={disabled}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        placeholder={disabled ? 'Waiting for race start...' : 'Start typing here...'}
        data-testid="typing-input"
        className={`w-full px-4 py-3 rounded-xl bg-slate-950 border text-base font-mono focus:outline-none transition ${
          hasError
            ? 'border-rose-500 text-rose-200'
            : 'border-slate-700 focus:border-sky-500 text-slate-100'
        } disabled:opacity-50`}
      />
    </div>
  );
};
