import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Shuffle,
  SlidersHorizontal,
  Volume2,
  X,
} from 'lucide-react';
import type { AudioSettings } from '../lib/audio';
import { soundEngine } from '../lib/audio';
import {
  SKY_SCENES,
  type ClientPrefs,
  type ServerHealthSnapshot,
} from '../lib/clientPrefs';
import { useI18n } from '../i18n/I18nContext';
import { PixelSkyBackdrop } from './PixelSkyBackdrop';

interface RetroSettingsModalProps {
  open: boolean;
  onClose: () => void;
  prefs: ClientPrefs;
  onUpdatePrefs: (patch: Partial<ClientPrefs>) => void;
  audio: AudioSettings;
  onUpdateAudio: (patch: Partial<AudioSettings>) => void;
  health: ServerHealthSnapshot;
  onRefreshHealth: () => void;
}

export const RetroSettingsModal: React.FC<RetroSettingsModalProps> = ({
  open,
  onClose,
  prefs,
  onUpdatePrefs,
  audio,
  onUpdateAudio,
  health,
  onRefreshHealth,
}) => {
  const { lang } = useI18n();
  const [previewSkyIndex, setPreviewSkyIndex] = useState(prefs.skyIndex);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open) {
      setPreviewSkyIndex(prefs.skyIndex);
    }
  }, [open, prefs.skyIndex]);

  useEffect(() => {
    if (!open) return;
    openerRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const getFocusable = () => {
      if (!dialogRef.current) return [] as HTMLElement[];
      return Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => el.offsetParent !== null);
    };

    const focusables = getFocusable();
    if (focusables.length > 0) {
      focusables[0].focus();
    } else {
      dialogRef.current?.focus();
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab') {
        const items = getFocusable();
        if (items.length === 0) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (openerRef.current && openerRef.current.isConnected) {
        openerRef.current.focus();
      }
    };
  }, [open, onClose]);

  if (!open) return null;

  const isVi = lang === 'vi';
  const volumePct = Math.round((audio.masterVolume ?? 0.55) * 100);
  const scalePct = prefs.autoScale ? 100 : prefs.uiScale;
  const activeSceneMeta = SKY_SCENES[previewSkyIndex] ?? SKY_SCENES[0];
  const isApplied = previewSkyIndex === prefs.skyIndex;

  const handleCycleSky = (delta: number) => {
    const total = SKY_SCENES.length;
    setPreviewSkyIndex((prev) => (prev + delta + total) % total);
  };

  const handleRandomSky = () => {
    const total = SKY_SCENES.length;
    let next = Math.floor(Math.random() * total);
    if (next === previewSkyIndex) {
      next = (previewSkyIndex + 1) % total;
    }
    setPreviewSkyIndex(next);
    onUpdatePrefs({ skyIndex: next });
  };

  const handleApplySky = () => {
    onUpdatePrefs({ skyIndex: previewSkyIndex });
  };

  const StatusPill: React.FC<{ active: boolean }> = ({ active }) => (
    <span
      className={`px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide border ${
        active
          ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
          : 'bg-slate-800/80 border-slate-600/50 text-slate-400'
      }`}
    >
      {active ? (isVi ? 'ĐANG BẬT' : 'ON') : isVi ? 'ĐANG TẮT' : 'OFF'}
    </span>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-[#03050c]/75 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      data-testid="retro-settings-modal"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={isVi ? 'Tùy chỉnh' : 'Settings'}
        className="w-full max-w-[580px] max-h-[92vh] overflow-y-auto rounded-2xl bg-[#0b1020]/95 backdrop-blur-xl border border-violet-400/30 shadow-[0_24px_60px_rgba(0,0,0,0.85)] p-5 text-slate-100"
      >
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 mb-4 border-b border-slate-500/20">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-violet-500/20 border border-violet-400/40 flex items-center justify-center text-violet-300">
              <SlidersHorizontal className="w-4 h-4" />
            </span>
            <h2 className="font-chronicle text-lg sm:text-xl font-bold text-slate-50">
              {isVi ? 'Tùy Chỉnh Hệ Thống' : 'System Preferences'}
            </h2>
          </div>

          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onRefreshHealth}
              title={isVi ? 'Kiểm tra kết nối máy chủ' : 'Refresh server health'}
              className="salem-input px-2.5 py-1 rounded-lg text-xs font-retro font-bold flex items-center gap-1.5 max-w-[320px] whitespace-nowrap cursor-pointer"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  health.online ? 'bg-emerald-400' : 'bg-rose-400'
                }`}
              />
              <span className="text-slate-300">{health.hostLabel}</span>
              <span className={health.online ? 'text-emerald-300' : 'text-rose-300'}>
                {health.online
                  ? health.pingMs !== null
                    ? `${health.pingMs}ms`
                    : 'OK'
                  : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              onClick={onClose}
              data-testid="retro-settings-close"
              aria-label={isVi ? 'Đóng' : 'Close'}
              className="salem-btn-oak w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Audio & Display Sliders */}
        <div className="space-y-4 text-xs sm:text-[13px]">
          <div className="salem-well p-3.5 rounded-xl space-y-3.5">
            {/* Audio Volume */}
            <div className="grid grid-cols-[120px_1fr_44px] sm:grid-cols-[148px_1fr_48px] items-center gap-3 min-w-0">
              <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5 text-violet-300 shrink-0" />
                {isVi ? 'Âm lượng' : 'Volume'}
              </span>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={volumePct}
                data-testid="retro-volume-slider"
                onChange={(e) => {
                  const pct = Number(e.target.value);
                  onUpdateAudio({ masterVolume: pct / 100 });
                  if (pct > 0) soundEngine.playVoteClick();
                }}
                className="wolf-slider"
              />
              <span className="text-right font-retro font-bold tabular-nums text-amber-300">
                {volumePct}%
              </span>
            </div>

            {/* UI Scale */}
            <div className="grid grid-cols-[120px_1fr_44px] sm:grid-cols-[148px_1fr_48px] items-center gap-3 min-w-0">
              <span className="font-semibold text-slate-200">
                {isVi ? 'Tỷ lệ giao diện' : 'UI Scale'}
              </span>
              <input
                type="range"
                min={80}
                max={120}
                step={5}
                value={scalePct}
                data-testid="retro-scale-slider"
                onChange={(e) => {
                  onUpdatePrefs({ uiScale: Number(e.target.value), autoScale: false });
                }}
                className="wolf-slider"
              />
              <span className="text-right font-retro font-bold tabular-nums text-amber-300">
                {scalePct}%
              </span>
            </div>
          </div>

          {/* Toggle Pills */}
          <div className="grid sm:grid-cols-2 gap-2.5">
            <label className="salem-well p-3 rounded-xl flex items-center justify-between gap-2 cursor-pointer select-none hover:border-violet-400/40 transition">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={prefs.autoScale}
                  data-testid="retro-autoscale-checkbox"
                  onChange={(e) => onUpdatePrefs({ autoScale: e.target.checked })}
                  className="w-4 h-4 accent-violet-500 cursor-pointer"
                />
                <span className="font-semibold text-slate-200">
                  {isVi ? 'Tự động căn tỷ lệ' : 'Auto scale UI'}
                </span>
              </div>
              <StatusPill active={prefs.autoScale} />
            </label>

            <label className="salem-well p-3 rounded-xl flex items-center justify-between gap-2 cursor-pointer select-none hover:border-violet-400/40 transition">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={prefs.musicMuted}
                  data-testid="retro-mute-music-checkbox"
                  onChange={(e) => {
                    const checked = e.target.checked;
                    onUpdatePrefs({ musicMuted: checked });
                    onUpdateAudio({ musicMuted: checked });
                  }}
                  className="w-4 h-4 accent-violet-500 cursor-pointer"
                />
                <span className="font-semibold text-slate-200">
                  {isVi ? 'Tắt nhạc nền' : 'Mute music'}
                </span>
              </div>
              <StatusPill active={prefs.musicMuted} />
            </label>

            <label className="sm:col-span-2 salem-well p-3 rounded-xl flex items-center justify-between gap-2 cursor-pointer select-none hover:border-violet-400/40 transition">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={prefs.pauseMusicOnBlur}
                  data-testid="retro-pause-blur-checkbox"
                  onChange={(e) => {
                    const checked = e.target.checked;
                    onUpdatePrefs({ pauseMusicOnBlur: checked });
                    onUpdateAudio({ pauseOnBlur: checked });
                  }}
                  className="w-4 h-4 accent-violet-500 cursor-pointer"
                />
                <span className="font-semibold text-slate-200">
                  {isVi ? 'Tạm dừng nhạc khi rời cửa sổ' : 'Pause music when unfocused'}
                </span>
              </div>
              <StatusPill active={prefs.pauseMusicOnBlur} />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.playDawnBell();
              }}
              className="wolf-btn-violet px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Volume2 className="w-3.5 h-3.5" />
              {isVi ? 'Nghe thử âm thanh' : 'Test Audio'}
            </button>

            <button
              type="button"
              onClick={() => window.location.reload()}
              data-testid="retro-reload-btn"
              className="salem-btn-oak px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5 text-slate-300" />
              {isVi ? 'Làm mới kết nối' : 'Reload client'}
            </button>
          </div>
        </div>

        {/* Atmospheric Forest Mood Selector */}
        <div className="mt-5 pt-4 border-t border-slate-500/20 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold text-slate-200">
            <span className="text-violet-300">
              {isVi ? 'KHÔNG GIAN KHU RỪNG ĐÊM' : 'FOREST ATMOSPHERE'}
            </span>
            <span className="font-retro text-amber-300" data-testid="sky-counter">
              {previewSkyIndex + 1} / {SKY_SCENES.length}
            </span>
            <span className="text-slate-300">{activeSceneMeta.name[lang]}</span>
          </div>

          <div className="relative h-40 sm:h-48 rounded-xl border border-violet-400/30 bg-[#070b14] overflow-hidden shadow-inner">
            <PixelSkyBackdrop skyIndex={previewSkyIndex} className="w-full h-full" />

            <button
              type="button"
              onClick={() => handleCycleSky(-1)}
              data-testid="sky-prev-btn"
              aria-label={isVi ? 'Cảnh trước' : 'Previous sky'}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-slate-950/75 border border-slate-400/30 flex items-center justify-center text-slate-200 hover:bg-violet-600 hover:text-white transition cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => handleCycleSky(1)}
              data-testid="sky-next-btn"
              aria-label={isVi ? 'Cảnh tiếp theo' : 'Next sky'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-slate-950/75 border border-slate-400/30 flex items-center justify-center text-slate-200 hover:bg-violet-600 hover:text-white transition cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={handleRandomSky}
              data-testid="sky-random-btn"
              className="salem-btn-oak px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Shuffle className="w-3.5 h-3.5 text-violet-300" />
              {isVi ? 'Ngẫu nhiên' : 'Random'}
            </button>
            <button
              type="button"
              onClick={handleApplySky}
              disabled={isApplied}
              data-testid="sky-apply-btn"
              className="wolf-btn-violet px-4 py-2 rounded-xl text-xs font-bold disabled:opacity-50"
            >
              {isApplied
                ? isVi
                  ? 'Đang sử dụng'
                  : 'Selected'
                : isVi
                ? 'Áp dụng bầu trời'
                : 'Apply scene'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
