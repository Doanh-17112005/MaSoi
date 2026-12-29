import React, { useRef, useState, useEffect } from 'react';
import {
  Bot,
  Eye,
  EyeOff,
  KeyRound,
  Languages,
  Lock,
  Maximize2,
  Minimize2,
  Moon,
  Plus,
  RefreshCw,
  Settings,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  User,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AVATAR_CATALOG } from '@shared/werewolfRules';
import { apiFetch, setStoredToken } from '../lib/api';
import { soundEngine, type AudioSettings } from '../lib/audio';
import {
  getHostAndPort,
  measureServerHealth,
  resizeImageFileToAvatarDataUrl,
  type ClientPrefs,
  type ServerHealthSnapshot,
} from '../lib/clientPrefs';
import { useI18n } from '../i18n/I18nContext';
import { PixelSkyBackdrop } from '../components/PixelSkyBackdrop';
import { RetroSettingsModal } from '../components/RetroSettingsModal';
import { TownCharacterPortrait2D } from '../components/TownCharacter2D';

interface AuthScreenProps {
  pendingJoinCode?: string | null;
  onAuthed: (token: string) => void;
  prefs: ClientPrefs;
  onUpdatePrefs: (patch: Partial<ClientPrefs>) => void;
  audio: AudioSettings;
  onUpdateAudio: (patch: Partial<AudioSettings>) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  pendingJoinCode,
  onAuthed,
  prefs,
  onUpdatePrefs,
  audio,
  onUpdateAudio,
}) => {
  const { lang, setLang, t } = useI18n();
  const isVi = lang === 'vi';

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [previewAvatarId, setPreviewAvatarId] = useState<string>(AVATAR_CATALOG[0].id);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [avatarMsg, setAvatarMsg] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(
    () => typeof document !== 'undefined' && Boolean(document.fullscreenElement)
  );
  const [health, setHealth] = useState<ServerHealthSnapshot>(() => ({
    online: false,
    pingMs: null,
    ...getHostAndPort(),
  }));

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const usernameInputRef = useRef<HTMLInputElement | null>(null);

  const refreshHealth = async () => {
    const snap = await measureServerHealth();
    setHealth(snap);
  };

  useEffect(() => {
    refreshHealth();
    soundEngine.enableMusicOnGesture();
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const handleToggleMusicMute = () => {
    const nextMuted = !prefs.musicMuted;
    onUpdatePrefs({ musicMuted: nextMuted });
    onUpdateAudio({ musicMuted: nextMuted });
  };

  const handleAvatarSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAvatarMsg('');
    try {
      const dataUrl = await resizeImageFileToAvatarDataUrl(file);
      onUpdatePrefs({ customAvatarDataUrl: dataUrl });
      soundEngine.playVoteClick();
    } catch (err) {
      setAvatarMsg(
        isVi ? 'Không thể đọc tệp ảnh hợp lệ.' : (err as Error).message || 'Invalid image.'
      );
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'register' ? '/auth/register' : '/auth/login';
      const data = await apiFetch<{ token: string }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(
          mode === 'register'
            ? { username, password, preferredLang: lang, avatarId: previewAvatarId }
            : { username, password, preferredLang: lang }
        ),
      });
      setStoredToken(data.token);
      onAuthed(data.token);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const selectedAvatarMeta =
    AVATAR_CATALOG.find((a) => a.id === previewAvatarId) ?? AVATAR_CATALOG[0];

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden flex flex-col justify-between text-slate-100">
      {/* Full-Bleed Moonlit Dark-Forest Artwork */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <PixelSkyBackdrop skyIndex={prefs.skyIndex} />
      </div>

      {/* Top Glass Header Utility Bar */}
      <header className="relative z-20 w-full bg-[#070b14]/75 backdrop-blur-xl border-b border-slate-400/15">
        <div className="max-w-6xl mx-auto px-3 sm:px-5 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-600/80 to-indigo-900 border border-violet-300/40 flex items-center justify-center shadow-[0_0_16px_rgba(124,58,237,0.45)] shrink-0">
              <Moon className="w-4 h-4 text-amber-300" />
            </span>
            <div className="min-w-0">
              <div className="font-chronicle text-sm sm:text-base font-black tracking-tight text-slate-50 truncate">
                {isVi ? 'Ma Sói Online' : 'Werewolf Online'}
              </div>
              <div className="text-[10px] text-slate-400 hidden sm:block truncate">
                {isVi ? 'Đêm Trăng Máu • Suy Luận Đa Người Chơi' : 'Moonlit Social Deduction Arena'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900/85 border border-slate-500/25 text-[11px] font-retro"
              title={`${health.host}:${health.port}`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  health.online ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-rose-400'
                }`}
              />
              <span className="text-slate-300" data-testid="auth-ping-readout">
                {health.pingMs !== null ? `${health.pingMs} ms` : '— ms'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'vi' : 'en')}
              data-testid="auth-lang-toggle"
              title={isVi ? 'Chuyển ngôn ngữ (VI/EN)' : 'Switch Language (EN/VI)'}
              className="salem-btn-oak h-8 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-bold text-amber-300"
            >
              <Languages className="w-3.5 h-3.5" />
              <span>{lang.toUpperCase()}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleMusicMute}
              data-testid="auth-music-toggle"
              title={
                prefs.musicMuted
                  ? isVi
                    ? 'Bật nhạc'
                    : 'Unmute music'
                  : isVi
                  ? 'Tắt nhạc'
                  : 'Mute music'
              }
              aria-label={prefs.musicMuted ? 'Unmute' : 'Mute'}
              className="salem-btn-oak w-8 h-8 rounded-lg flex items-center justify-center"
            >
              {prefs.musicMuted ? (
                <VolumeX className="w-4 h-4 text-rose-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-emerald-400" />
              )}
            </button>

            <button
              type="button"
              onClick={handleToggleFullscreen}
              data-testid="auth-fullscreen-btn"
              title={isVi ? 'Toàn màn hình' : 'Fullscreen'}
              aria-label={isVi ? 'Toàn màn hình' : 'Fullscreen'}
              className="salem-btn-oak w-8 h-8 rounded-lg flex items-center justify-center hidden sm:inline-flex"
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4 text-slate-300" />
              ) : (
                <Maximize2 className="w-4 h-4 text-slate-300" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              data-testid="auth-settings-btn"
              title={isVi ? 'Tùy chỉnh' : 'Settings'}
              aria-label={isVi ? 'Tùy chỉnh' : 'Settings'}
              className="wolf-btn-violet h-8 px-3 rounded-lg flex items-center gap-1.5 text-xs font-bold"
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isVi ? 'Tùy chỉnh' : 'Settings'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Centered Obsidian Sanctuary */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-3 py-6 sm:py-8">
        <div className="w-full max-w-[920px] space-y-5">
          {/* Pending Room Invite Alert */}
          {pendingJoinCode && (
            <div className="salem-panel rounded-xl px-4 py-2.5 border-amber-400/45 flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-200 font-semibold flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                {t('inviteBanner')}:
              </span>
              <span className="px-2.5 py-0.5 rounded-lg bg-amber-400/20 border border-amber-400/50 font-retro font-bold text-amber-300 tracking-widest">
                {pendingJoinCode}
              </span>
            </div>
          )}

          {/* Atmospheric Hero Wordmark */}
          <div className="text-center space-y-2">
            <h1 className="font-chronicle text-3xl sm:text-5xl font-black tracking-tight bg-gradient-to-b from-slate-50 via-slate-200 to-amber-200 bg-clip-text text-transparent drop-shadow-[0_4px_18px_rgba(0,0,0,0.8)]">
              {isVi ? 'MA SÓI ONLINE' : 'WEREWOLF ONLINE'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300/90 max-w-xl mx-auto">
              {isVi
                ? 'Ngôi làng chìm trong sương mù. Hãy nhập vai, truy tìm bầy Sói ẩn mình và bảo vệ bình minh.'
                : 'Mist settles over Duskwood. Claim your hidden role, outwit the pack, and survive until dawn.'}
            </p>
          </div>

          {/* Primary Frosted Glass Card: Hồ Sơ Người Chơi (Left) + Đăng Nhập / Đăng Ký (Right) */}
          <section className="salem-panel rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12">
            {/* Left 6 Cols: Hồ Sơ Người Chơi & 8-Character Avatar Grid (matching video layout) */}
            <div className="md:col-span-6 p-5 sm:p-6 flex flex-col justify-between gap-4 border-b md:border-b-0 md:border-r border-slate-500/20 bg-slate-950/30">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-violet-500/20 border border-violet-400/40 flex items-center justify-center text-violet-300">
                      <Shield className="w-4 h-4" />
                    </span>
                    <h2 className="font-bold text-sm sm:text-base text-slate-100">
                      {isVi ? 'Hồ Sơ Người Chơi' : 'Villager Identity'}
                    </h2>
                  </div>
                  <span className="text-[11px] font-retro px-2 py-0.5 rounded-full bg-slate-800/90 border border-slate-600/40 text-amber-300">
                    {selectedAvatarMeta.label[lang]}
                  </span>
                </div>

                {/* Active Portrait Frame + Photo Upload Controls */}
                <div className="salem-well rounded-xl p-3 flex items-center gap-3.5">
                  <div className="w-16 h-16 rounded-xl border-2 border-violet-400/75 bg-[#0a1020] flex items-center justify-center overflow-hidden shadow-[0_0_20px_rgba(139,92,246,0.3)] shrink-0">
                    {prefs.customAvatarDataUrl ? (
                      <img
                        src={prefs.customAvatarDataUrl}
                        alt="Avatar preview"
                        className="w-full h-full object-cover"
                        data-testid="auth-avatar-img"
                      />
                    ) : (
                      <TownCharacterPortrait2D
                        avatarId={previewAvatarId}
                        seatNumber={1}
                        isNight={true}
                        className="w-full h-full"
                      />
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="text-xs font-bold text-slate-200">
                      {isVi ? 'Ảnh đại diện tùy chọn' : 'Custom Portrait'}
                    </div>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarSelected}
                      className="hidden"
                      data-testid="auth-avatar-input"
                    />

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        data-testid="auth-upload-avatar-btn"
                        className="salem-btn-oak px-2.5 py-1 rounded-lg text-xs font-semibold text-violet-200 inline-flex items-center gap-1.5"
                      >
                        <Upload className="w-3.5 h-3.5 text-violet-300" />
                        <span>{isVi ? 'Tải ảnh' : 'Upload Photo'}</span>
                      </button>

                      {prefs.customAvatarDataUrl && (
                        <button
                          type="button"
                          onClick={() => onUpdatePrefs({ customAvatarDataUrl: null })}
                          data-testid="auth-clear-avatar-btn"
                          title={isVi ? 'Xóa ảnh' : 'Remove photo'}
                          className="salem-btn-oak px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-300 inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>{isVi ? 'Xóa' : 'Clear'}</span>
                        </button>
                      )}
                    </div>

                    {avatarMsg ? (
                      <div className="text-[10px] text-rose-300 font-semibold">{avatarMsg}</div>
                    ) : (
                      <div className="text-[10px] text-slate-400 truncate">
                        {prefs.customAvatarDataUrl
                          ? isVi
                            ? 'Đã lưu ảnh cục bộ trên trình duyệt'
                            : 'Saved locally in browser'
                          : isVi
                          ? 'Hoặc chọn biểu tượng dân làng bên dưới'
                          : 'Or preview a villager archetype below'}
                      </div>
                    )}
                  </div>
                </div>

                {/* Dense 4x2 Pixel Character Selector Grid */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-400">
                    {isVi ? 'Chọn Nhân Vật Pixel' : 'Choose Pixel Character'}
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {AVATAR_CATALOG.map((av, idx) => {
                      const active = previewAvatarId === av.id && !prefs.customAvatarDataUrl;
                      return (
                        <button
                          key={av.id}
                          type="button"
                          onClick={() => {
                            if (prefs.customAvatarDataUrl) {
                              onUpdatePrefs({ customAvatarDataUrl: null });
                            }
                            setPreviewAvatarId(av.id);
                          }}
                          title={av.label[lang]}
                          className={`group p-1.5 rounded-xl border flex flex-col items-center gap-1 transition cursor-pointer ${
                            active
                              ? 'bg-violet-500/20 border-violet-400 ring-1 ring-violet-400 shadow-[0_0_16px_rgba(139,92,246,0.4)]'
                              : 'bg-slate-900/70 border-slate-700/60 hover:border-violet-400/50 hover:bg-slate-800/80'
                          }`}
                        >
                          <div className="w-10 h-10 rounded-lg overflow-hidden border border-slate-600/50 bg-[#0b1020]">
                            <TownCharacterPortrait2D
                              avatarId={av.id}
                              seatNumber={idx + 1}
                              isNight={true}
                              className="w-full h-full group-hover:scale-105 transition-transform"
                            />
                          </div>
                          <span className="text-[9px] font-semibold text-slate-300 truncate w-full text-center">
                            {av.label[lang]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Right 6 Cols: Đăng Nhập / Đăng Ký Sanctuary */}
            <div className="md:col-span-6 p-5 sm:p-6 flex flex-col justify-between gap-4 min-w-0">
              <div className="space-y-4">
                {/* Segmented Mode Switch Tabs (NO CSS uppercase so Vietnamese 'Đăng Ký' matches tests) */}
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-950/80 border border-slate-700/50">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError('');
                    }}
                    data-testid="tab-login"
                    className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                      mode === 'login'
                        ? 'wolf-btn-violet shadow'
                        : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                    }`}
                  >
                    {t('tabLogin')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setError('');
                    }}
                    data-testid="tab-register"
                    className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                      mode === 'register'
                        ? 'wolf-btn-violet shadow'
                        : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                    }`}
                  >
                    {t('tabRegister')}
                  </button>
                </div>

                {/* Auth Form */}
                <form onSubmit={handleSubmit} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      {t('usernameLabel')}
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        ref={usernameInputRef}
                        type="text"
                        required
                        minLength={3}
                        maxLength={20}
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="moon_hunter"
                        data-testid="auth-username"
                        className="salem-input w-full pl-9 pr-3 py-2.5 rounded-xl text-xs sm:text-sm font-medium"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      {t('passwordLabel')}
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••"
                        data-testid="auth-password"
                        className="salem-input w-full pl-9 pr-10 py-2.5 rounded-xl text-xs sm:text-sm font-medium"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-100 p-1 rounded-md"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {error && (
                    <div
                      className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/50 text-rose-200 text-xs font-semibold"
                      data-testid="auth-error"
                    >
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    data-testid="auth-submit"
                    className="wolf-btn-violet w-full py-3 rounded-xl text-xs sm:text-sm font-bold tracking-wide cursor-pointer"
                  >
                    {loading
                      ? t('connecting')
                      : mode === 'register'
                      ? isVi
                        ? 'Tạo Tài Khoản & Vào Làng'
                        : t('createAccount')
                      : isVi
                      ? 'Đăng Nhập Vào Làng'
                      : t('enterVillage')}
                  </button>
                </form>
              </div>

              {/* Compact Server Status Strip */}
              <div className="pt-3 border-t border-slate-500/20 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      health.online ? 'bg-emerald-400' : 'bg-rose-400'
                    }`}
                  />
                  <span className="font-retro truncate">
                    {health.host}:{health.port}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-retro text-slate-300 tabular-nums">
                    {health.pingMs !== null ? `${health.pingMs} ms` : '— ms'}
                  </span>
                  <button
                    type="button"
                    onClick={refreshHealth}
                    title={isVi ? 'Kiểm tra kết nối lại' : 'Refresh connection'}
                    aria-label="Refresh connection"
                    className="salem-btn-oak p-1.5 rounded-lg text-slate-300 hover:text-white"
                  >
                    <RefreshCw className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Bottom 3-Column Mode Showcase Cards (matching reference clip step_11) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <button
              type="button"
              onClick={() => {
                setMode('register');
                usernameInputRef.current?.focus();
              }}
              className="salem-panel salem-card-interactive rounded-2xl p-4 text-left flex items-start gap-3"
            >
              <span className="w-10 h-10 rounded-xl bg-violet-500/20 border border-violet-400/40 flex items-center justify-center text-violet-300 shrink-0">
                <Plus className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <div className="font-bold text-sm text-slate-100">
                  {isVi ? 'Tạo Phòng Mới' : 'Create Village'}
                </div>
                <div className="text-xs text-slate-400 mt-0.5 leading-snug">
                  {isVi
                    ? 'Mở bàn 4–20 người, tự do chỉnh bộ 13 vai trò.'
                    : 'Host 4–20 player rooms with 13 configurable roles.'}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setMode('login');
                usernameInputRef.current?.focus();
              }}
              className="salem-panel salem-card-interactive rounded-2xl p-4 text-left flex items-start gap-3"
            >
              <span className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300 shrink-0">
                <KeyRound className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <div className="font-bold text-sm text-slate-100">
                  {isVi ? 'Tham Gia Phòng' : 'Join via Code'}
                </div>
                <div className="text-xs text-slate-400 mt-0.5 leading-snug">
                  {isVi
                    ? 'Nhập mã mời 6 ký tự hoặc ghép nhanh cùng bạn bè.'
                    : 'Enter a 6-character code or quick-match online.'}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setMode('register');
                usernameInputRef.current?.focus();
              }}
              className="salem-panel salem-card-interactive rounded-2xl p-4 text-left flex items-start gap-3"
            >
              <span className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300 shrink-0">
                <Bot className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <div className="font-bold text-sm text-slate-100">
                  {isVi ? 'Luyện Tập Với Bot' : 'Practice with Bots'}
                </div>
                <div className="text-xs text-slate-400 mt-0.5 leading-snug">
                  {isVi
                    ? '20 chương cẩm nang & ván mẫu dành cho người mới.'
                    : '20-chapter guide and interactive bot scenario.'}
                </div>
              </div>
            </button>
          </div>
        </div>
      </main>

      {/* Compact Grounded Footer */}
      <footer className="relative z-10 max-w-6xl w-full mx-auto px-4 pb-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400/80">
        <span className="flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5 text-violet-300" />
          {isVi ? 'Hỗ trợ Song Ngữ Anh / Việt • Thời Gian Thực WebSocket' : 'Bilingual EN / VI • Real-Time Authoritative Server'}
        </span>
        <span className="font-retro text-slate-400">Werewolf Online</span>
      </footer>

      {/* Obsidian Preferences Modal */}
      <RetroSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        prefs={prefs}
        onUpdatePrefs={onUpdatePrefs}
        audio={audio}
        onUpdateAudio={onUpdateAudio}
        health={health}
        onRefreshHealth={refreshHealth}
      />
    </div>
  );
};
