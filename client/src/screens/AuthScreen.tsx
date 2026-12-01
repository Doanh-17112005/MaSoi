import React, { useState } from 'react';
import { apiFetch, setStoredToken } from '../lib/api';
import { CarSprite } from '../components/CarSprite';
import { Flag, Zap, Users, Trophy } from 'lucide-react';

interface AuthScreenProps {
  onAuthed: (token: string) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onAuthed }) => {
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'register' ? '/auth/register' : '/auth/login';
      const data = await apiFetch<{ token: string }>(endpoint, {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      setStoredToken(data.token);
      onAuthed(data.token);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center px-4 py-10">
      <div className="max-w-5xl w-full mx-auto grid md:grid-cols-2 gap-8 items-center">
        {/* Hero */}
        <div className="space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/15 border border-sky-500/40 text-sky-300 text-xs font-semibold uppercase tracking-wider">
            <Zap className="w-3.5 h-3.5" /> Real-Time Multiplayer Typing Race
          </div>
          <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-white">
            TYPE<span className="text-sky-400">RUSH</span>
          </h1>
          <p className="text-slate-300 text-base leading-relaxed">
            Race up to 5 real players in server-authoritative WebSocket rooms. Every keystroke drives your custom machine across 8 vibrant circuits.
          </p>

          <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
            <CarSprite
              customization={{
                vehicleId: 'super-valkyrie',
                bodyColor: '#38bdf8',
                wheelStyle: 'neon-rims',
                decalId: 'lightning',
                stripeStyle: 'twin-center',
                effectId: 'blue-flame',
              }}
              nitroActive
              size="lg"
            />
            <div className="text-right text-xs text-slate-400 space-y-1">
              <div className="text-orange-400 font-bold uppercase">Server-Authoritative</div>
              <div>TCP / HTTP / WebSocket</div>
              <div>Live WPM & Nitro Combos</div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800">
              <Users className="w-4 h-4 text-sky-400 mb-1" />
              <div className="font-semibold text-white">2–5 Players</div>
              <div className="text-slate-400">Synced rooms</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800">
              <Flag className="w-4 h-4 text-orange-400 mb-1" />
              <div className="font-semibold text-white">8 Maps</div>
              <div className="text-slate-400">EN & VI modes</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800">
              <Trophy className="w-4 h-4 text-amber-400 mb-1" />
              <div className="font-semibold text-white">Garage & Ranks</div>
              <div className="text-slate-400">Rush Coins & XP</div>
            </div>
          </div>
        </div>

        {/* Auth Card */}
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 sm:p-8 shadow-2xl">
          <div className="flex gap-2 mb-6 p-1 rounded-xl bg-slate-950 border border-slate-800">
            <button
              type="button"
              onClick={() => setMode('register')}
              data-testid="tab-register"
              className={`flex-1 py-2 rounded-lg text-sm font-semibold transition ${
                mode === 'register'
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Register
            </button>
            <button
              type="button"
              onClick={() => setMode('login')}
              data-testid="tab-login"
              className={`flex-1 py-2 rounded-lg text-sm font-semibold transition ${
                mode === 'login'
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Login
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Racer Username
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={20}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. apex_driver"
                data-testid="auth-username"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 6 characters"
                data-testid="auth-password"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white focus:border-sky-500 focus:outline-none"
              />
            </div>

            {error && (
              <div
                className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs"
                data-testid="auth-error"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              data-testid="auth-submit"
              className="w-full py-3 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-bold tracking-wide transition disabled:opacity-50"
            >
              {loading
                ? 'Connecting...'
                : mode === 'register'
                ? 'Create Racer Account'
                : 'Enter Pit Lane'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
