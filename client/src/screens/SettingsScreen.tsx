import React, { useState } from 'react';
import { soundEngine, type AudioSettings } from '../lib/audio';
import {
  getHostAndPort,
  measureServerHealth,
  SKY_SCENES,
  type ClientPrefs,
  type ServerHealthSnapshot,
} from '../lib/clientPrefs';
import { useI18n } from '../i18n/I18nContext';
import { PixelSkyBackdrop } from '../components/PixelSkyBackdrop';
import { RetroSettingsModal } from '../components/RetroSettingsModal';
import { Maximize2, Sliders, Sparkles, Volume2 } from 'lucide-react';

interface Props {
  reducedMotion: boolean;
  setReducedMotion: (v: boolean) => void;
  audio: AudioSettings;
  setAudio: (a: AudioSettings) => void;
  prefs: ClientPrefs;
  onUpdatePrefs: (patch: Partial<ClientPrefs>) => void;
}

export const SettingsScreen: React.FC<Props> = ({
  reducedMotion,
  setReducedMotion,
  audio,
  setAudio,
  prefs,
  onUpdatePrefs,
}) => {
  const { lang, setLang, t } = useI18n();
  const [retroOpen, setRetroOpen] = useState(false);
  const [health, setHealth] = useState<ServerHealthSnapshot>(() => ({
    online: true,
    pingMs: null,
    ...getHostAndPort(),
  }));

  const refreshHealth = async () => {
    const snap = await measureServerHealth();
    setHealth(snap);
  };

  const handleOpenRetro = () => {
    refreshHealth();
    setRetroOpen(true);
  };

  const updateAudio = (patch: Partial<AudioSettings>) => {
    const next = soundEngine.updateSettings(patch);
    setAudio(next);
  };

  const sceneMeta = SKY_SCENES[prefs.skyIndex] ?? SKY_SCENES[0];

  return (
    <div className="max-w-2xl salem-panel rounded-2xl p-6 space-y-6">
      <h2 className="font-chronicle text-xl font-black text-slate-50 flex items-center gap-2">
        <Sliders className="w-5 h-5 text-violet-300" /> {t('settingsTitle')}
      </h2>

      {/* Language */}
      <div className="space-y-2">
        <div className="text-xs font-bold text-slate-300">{t('languageLabel')}</div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setLang('en')}
            data-testid="settings-lang-en"
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              lang === 'en' ? 'wolf-btn-violet' : 'salem-btn-oak text-slate-300'
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => setLang('vi')}
            data-testid="settings-lang-vi"
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              lang === 'vi' ? 'wolf-btn-violet' : 'salem-btn-oak text-slate-300'
            }`}
          >
            Tiếng Việt
          </button>
        </div>
      </div>

      {/* Audio */}
      <div className="space-y-3 pt-3 border-t border-slate-500/20">
        <div>
          <label className="text-xs text-slate-200 font-semibold">
            {lang === 'vi' ? 'Âm Lượng Tổng' : 'Master Volume'} (
            {Math.round(audio.masterVolume * 100)}%)
          </label>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={audio.masterVolume}
            onChange={(e) => updateAudio({ masterVolume: Number(e.target.value) })}
            className="wolf-slider mt-1"
          />
        </div>
        <div>
          <label className="text-xs text-slate-200 font-semibold">
            {lang === 'vi' ? 'Âm Lượng Hiệu Ứng' : 'SFX Volume'} (
            {Math.round(audio.sfxVolume * 100)}%)
          </label>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={audio.sfxVolume}
            onChange={(e) => updateAudio({ sfxVolume: Number(e.target.value) })}
            className="wolf-slider mt-1"
          />
        </div>
        <button
          type="button"
          onClick={() => soundEngine.playDawnBell()}
          className="salem-btn-oak inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-amber-300 font-semibold"
        >
          <Volume2 className="w-3.5 h-3.5" /> {lang === 'vi' ? 'Thử Âm Thanh' : 'Test Audio'}
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-500/20">
        <label className="flex items-center gap-2 text-sm text-slate-100 cursor-pointer">
          <input
            type="checkbox"
            checked={reducedMotion}
            onChange={(e) => setReducedMotion(e.target.checked)}
            data-testid="reduced-motion-checkbox"
            className="w-4 h-4 accent-violet-500"
          />
          <span>{t('reducedMotionLabel')}</span>
        </label>

        <button
          type="button"
          onClick={() => {
            if (!document.fullscreenElement) {
              document.documentElement.requestFullscreen().catch(() => {});
            } else {
              document.exitFullscreen().catch(() => {});
            }
          }}
          className="salem-btn-oak inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-slate-100"
        >
          <Maximize2 className="w-3.5 h-3.5" /> {t('fullscreenBtn')}
        </button>
      </div>

      {/* Night Sky & Interface Mood */}
      <div className="pt-4 border-t border-slate-500/20 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-violet-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              {lang === 'vi' ? 'Bầu Trời Đêm & Giao Diện' : 'Night Sky & Interface'}
            </div>
            <div className="text-xs text-slate-400 mt-0.5">
              {lang === 'vi'
                ? `Cảnh ${prefs.skyIndex + 1}/8 (${sceneMeta.name.vi}) • Tỷ lệ: ${
                    prefs.autoScale ? 'Tự động' : `${prefs.uiScale}%`
                  }`
                : `Scene ${prefs.skyIndex + 1}/8 (${sceneMeta.name.en}) • UI Scale: ${
                    prefs.autoScale ? 'Auto' : `${prefs.uiScale}%`
                  }`}
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenRetro}
            data-testid="settings-open-retro-btn"
            className="wolf-btn-violet px-3.5 py-1.5 rounded-lg text-xs font-bold"
          >
            {lang === 'vi' ? 'Tùy Chỉnh Bầu Trời & Giao Diện' : 'Customize Sky & UI'}
          </button>
        </div>

        <div className="h-28 rounded-xl overflow-hidden border border-violet-400/30">
          <PixelSkyBackdrop skyIndex={prefs.skyIndex} className="w-full h-full" />
        </div>
      </div>

      <RetroSettingsModal
        open={retroOpen}
        onClose={() => setRetroOpen(false)}
        prefs={prefs}
        onUpdatePrefs={onUpdatePrefs}
        audio={audio}
        onUpdateAudio={updateAudio}
        health={health}
        onRefreshHealth={refreshHealth}
      />
    </div>
  );
};
