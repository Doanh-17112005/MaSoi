import React, { useEffect, useState } from 'react';
import type {
  GraphicsQuality,
  PublicRoomSummary,
  RaceResultEntry,
  RoomPublicState,
  VehicleCustomization,
} from '@shared/types';
import { apiFetch, getStoredToken, setStoredToken } from './lib/api';
import { wsClient } from './lib/wsClient';
import { soundEngine, type AudioSettings } from './lib/audio';
import { NetworkDiagnostics } from './components/NetworkDiagnostics';
import { AuthScreen } from './screens/AuthScreen';
import { MultiplayerRoomScreen } from './screens/MultiplayerRoomScreen';
import { SoloGhostScreen } from './screens/SoloGhostScreen';
import { GarageShopScreen } from './screens/GarageShopScreen';
import { ProgressionSocialScreen } from './screens/ProgressionSocialScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { Car, Flag, Gauge, LogOut, Settings, Trophy, Users } from 'lucide-react';

interface UserProfile {
  id: string;
  username: string;
  coins: number;
  xp: number;
  level: number;
  rankTier: string;
  totalRaces: number;
  wins: number;
  winRate: number;
  bestWpm: number;
  avgWpm: number;
  avgAccuracy: number;
  vehicle: VehicleCustomization;
}

type NavTab = 'multiplayer' | 'solo' | 'garage' | 'community' | 'settings';

export function App() {
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [user, setUser] = useState<UserProfile | null>(null);
  const [tab, setTab] = useState<NavTab>('multiplayer');
  const [room, setRoom] = useState<RoomPublicState | null>(null);
  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [raceResults, setRaceResults] = useState<RaceResultEntry[] | null>(null);
  const [wsError, setWsError] = useState<string | null>(null);
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>('high');
  const [reducedMotion, setReducedMotion] = useState(false);
  const [audio, setAudio] = useState<AudioSettings>(soundEngine.settings);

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
      if (msg.type === 'ROOM_LIST') {
        setPublicRooms(msg.rooms);
      } else if (msg.type === 'ROOM_STATE') {
        setRoom(msg.room);
        if (msg.room.state === 'WAITING') setRaceResults(null);
      } else if (msg.type === 'RACE_COUNTDOWN') {
        soundEngine.playCountdownBeep(false);
      } else if (msg.type === 'RACE_STARTED') {
        soundEngine.playCountdownBeep(true);
        setRoom((prev) => (prev && prev.raceId === msg.raceId ? { ...prev, endsAt: msg.endsAt ?? null } : prev));
      } else if (msg.type === 'RACE_PROGRESS') {
        setRoom((prev) => {
          if (!prev || prev.raceId !== msg.raceId) return prev;
          const byId = new Map(msg.players.map((p) => [p.id, p]));
          return {
            ...prev,
            paragraph: msg.paragraph ?? prev.paragraph,
            players: prev.players.map((p) => {
              const upd = byId.get(p.id);
              return upd ? { ...p, ...upd } : p;
            }),
          };
        });
      } else if (msg.type === 'RACE_FINISHED') {
        setRaceResults(msg.results);
      } else if (msg.type === 'ROOM_CHAT_MESSAGE') {
        setRoom((prev) =>
          prev
            ? { ...prev, chatMessages: [...prev.chatMessages.slice(-49), msg.message] }
            : prev
        );
      } else if (msg.type === 'LEFT_ROOM') {
        setRoom(null);
        setRaceResults(null);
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
    return <AuthScreen onAuthed={(t) => setToken(t)} />;
  }

  return (
    <div className={`min-h-screen bg-slate-950 text-slate-100 flex flex-col ${reducedMotion ? 'reduced-motion' : ''}`}>
      {/* Top Racing Navbar */}
      <header className="border-b border-slate-800 bg-slate-900/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-6">
            <div className="text-xl font-black tracking-tight text-white flex items-center gap-2">
              <Flag className="w-5 h-5 text-orange-400" />
              TYPE<span className="text-sky-400">RUSH</span>
            </div>

            <nav className="flex flex-wrap gap-1">
              {[
                { id: 'multiplayer', label: 'Multiplayer', icon: Users },
                { id: 'solo', label: 'Solo & Ghost', icon: Gauge },
                { id: 'garage', label: 'Garage & Shop', icon: Car },
                { id: 'community', label: 'Ranks & Coach', icon: Trophy },
                { id: 'settings', label: 'Settings', icon: Settings },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id as NavTab)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                      tab === item.id
                        ? 'bg-sky-500 text-slate-950'
                        : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" /> {item.label}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <div className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800">
              <span className="font-bold text-white">{user.username}</span>
              <span className="text-amber-400 ml-2 font-mono">{user.coins} Coins</span>
              <span className="text-sky-400 ml-2 font-mono">{user.rankTier}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                wsClient.disconnect();
                setStoredToken(null);
                setToken(null);
                setUser(null);
              }}
              className="p-2 rounded-lg bg-slate-800 hover:bg-rose-500/20 text-slate-300 hover:text-rose-300"
              title="Logout"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6 space-y-5">
        <NetworkDiagnostics connectedPlayers={room?.players.filter((p) => p.connected).length} />

        {wsError && (
          <div
            className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-sm"
            data-testid="ws-error-banner"
          >
            {wsError}
          </div>
        )}

        {tab === 'multiplayer' && (
          <MultiplayerRoomScreen
            userId={user.id}
            bestWpm={user.bestWpm}
            room={room}
            publicRooms={publicRooms}
            raceResults={raceResults}
            graphicsQuality={graphicsQuality}
            onRefreshUser={loadProfile}
          />
        )}

        {tab === 'solo' && (
          <SoloGhostScreen
            userId={user.id}
            username={user.username}
            vehicle={user.vehicle}
            bestWpm={user.bestWpm}
            graphicsQuality={graphicsQuality}
            onRefreshUser={loadProfile}
          />
        )}

        {tab === 'garage' && (
          <GarageShopScreen
            coins={user.coins}
            customization={user.vehicle}
            onUpdated={loadProfile}
          />
        )}

        {tab === 'community' && (
          <ProgressionSocialScreen user={user} onRefreshUser={loadProfile} />
        )}

        {tab === 'settings' && (
          <SettingsScreen
            graphicsQuality={graphicsQuality}
            setGraphicsQuality={setGraphicsQuality}
            reducedMotion={reducedMotion}
            setReducedMotion={setReducedMotion}
            audio={audio}
            setAudio={setAudio}
          />
        )}
      </main>
    </div>
  );
}
export default App;
