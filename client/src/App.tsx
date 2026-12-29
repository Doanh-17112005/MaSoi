import React, { useEffect, useRef, useState } from 'react';
import type {
  EmojiReactionPayload,
  PublicRoomSummary,
  RoomInvitationEntry,
  RoomView,
  UserProfile,
} from '@shared/types';
import { apiFetch, getStoredToken, setStoredToken } from './lib/api';
import { wsClient } from './lib/wsClient';
import { soundEngine, type AudioSettings } from './lib/audio';
import {
  applyUiScale,
  loadClientPrefs,
  saveClientPrefs,
  type ClientPrefs,
} from './lib/clientPrefs';
import { I18nProvider, useI18n } from './i18n/I18nContext';
import { NetworkDiagnostics } from './components/NetworkDiagnostics';
import { AuthScreen } from './screens/AuthScreen';
import { HomeScreen } from './screens/HomeScreen';
import { LobbyScreen } from './screens/LobbyScreen';
import { GameRoomScreen } from './screens/GameRoomScreen';
import { ResultsScreen } from './screens/ResultsScreen';
import { LearnToPlayScreen } from './screens/LearnToPlayScreen';
import { RoleGuideScreen } from './screens/RoleGuideScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { SocialScreen } from './screens/SocialScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import {
  BookOpen,
  Compass,
  Languages,
  LogOut,
  Moon,
  Settings,
  Shield,
  User,
  Users,
} from 'lucide-react';

type NavTab = 'home' | 'learn' | 'roles' | 'profile' | 'social' | 'settings';

function parseInviteCodeFromUrl(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('join');
    if (q && /^[A-Za-z0-9]{6}$/.test(q.trim())) {
      return q.trim().toUpperCase();
    }
    const pathMatch = window.location.pathname.match(/\/join\/([A-Za-z0-9]{6})/i);
    if (pathMatch) {
      return pathMatch[1].toUpperCase();
    }
  } catch {
    // Ignore
  }
  return null;
}

