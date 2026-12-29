import React, { useMemo, useState } from 'react';
import { ALL_ROLE_IDS, ROLE_REGISTRY } from '@shared/roles';
import type { RoleId, TeamId } from '@shared/types';
import { useI18n } from '../i18n/I18nContext';
import { formatTeam } from '../i18n/translations';
import { RoleEmblem } from '../components/WerewolfArtwork';
import { RoleDetailModal } from '../components/RoleDetailModal';
import { Search, Shield, Sparkles } from 'lucide-react';

export const RoleGuideScreen: React.FC = () => {
  const { lang, t } = useI18n();
  const [filterTeam, setFilterTeam] = useState<'all' | TeamId>('all');
  const [filterCategory, setFilterCategory] = useState<'all' | 'core' | 'expansion'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRoleId, setSelectedRoleId] = useState<RoleId | null>(null);

  const allRoles = useMemo(() => ALL_ROLE_IDS.map((id) => ROLE_REGISTRY[id]), []);

  const roles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allRoles.filter((r) => {
      if (filterTeam !== 'all' && r.team !== filterTeam) return false;
      if (filterCategory !== 'all' && r.category !== filterCategory) return false;
      if (q) {
        const hay = `${r.name[lang]} ${r.description[lang]} ${r.abilitySummary[lang]}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allRoles, filterTeam, filterCategory, searchQuery, lang]);

  const formatCat = (cat: 'all' | 'core' | 'expansion') => {
    if (lang === 'vi') {
      return cat === 'all' ? 'Tất Cả' : cat === 'core' ? 'Cơ Bản' : 'Mở Rộng';
    }
    return cat === 'all' ? 'All' : cat === 'core' ? 'Core' : 'Expansion';
  };

  return (
    <div className="space-y-5">
      <div className="salem-panel rounded-2xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="font-chronicle text-xl sm:text-2xl font-black text-slate-50 flex items-center gap-2">
              <Shield className="w-5 h-5 text-violet-300" /> {t('navRoles')}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              {lang === 'vi'
                ? 'Bộ 13 lá bài vai trò Pixel Cơ Bản & Mở Rộng — bấm vào từng lá để xem chi tiết & thử hiệu ứng.'
                : 'All 13 Core and Expansion pixel roles — click any card to inspect details and preview its pixel VFX.'}
            </p>
          </div>

          <div className="relative w-full md:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'vi' ? 'Tìm kiếm vai trò...' : 'Search roles...'}
              className="salem-input w-full pl-9 pr-3 py-2 rounded-xl text-xs"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2 text-xs pt-2 border-t border-slate-500/20">
          {(['all', 'core', 'expansion'] as const).map((cat) => {
            const count =
              cat === 'all'
                ? allRoles.length
                : allRoles.filter((r) => r.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setFilterCategory(cat)}
                className={`px-3 py-1.5 rounded-lg font-bold transition ${
                  filterCategory === cat
                    ? 'wolf-btn-violet'
                    : 'salem-btn-oak text-slate-300'
                }`}
              >
                {formatCat(cat)} ({count})
              </button>
            );
          })}

          <span className="hidden sm:inline-block w-px bg-slate-500/25 mx-1" aria-hidden="true" />

          {(['all', 'village', 'werewolf', 'solo'] as const).map((team) => {
            const count =
              team === 'all' ? allRoles.length : allRoles.filter((r) => r.team === team).length;
            return (
              <button
                key={team}
                type="button"
                onClick={() => setFilterTeam(team)}
                className={`px-3 py-1.5 rounded-lg font-bold transition ${
                  filterTeam === team
                    ? 'salem-btn-crimson'
                    : 'salem-btn-oak text-slate-300'
                }`}
              >
                {team === 'all'
                  ? lang === 'vi'
                    ? 'Tất Cả Phe'
                    : 'All Teams'
                  : formatTeam(team, lang)}{' '}
                ({count})
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4" data-testid="role-guide-grid">
        {roles.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => setSelectedRoleId(r.id)}
            style={{ borderTopColor: r.accentColor }}
            className="tarot-card-frame salem-card-interactive rounded-2xl border-t-2 p-5 space-y-3 flex flex-col justify-between text-left cursor-pointer"
          >
            <div className="space-y-3 w-full">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <RoleEmblem roleId={r.id} size="md" />
                  <div>
                    <h3 className="font-chronicle font-bold text-base text-slate-50">
                      {r.name[lang]}
                    </h3>
                    <div
                      className="text-[11px] font-semibold mt-0.5"
                      style={{ color: r.accentColor }}
                    >
                      {formatTeam(r.team, lang)} • {formatCat(r.category)}
                    </div>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-violet-500/15 border border-violet-400/35 text-[10px] font-bold text-amber-300 shrink-0">
                  <Sparkles className="w-3 h-3" />
                  {lang === 'vi' ? 'Xem hiệu ứng' : 'VFX'}
                </span>
              </div>
              <p className="text-xs text-slate-200/90 leading-relaxed">{r.description[lang]}</p>
            </div>

            <div className="pt-3 border-t border-amber-400/20 space-y-2 text-xs w-full">
              <div className="salem-well px-3 py-2 rounded-lg text-amber-300 font-semibold">
                {r.abilitySummary[lang]}
              </div>
              <div className="text-slate-400 italic leading-relaxed">{r.tips[lang]}</div>
            </div>
          </button>
        ))}
      </div>

      <RoleDetailModal roleId={selectedRoleId} onClose={() => setSelectedRoleId(null)} />
    </div>
  );
};
