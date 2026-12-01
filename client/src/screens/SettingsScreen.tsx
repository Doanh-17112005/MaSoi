import React from 'react';
import type { GraphicsQuality } from '@shared/types';
import { soundEngine, type AudioSettings } from '../lib/audio';
import { Maximize2, Sliders } from 'lucide-react';

interface Props {
  graphicsQuality: GraphicsQuality;
  setGraphicsQuality: (q: GraphicsQuality) => void;
  reducedMotion: boolean;
  setReducedMotion: (v: boolean) => void;
  audio: AudioSettings;
  setAudio: (a: AudioSettings) => void;
}

export const SettingsScreen: React.FC<Props> = ({
  graphicsQuality,
  setGraphicsQuality,
  reducedMotion,
  setReducedMotion,
  audio,
  setAudio,
}) => {
  const updateAudio = (patch: Partial<AudioSettings>) => {
    const next = { ...audio, ...patch };
    soundEngine.settings = next;
    setAudio(next);
  };

  return (
    <div className="max-w-2xl rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-5">
      <h2 className="text-lg font-bold text-white flex items-center gap-2">
        <Sliders className="w-5 h-5 text-sky-400" /> Game & Performance Settings
      </h2>

      <div className="space-y-3">
        <div>
          <label className="text-xs text-slate-400">
            Master Volume ({Math.round(audio.masterVolume * 100)}%)
          </label>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={audio.masterVolume}
            onChange={(e) => updateAudio({ masterVolume: Number(e.target.value) })}
            className="w-full"
          />
        </div>
        <div>
          <label className="text-xs text-slate-400">
            Music Volume ({Math.round(audio.musicVolume * 100)}%)
          </label>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={audio.musicVolume}
            onChange={(e) => updateAudio({ musicVolume: Number(e.target.value) })}
            className="w-full"
          />
        </div>
        <div>
          <label className="text-xs text-slate-400">
            SFX Volume ({Math.round(audio.sfxVolume * 100)}%)
          </label>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={audio.sfxVolume}
            onChange={(e) => updateAudio({ sfxVolume: Number(e.target.value) })}
            className="w-full"
          />
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-xs font-bold uppercase text-slate-400">Graphics Quality</div>
        <div className="flex gap-2">
          {(['low', 'medium', 'high'] as const).map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setGraphicsQuality(q)}
              className={`px-4 py-2 rounded-xl text-xs font-bold capitalize border ${
                graphicsQuality === q
                  ? 'bg-sky-500 text-slate-950 border-sky-400'
                  : 'bg-slate-950 text-slate-300 border-slate-800'
              }`}
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-slate-800">
        <label className="flex items-center gap-2 text-sm text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={reducedMotion}
            onChange={(e) => setReducedMotion(e.target.checked)}
          />
          Reduced Motion (Accessibility)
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
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-white"
        >
          <Maximize2 className="w-3.5 h-3.5" /> Toggle Fullscreen
        </button>
      </div>
    </div>
  );
};
