import React, { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';
import { Award, Brain, Medal, Shield, Trophy, Users } from 'lucide-react';

interface Props {
  user: {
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
  };
  onRefreshUser: () => void;
}

export const ProgressionSocialScreen: React.FC<Props> = ({ user, onRefreshUser }) => {
  const [section, setSection] = useState<'leaderboard' | 'championship' | 'social' | 'coach' | 'profile'>('leaderboard');
  const [lbScope, setLbScope] = useState<'global' | 'weekly' | 'ranked'>('global');
  const [lbEntries, setLbEntries] = useState<Array<Record<string, unknown>>>([]);
  const [passInfo, setPassInfo] = useState<{ passXp: number; claimedTiers: number[] }>({ passXp: 0, claimedTiers: [] });
  const [tournaments, setTournaments] = useState<Array<Record<string, unknown>>>([]);
  const [tName, setTName] = useState('');
  const [friends, setFriends] = useState<{ friends: Array<Record<string, unknown>>; incoming: Array<Record<string, unknown>> }>({ friends: [], incoming: [] });
  const [friendName, setFriendName] = useState('');
  const [clubs, setClubs] = useState<Array<Record<string, unknown>>>([]);
  const [clubForm, setClubForm] = useState({ name: '', tag: '', description: '' });
  const [coach, setCoach] = useState<Record<string, unknown> | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const loadSection = async () => {
    if (section === 'leaderboard') {
      const res = await apiFetch<{ entries: Array<Record<string, unknown>> }>(`/leaderboard?scope=${lbScope}`);
      setLbEntries(res.entries);
    } else if (section === 'championship') {
      const res = await apiFetch<{ tournaments: Array<Record<string, unknown>> }>('/tournaments');
      setTournaments(res.tournaments);
    } else if (section === 'social') {
      const [f, c] = await Promise.all([
        apiFetch<typeof friends>('/social/friends'),
        apiFetch<{ clubs: Array<Record<string, unknown>> }>('/social/clubs'),
      ]);
      setFriends(f);
      setClubs(c.clubs);
    } else if (section === 'coach') {
      const c = await apiFetch<Record<string, unknown>>('/coach/analysis');
      setCoach(c);
    } else if (section === 'profile') {
      const p = await apiFetch<typeof passInfo>('/pass');
      setPassInfo(p);
    }
  };

  useEffect(() => {
    loadSection().catch(() => {});
  }, [section, lbScope]);

  const claimMission = async (claimKey: string) => {
    try {
      const res = await apiFetch<{ reward: number }>('/economy/daily-claim', {
        method: 'POST',
        body: JSON.stringify({ claimKey }),
      });
      setMsg(`Claimed +${res.reward} Rush Coins!`);
      onRefreshUser();
    } catch (err) {
      setMsg((err as Error).message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'leaderboard', label: 'Leaderboards', icon: Trophy },
          { id: 'championship', label: 'Championship', icon: Medal },
          { id: 'social', label: 'Friends & Clubs', icon: Users },
          { id: 'coach', label: 'AI Driving Coach', icon: Brain },
          { id: 'profile', label: 'Profile & Missions', icon: Award },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id as typeof section)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border ${
                section === item.id
                  ? 'bg-sky-500 text-slate-950 border-sky-400'
                  : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" /> {item.label}
            </button>
          );
        })}
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-sky-500/15 border border-sky-500/40 text-sky-200 text-xs">
          {msg}
        </div>
      )}

      {section === 'leaderboard' && (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">Verified Rankings</h2>
            <div className="flex gap-2">
              {(['global', 'weekly', 'ranked'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setLbScope(s)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold capitalize ${
                    lbScope === s ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {s === 'ranked' ? 'Ranked (MMR)' : s}
                </button>
              ))}
            </div>
          </div>
          {lbEntries.length === 0 ? (
            <div className="text-sm text-slate-400 py-8 text-center">
              No validated races recorded yet. Complete a race to appear on the leaderboard!
            </div>
          ) : (
            <div className="space-y-2">
              {lbEntries.map((e, i) => (
                <div
                  key={String(e.id)}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800 text-sm"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-lg bg-slate-800 text-sky-400 font-bold flex items-center justify-center text-xs">
                      #{i + 1}
                    </span>
                    <span className="font-bold text-white">{String(e.username)}</span>
                  </div>
                  <div className="flex gap-4 font-mono text-xs">
                    <span className="text-sky-400">{String(e.best_wpm)} Best WPM</span>
                    <span className="text-emerald-400">{String(e.avg_accuracy)}% Acc</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {section === 'championship' && (
        <div className="space-y-4">
          <div className="flex gap-2">
            <input
              type="text"
              value={tName}
              onChange={(e) => setTName(e.target.value)}
              placeholder="New Championship Tournament Name..."
              className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-sm text-white"
            />
            <button
              type="button"
              onClick={async () => {
                if (!tName.trim()) return;
                try {
                  await apiFetch('/tournaments', { method: 'POST', body: JSON.stringify({ name: tName }) });
                  setTName('');
                  setMsg('Tournament created!');
                  loadSection();
                } catch (err) {
                  setMsg((err as Error).message);
                }
              }}
              className="px-4 py-2 rounded-xl bg-orange-500 text-slate-950 font-bold text-sm"
            >
              Host Tournament
            </button>
          </div>
          {tournaments.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800 text-center text-sm text-slate-400">
              No active tournaments yet. Host one above to open brackets!
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {tournaments.map((t) => (
                <div key={String(t.id)} className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-bold text-white">{String(t.name)}</div>
                      <div className="text-xs text-slate-400">
                        {String(t.map_id)} · {String(t.difficulty)} · {String(t.status)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await apiFetch(`/tournaments/${t.id}/join`, { method: 'POST' });
                          setMsg('Joined tournament!');
                          loadSection();
                        } catch (err) {
                          setMsg((err as Error).message);
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-sky-500 text-slate-950 font-bold text-xs"
                    >
                      Join
                    </button>
                  </div>
                  {Array.isArray(t.participants) && (
                    <div className="text-xs text-slate-400">
                      Participants ({(t.participants as Array<Record<string, unknown>>).length}):{' '}
                      {(t.participants as Array<Record<string, unknown>>).map((p) => String(p.username)).join(', ') || 'None'}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {section === 'social' && (
        <div className="grid md:grid-cols-2 gap-5">
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
            <h3 className="font-bold text-white text-sm">Friends</h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={friendName}
                onChange={(e) => setFriendName(e.target.value)}
                placeholder="Add friend by username"
                className="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
              />
              <button
                type="button"
                onClick={async () => {
                  try {
                    await apiFetch('/social/friends/request', {
                      method: 'POST',
                      body: JSON.stringify({ username: friendName }),
                    });
                    setFriendName('');
                    setMsg('Friend request sent!');
                    loadSection();
                  } catch (err) {
                    setMsg((err as Error).message);
                  }
                }}
                className="px-3 py-1.5 rounded-lg bg-sky-500 text-slate-950 font-bold text-xs"
              >
                Add
              </button>
            </div>
            {friends.incoming.map((inc) => (
              <div key={String(inc.id)} className="flex items-center justify-between p-2 rounded bg-slate-950 text-xs">
                <span>{String(inc.username)} wants to connect</span>
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch('/social/friends/accept', {
                      method: 'POST',
                      body: JSON.stringify({ userId: inc.id }),
                    });
                    loadSection();
                  }}
                  className="px-2 py-1 rounded bg-emerald-500 text-slate-950 font-bold"
                >
                  Accept
                </button>
              </div>
            ))}
            {friends.friends.map((f) => (
              <div key={String(f.id)} className="flex justify-between p-2 rounded bg-slate-950 text-xs">
                <span className="font-semibold text-white">{String(f.username)}</span>
                <span className="text-slate-400">{String(f.status)} · {String(f.best_wpm)} WPM</span>
              </div>
            ))}
          </div>

          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
            <h3 className="font-bold text-white text-sm flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-orange-400" /> Racing Clubs
            </h3>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                placeholder="Club Name"
                value={clubForm.name}
                onChange={(e) => setClubForm({ ...clubForm, name: e.target.value })}
                className="col-span-2 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
              />
              <input
                type="text"
                placeholder="TAG"
                maxLength={6}
                value={clubForm.tag}
                onChange={(e) => setClubForm({ ...clubForm, tag: e.target.value.toUpperCase() })}
                className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white uppercase"
              />
            </div>
            <button
              type="button"
              onClick={async () => {
                try {
                  await apiFetch('/social/clubs', { method: 'POST', body: JSON.stringify(clubForm) });
                  setClubForm({ name: '', tag: '', description: '' });
                  loadSection();
                } catch (err) {
                  setMsg((err as Error).message);
                }
              }}
              className="w-full py-1.5 rounded-lg bg-orange-500 text-slate-950 font-bold text-xs"
            >
              Create Club
            </button>
            {clubs.map((c) => (
              <div key={String(c.id)} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs">
                <div>
                  <span className="font-bold text-sky-400">[{String(c.tag)}]</span>{' '}
                  <span className="font-semibold text-white">{String(c.name)}</span>
                  <div className="text-slate-400">{String(c.member_count)} members</div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch(`/social/clubs/${c.id}/join`, { method: 'POST' });
                    loadSection();
                  }}
                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-white"
                >
                  Join
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {section === 'coach' && coach && (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Brain className="w-5 h-5 text-sky-400" /> AI Driving Coach
          </h2>
          {!coach.hasData ? (
            <p className="text-sm text-slate-300">{String(coach.summary)}</p>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-xs text-slate-400">Avg WPM</div>
                  <div className="text-xl font-bold text-sky-400">{String(coach.avgWpm)}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-xs text-slate-400">Avg Accuracy</div>
                  <div className="text-xl font-bold text-emerald-400">{String(coach.avgAcc)}%</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-xs text-slate-400">Recommended Mode</div>
                  <div className="text-xl font-bold text-orange-400 uppercase">
                    {String(coach.recommendedDifficulty)}
                  </div>
                </div>
              </div>
              <ul className="space-y-1.5 text-sm text-slate-300 list-disc list-inside">
                {(coach.recommendations as string[]).map((r, idx) => (
                  <li key={idx}>{r}</li>
                ))}
              </ul>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 font-mono text-xs text-sky-300">
                Suggested Drill: {String(coach.practiceText)}
              </div>
            </div>
          )}
        </div>
      )}

      {section === 'profile' && (
        <div className="grid md:grid-cols-2 gap-5">
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-3">
            <h3 className="font-bold text-white">Career Telemetry — {user.username}</h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-slate-400">Rank Tier</div>
                <div className="text-base font-bold text-amber-400">{user.rankTier} (Lv.{user.level})</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-slate-400">Total Races / Wins</div>
                <div className="text-base font-bold text-white">{user.totalRaces} / {user.wins} ({user.winRate}%)</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-slate-400">Best / Avg WPM</div>
                <div className="text-base font-bold text-sky-400">{user.bestWpm} / {user.avgWpm}</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-slate-400">Avg Accuracy</div>
                <div className="text-base font-bold text-emerald-400">{user.avgAccuracy}%</div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-2.5">
            <h3 className="font-bold text-white">Daily Missions & Free Racing Pass ({passInfo.passXp} Pass XP)</h3>
            {[
              { key: 'daily_login', label: 'Daily Pit Check-In', reward: 75 },
              { key: 'daily_3_races', label: 'Complete 3 Races Today', reward: 150 },
              { key: 'daily_high_acc', label: 'Finish a Race with >= 95% Accuracy', reward: 120 },
            ].map((m) => (
              <div
                key={m.key}
                className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs"
              >
                <div>
                  <div className="font-semibold text-white">{m.label}</div>
                  <div className="text-amber-400">+{m.reward} Rush Coins</div>
                </div>
                <button
                  type="button"
                  onClick={() => claimMission(m.key)}
                  className="px-3 py-1.5 rounded-lg bg-sky-500 text-slate-950 font-bold"
                >
                  Claim
                </button>
              </div>
            ))}
            <div className="pt-2 border-t border-slate-800 flex flex-wrap gap-2">
              {[1, 2, 3, 4, 5].map((tier) => {
                const claimed = passInfo.claimedTiers.includes(tier);
                const unlocked = passInfo.passXp >= tier * 100;
                return (
                  <button
                    key={tier}
                    type="button"
                    disabled={claimed || !unlocked}
                    onClick={async () => {
                      try {
                        const res = await apiFetch<{ rewardCoins: number }>('/pass/claim', {
                          method: 'POST',
                          body: JSON.stringify({ tier }),
                        });
                        setMsg(`Racing Pass Tier ${tier} claimed: +${res.rewardCoins} Coins!`);
                        loadSection();
                        onRefreshUser();
                      } catch (err) {
                        setMsg((err as Error).message);
                      }
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border ${
                      claimed
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : unlocked
                        ? 'border-amber-400 bg-amber-500 text-slate-950'
                        : 'border-slate-800 bg-slate-950 text-slate-500'
                    }`}
                  >
                    Tier {tier} ({tier * 100} XP) {claimed ? '✓' : ''}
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