const WerewolfAppInner: React.FC = () => {
  const { lang, setLang, t } = useI18n();
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [user, setUser] = useState<UserProfile | null>(null);
  const [tab, setTab] = useState<NavTab>('home');
  const [room, setRoom] = useState<RoomView | null>(null);
  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [reactions, setReactions] = useState<EmojiReactionPayload[]>([]);
  const [incomingInvite, setIncomingInvite] = useState<RoomInvitationEntry | null>(null);
  const [wsError, setWsError] = useState<string | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [audio, setAudio] = useState<AudioSettings>(soundEngine.settings);
  const [prefs, setPrefs] = useState<ClientPrefs>(() => loadClientPrefs());
  const [practiceFullscreen, setPracticeFullscreen] = useState(false);

  const updatePrefs = (patch: Partial<ClientPrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      saveClientPrefs(next);
      return next;
    });
  };

  const updateAudio = (patch: Partial<AudioSettings>) => {
    const next = soundEngine.updateSettings(patch);
    setAudio(next);
  };

  useEffect(() => {
    applyUiScale(prefs);
  }, [prefs.uiScale, prefs.autoScale]);

  useEffect(() => {
    const synced = soundEngine.updateSettings({
      musicMuted: prefs.musicMuted,
      pauseOnBlur: prefs.pauseMusicOnBlur,
    });
    setAudio(synced);
    soundEngine.enableMusicOnGesture();
  }, [prefs.musicMuted, prefs.pauseMusicOnBlur]);
  const [quickPracticeConfig, setQuickPracticeConfig] = useState<{
    subTab?: 'guide' | 'practice';
    role?: 'seer' | 'werewolf' | 'villager' | null;
    nonce: number;
  }>({ nonce: 0 });
  const pendingJoinRef = useRef<string | null>(parseInviteCodeFromUrl());
  const lastPhaseRef = useRef<string | null>(null);

  const loadProfile = async () => {
    try {
      const data = await apiFetch<{ user: UserProfile }>('/auth/me');
      setUser(data.user);
    } catch {
      setStoredToken(null);
      setToken(null);
      setUser(null);
    }
  };

  useEffect(() => {
    if (!token) return;
    loadProfile();
    wsClient.connect(token);

    const unsub = wsClient.onMessage((msg) => {
      if (msg.type === 'AUTH_OK') {
        if (pendingJoinRef.current) {
          const code = pendingJoinRef.current;
          pendingJoinRef.current = null;
          wsClient.send({ type: 'JOIN_ROOM', code });
          window.history.replaceState({}, '', '/');
        } else {
          wsClient.send({ type: 'LIST_ROOMS' });
        }
      } else if (msg.type === 'ROOM_LIST') {
        setPublicRooms(msg.rooms);
      } else if (msg.type === 'ROOM_STATE') {
        setRoom(msg.room);
        if (msg.room.phase !== lastPhaseRef.current) {
          lastPhaseRef.current = msg.room.phase;
          if (msg.room.phase === 'NIGHT') soundEngine.playNightHowl();
          else if (msg.room.phase === 'DAY_ANNOUNCEMENT') soundEngine.playDawnBell();
          else if (msg.room.phase === 'HUNTER_SHOT') soundEngine.playHunterShot();
          else if (msg.room.phase === 'GAME_FINISHED') {
            soundEngine.playVictory();
            loadProfile();
          }
        }
      } else if (msg.type === 'CHAT_MESSAGE') {
        setRoom((prev) =>
          prev
            ? { ...prev, chatMessages: [...prev.chatMessages.slice(-80), msg.message] }
            : prev
        );
      } else if (msg.type === 'REACTION') {
        setReactions((prev) => [msg.reaction, ...prev].slice(0, 12));
        setTimeout(() => {
          setReactions((prev) => prev.filter((r) => r.id !== msg.reaction.id));
        }, 3500);
      } else if (msg.type === 'ROOM_INVITE_RECEIVED') {
        setIncomingInvite(msg.invite);
      } else if (msg.type === 'LEFT_ROOM') {
        setRoom(null);
        lastPhaseRef.current = null;
        wsClient.send({ type: 'LIST_ROOMS' });
      } else if (msg.type === 'ERROR') {
        setWsError(msg.message);
        setTimeout(() => setWsError(null), 4000);
      }
    });

    return () => {
      unsub();
      wsClient.disconnect();
    };
  }, [token]);

  if (!token || !user) {
    return (
      <AuthScreen
        pendingJoinCode={pendingJoinRef.current}
        onAuthed={(newToken) => setToken(newToken)}
        prefs={prefs}
        onUpdatePrefs={updatePrefs}
        audio={audio}
        onUpdateAudio={updateAudio}
      />
    );
  }

  const inActiveMatch = Boolean(
    room && room.phase !== 'LOBBY' && room.phase !== 'GAME_FINISHED'
  );

  if (inActiveMatch && room) {
    return (
      <div
        className={`min-h-screen wolvesville-canvas text-slate-100 flex flex-col ${
          reducedMotion ? 'reduced-motion' : ''
        }`}
      >
        {wsError && (
          <div className="px-3 pt-2">
            <div
              className="p-2.5 rounded-lg bg-rose-500/20 border border-rose-500/50 text-rose-200 text-xs font-semibold text-center"
              data-testid="ws-error-banner"
            >
              {wsError}
            </div>
          </div>
        )}
        <GameRoomScreen userId={user.id} room={room} reactions={reactions} />
      </div>
    );
  }

  const isLearnFullscreen = !room && tab === 'learn' && practiceFullscreen;

  return (
    <div
      className={`min-h-screen wolvesville-canvas text-slate-100 flex flex-col ${
        reducedMotion ? 'reduced-motion' : ''
      }`}
    >
      {/* Top Midnight Obsidian Navbar (hidden during full-screen village practice) */}
      {!isLearnFullscreen && (
        <header className="border-b border-slate-400/15 bg-[#080d1a]/82 backdrop-blur-xl sticky top-0 z-30 shadow-[0_10px_30px_rgba(0,0,0,0.65)]">
          <div className="max-w-7xl mx-auto px-3 sm:px-4 py-2.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap lg:flex-nowrap items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => {
                  setPracticeFullscreen(false);
                  setTab('home');
                }}
                className="font-chronicle text-base sm:text-xl font-black tracking-tight text-slate-50 flex items-center gap-2 whitespace-nowrap shrink-0 hover:text-violet-300 transition"
              >
                <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-600/80 to-indigo-900 border border-violet-300/40 flex items-center justify-center shadow-[0_0_12px_rgba(124,58,237,0.4)]">
                  <Moon className="w-4 h-4 text-amber-300" />
                </span>
                <span>{t('appTitle')}</span>
              </button>

              {!room && (
                <nav className="flex flex-wrap gap-1" aria-label="Main navigation">
                  {[
                    { id: 'home', label: t('navHome'), icon: Compass },
                    { id: 'learn', label: t('navLearn'), icon: BookOpen },
                    { id: 'roles', label: t('navRoles'), icon: Shield },
                    { id: 'profile', label: t('navProfile'), icon: User },
                    { id: 'social', label: t('navSocial'), icon: Users },
                    { id: 'settings', label: t('navSettings'), icon: Settings },
                  ].map((item) => {
                    const Icon = item.icon;
                    const active = tab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`nav-${item.id}`}
                        aria-current={active ? 'page' : undefined}
                        onClick={() => {
                          setPracticeFullscreen(false);
                          if (item.id === 'learn') {
                            setQuickPracticeConfig((prev) => ({
                              subTab: 'guide',
                              role: null,
                              nonce: prev.nonce + 1,
                            }));
                          }
                          setTab(item.id as NavTab);
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition ${
                          active
                            ? 'wolf-btn-violet shadow-[0_0_16px_rgba(124,58,237,0.45)]'
                            : 'text-slate-300 hover:text-white hover:bg-slate-800/75'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" /> {item.label}
                      </button>
                    );
                  })}
                </nav>
              )}
            </div>

            <div className="flex items-center gap-2 text-xs shrink-0">
              <button
                type="button"
                onClick={() => setLang(lang === 'en' ? 'vi' : 'en')}
                data-testid="header-lang-toggle"
                aria-label={lang === 'vi' ? 'Chuyển sang Tiếng Anh' : 'Switch to Vietnamese'}
                className="salem-btn-oak inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-amber-300 font-bold"
              >
                <Languages className="w-3.5 h-3.5" /> {lang.toUpperCase()}
              </button>

              <div className="salem-well px-2.5 py-1.5 rounded-lg hidden sm:flex items-center gap-2 whitespace-nowrap">
                {prefs.customAvatarDataUrl && (
                  <img
                    src={prefs.customAvatarDataUrl}
                    alt={user.displayName}
                    className="w-5 h-5 rounded-full object-cover border border-violet-400"
                  />
                )}
                <span className="font-bold text-slate-100">{user.displayName}</span>
                <span className="text-amber-300 font-retro font-bold">Lv.{user.level}</span>
              </div>

              <button
                type="button"
                onClick={() => {
                  wsClient.disconnect();
                  setStoredToken(null);
                  setToken(null);
                  setUser(null);
                  setRoom(null);
                  setPracticeFullscreen(false);
                }}
                aria-label={t('logout')}
                title={t('logout')}
                className="salem-btn-oak p-2 rounded-lg text-slate-300 hover:text-rose-200 hover:border-rose-500/60"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>
      )}

      <main
        className={
          isLearnFullscreen
            ? 'flex-1 w-full flex flex-col p-0'
            : 'flex-1 max-w-7xl w-full mx-auto px-3 sm:px-4 py-4 space-y-4'
        }
      >
        {!isLearnFullscreen && (
          <NetworkDiagnostics
            connectedPlayers={room?.players.filter((p) => p.connected).length}
          />
        )}

        {wsError && !isLearnFullscreen && (
          <div
            className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-semibold"
            data-testid="ws-error-banner"
          >
            {wsError}
          </div>
        )}

        {incomingInvite && !room && !isLearnFullscreen && (
          <div className="p-3 rounded-xl bg-violet-500/15 border border-violet-400/40 backdrop-blur-md flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-100 font-semibold">
              {t('inviteBanner')} <span className="font-retro font-bold text-amber-300">{incomingInvite.roomCode}</span> ({incomingInvite.fromUsername})
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  wsClient.send({ type: 'JOIN_ROOM', code: incomingInvite.roomCode });
                  setIncomingInvite(null);
                }}
                className="wolf-btn-violet px-3 py-1 rounded-lg font-bold"
              >
                {t('joinInviteBtn')}
              </button>
              <button
                type="button"
                onClick={() => setIncomingInvite(null)}
                className="salem-btn-oak px-2.5 py-1 rounded-lg text-slate-200"
              >
                {t('dismissBtn')}
              </button>
            </div>
          </div>
        )}

        {/* Active Room / Lobby / Results / Tab Routing */}
        {room ? (
          room.phase === 'LOBBY' ? (
            <LobbyScreen userId={user.id} room={room} />
          ) : (
            room.result && <ResultsScreen userId={user.id} room={room} result={room.result} />
          )
        ) : (
          <>
            {tab === 'home' && (
              <HomeScreen
                username={user.username}
                publicRooms={publicRooms}
                onNavigateTab={(next) => {
                  setPracticeFullscreen(false);
                  if (next === 'learn') {
                    setQuickPracticeConfig((prev) => ({
                      subTab: 'guide',
                      role: null,
                      nonce: prev.nonce + 1,
                    }));
                  }
                  setTab(next);
                }}
                onQuickPractice={() => {
                  setQuickPracticeConfig((prev) => ({
                    subTab: 'practice',
                    role: 'seer',
                    nonce: prev.nonce + 1,
                  }));
                  setTab('learn');
                }}
              />
            )}
            {tab === 'learn' && (
              <LearnToPlayScreen
                initialSubTab={quickPracticeConfig.subTab}
                autoStartRole={quickPracticeConfig.role}
                autoStartNonce={quickPracticeConfig.nonce}
                playerDisplayName={user.displayName}
                playerAvatarId={user.avatarId}
                onPracticeFullscreenChange={setPracticeFullscreen}
                onExitToHome={() => {
                  setPracticeFullscreen(false);
                  setQuickPracticeConfig((prev) => ({
                    subTab: 'guide',
                    role: null,
                    nonce: prev.nonce + 1,
                  }));
                  setTab('home');
                }}
              />
            )}
            {tab === 'roles' && <RoleGuideScreen />}
            {tab === 'profile' && (
              <ProfileScreen
                user={user}
                onRefreshUser={loadProfile}
                customAvatarDataUrl={prefs.customAvatarDataUrl}
                onUpdateCustomAvatar={(url) => updatePrefs({ customAvatarDataUrl: url })}
              />
            )}
            {tab === 'social' && <SocialScreen />}
            {tab === 'settings' && (
              <SettingsScreen
                reducedMotion={reducedMotion}
                setReducedMotion={setReducedMotion}
                audio={audio}
                setAudio={(next) => setAudio(next)}
                prefs={prefs}
                onUpdatePrefs={updatePrefs}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
};

export const App: React.FC = () => (
  <I18nProvider>
    <WerewolfAppInner />
  </I18nProvider>
);

export default App;
