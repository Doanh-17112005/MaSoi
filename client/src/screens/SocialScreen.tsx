import React, { useEffect, useState } from 'react';
import type { FriendEntry, RoomInvitationEntry } from '@shared/types';
import { apiFetch } from '../lib/api';
import { wsClient } from '../lib/wsClient';
import { useI18n } from '../i18n/I18nContext';
import { PlayerAvatar } from '../components/WerewolfArtwork';
import { Ban, Check, Flag, Mail, Trash2, UserPlus, Users } from 'lucide-react';

interface BlockedRow {
  id: string;
  username: string;
  display_name: string;
}

export const SocialScreen: React.FC = () => {
  const { lang, t } = useI18n();
  const [friends, setFriends] = useState<FriendEntry[]>([]);
  const [incoming, setIncoming] = useState<FriendEntry[]>([]);
  const [invites, setInvites] = useState<RoomInvitationEntry[]>([]);
  const [blocked, setBlocked] = useState<BlockedRow[]>([]);

  const [friendUsername, setFriendUsername] = useState('');
  const [reportUser, setReportUser] = useState('');
  const [reportReason, setReportReason] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const loadAll = async () => {
    const [fRes, iRes, bRes] = await Promise.all([
      apiFetch<{ friends: FriendEntry[]; incoming: FriendEntry[] }>('/social/friends'),
      apiFetch<{ invites: RoomInvitationEntry[] }>('/social/invites'),
      apiFetch<{ blocked: BlockedRow[] }>('/social/blocks'),
    ]);
    setFriends(fRes.friends);
    setIncoming(fRes.incoming);
    setInvites(iRes.invites);
    setBlocked(bRes.blocked);
  };

  useEffect(() => {
    loadAll().catch(() => {});
  }, []);

  const flash = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 3000);
  };

  const handleAddFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/social/friends/request', {
        method: 'POST',
        body: JSON.stringify({ username: friendUsername }),
      });
      setFriendUsername('');
      flash(lang === 'vi' ? 'Đã gửi lời mời kết bạn!' : 'Friend request sent!');
      await loadAll();
    } catch (err) {
      flash((err as Error).message);
    }
  };

  const handleAccept = async (userId: string) => {
    await apiFetch('/social/friends/accept', {
      method: 'POST',
      body: JSON.stringify({ userId }),
    });
    await loadAll();
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/social/report', {
        method: 'POST',
        body: JSON.stringify({ username: reportUser, reason: reportReason }),
      });
      setReportUser('');
      setReportReason('');
      flash(lang === 'vi' ? 'Đã gửi báo cáo.' : 'Report submitted.');
    } catch (err) {
      flash((err as Error).message);
    }
  };

  return (
    <div className="space-y-5" data-testid="social-screen">
      {statusMsg && (
        <div className="p-3 rounded-xl bg-violet-500/15 border border-violet-400/50 text-amber-300 text-xs font-semibold">
          {statusMsg}
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-5">
        {/* Friends */}
        <div className="salem-panel rounded-2xl p-5 space-y-4">
          <h3 className="font-chronicle text-lg font-bold text-slate-100 flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-400" /> {t('friendsTitle')}
          </h3>

          <form onSubmit={handleAddFriend} className="flex gap-2">
            <input
              type="text"
              value={friendUsername}
              onChange={(e) => setFriendUsername(e.target.value)}
              placeholder={t('addFriendPlaceholder')}
              data-testid="add-friend-input"
              className="salem-input flex-1 px-3 py-2 rounded-xl text-xs"
            />
            <button
              type="submit"
              data-testid="add-friend-btn"
              className="wolf-btn-violet inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-xs"
            >
              <UserPlus className="w-3.5 h-3.5" /> {t('addFriendBtn')}
            </button>
          </form>

          {incoming.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-500/20">
              <div className="text-xs font-bold text-amber-300">{t('incomingRequests')}</div>
              {incoming.map((req, idx) => (
                <div
                  key={req.id}
                  data-testid={`friend-req-${req.username}`}
                  className="salem-well p-2.5 rounded-xl flex items-center justify-between"
                >
                  <div className="flex items-center gap-2">
                    <PlayerAvatar avatarId={req.avatarId} size="sm" seed={idx + 1} />
                    <span className="text-xs font-bold text-slate-100">{req.username}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAccept(req.id)}
                    data-testid={`accept-friend-${req.username}`}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                  >
                    <Check className="w-3 h-3" /> {t('acceptBtn')}
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2" data-testid="friends-list">
            {friends.length === 0 ? (
              <div className="text-xs text-slate-400">
                {lang === 'vi' ? 'Chưa có bạn bè nào.' : 'No friends added yet.'}
              </div>
            ) : (
              friends.map((f, idx) => (
                <div
                  key={f.id}
                  data-testid={`friend-row-${f.username}`}
                  className="salem-well p-2.5 rounded-xl flex items-center justify-between"
                >
                  <div className="flex items-center gap-2.5">
                    <PlayerAvatar avatarId={f.avatarId} size="sm" seed={idx + 2} />
                    <div>
                      <div className="text-xs font-bold text-slate-100">{f.displayName}</div>
                      <div className="text-[11px] text-slate-400">
                        @{f.username} •{' '}
                        <span className={f.online ? 'text-emerald-400' : 'text-slate-500'}>
                          {f.status === 'pending'
                            ? 'Pending'
                            : f.online
                            ? 'Online'
                            : 'Offline'}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${f.username}`}
                    onClick={async () => {
                      await apiFetch(`/social/friends/${f.id}`, { method: 'DELETE' });
                      await loadAll();
                    }}
                    className="salem-btn-oak p-1.5 rounded-lg text-slate-400 hover:text-rose-300"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Invitations + Blocked + Report */}
        <div className="space-y-5">
          <div className="salem-panel rounded-2xl p-5 space-y-3">
            <h3 className="font-bold text-slate-100 flex items-center gap-2">
              <Mail className="w-4 h-4 text-violet-300" /> {t('invitesTitle')}
            </h3>
            {invites.length === 0 ? (
              <div className="text-xs text-slate-400">
                {lang === 'vi' ? 'Không có lời mời vào phòng nào.' : 'No pending room invitations.'}
              </div>
            ) : (
              <div className="space-y-2">
                {invites.map((inv) => (
                  <div
                    key={inv.id}
                    className="salem-well p-3 rounded-xl flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-100">
                        {inv.roomName} ({inv.roomCode})
                      </div>
                      <div className="text-slate-400">From {inv.fromUsername}</div>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          wsClient.send({ type: 'JOIN_ROOM', code: inv.roomCode })
                        }
                        className="wolf-btn-violet px-3 py-1 rounded-lg font-bold"
                      >
                        {t('joinInviteBtn')}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/social/invites/${inv.id}/dismiss`, { method: 'POST' });
                          await loadAll();
                        }}
                        className="salem-btn-oak px-2.5 py-1 rounded-lg"
                      >
                        {t('dismissBtn')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="salem-panel rounded-2xl p-5 space-y-3">
            <h3 className="font-bold text-slate-100 flex items-center gap-2">
              <Ban className="w-4 h-4 text-rose-400" /> {t('blockedTitle')}
            </h3>
            {blocked.length === 0 ? (
              <div className="text-xs text-slate-400">
                {lang === 'vi' ? 'Chưa chặn người chơi nào.' : 'No blocked users.'}
              </div>
            ) : (
              <div className="space-y-2">
                {blocked.map((b) => (
                  <div
                    key={b.id}
                    className="salem-well p-2.5 rounded-xl flex items-center justify-between text-xs"
                  >
                    <span className="text-slate-100 font-semibold">{b.username}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/social/block/${b.id}`, { method: 'DELETE' });
                        await loadAll();
                      }}
                      className="salem-btn-oak px-2.5 py-1 rounded"
                    >
                      {t('unblockBtn')}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <form onSubmit={handleSubmitReport} className="salem-panel rounded-2xl p-5 space-y-3">
            <h3 className="font-bold text-slate-100 flex items-center gap-2">
              <Flag className="w-4 h-4 text-amber-300" /> {t('reportTitle')}
            </h3>
            <input
              type="text"
              required
              value={reportUser}
              onChange={(e) => setReportUser(e.target.value)}
              placeholder={lang === 'vi' ? 'Tên tài khoản...' : 'Username...'}
              className="salem-input w-full px-3 py-2 rounded-xl text-xs"
            />
            <input
              type="text"
              required
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder={lang === 'vi' ? 'Lý do vi phạm...' : 'Reason...'}
              className="salem-input w-full px-3 py-2 rounded-xl text-xs"
            />
            <button
              type="submit"
              className="salem-btn-crimson px-4 py-2 rounded-xl font-bold text-xs"
            >
              {t('submitReportBtn')}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
