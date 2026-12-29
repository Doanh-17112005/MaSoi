import React, { useEffect } from 'react';
import { ALL_ROLE_IDS, ROLE_REGISTRY } from '@shared/roles';
import { useI18n } from '../i18n/I18nContext';
import { RoleEmblem } from './WerewolfArtwork';
import { BookOpen, Moon, Scale, Shield, Sun, X } from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
}

export const RulesDrawer: React.FC<Props> = ({ open, onClose }) => {
  const { lang, t } = useI18n();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={t('rulesBtn')}
    >
      <div className="w-full max-w-md bg-[#0b1020]/95 backdrop-blur-xl border-l border-violet-400/30 h-full flex flex-col">
        <div className="p-4 border-b border-slate-500/20 flex items-center justify-between tos-wood-frame">
          <h3 className="font-bold text-amber-300 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-violet-300" /> {t('rulesBtn')}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="salem-btn-oak p-1.5 rounded-lg text-slate-200 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          {/* Structured 3-Step Night & Day Cycle */}
          <div className="p-3.5 rounded-xl gothic-card space-y-2.5">
            <div className="font-bold text-amber-300">
              {lang === 'vi' ? 'Chu kỳ Đêm & Ngày' : 'Night & Day Cycle'}
            </div>
            <div className="space-y-2">
              <div className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-lg bg-sky-500/15 border border-sky-400/35 flex items-center justify-center shrink-0">
                  <Moon className="w-3.5 h-3.5 text-sky-300" />
                </span>
                <div>
                  <div className="font-bold text-slate-100">
                    {lang === 'vi' ? '1. Ban Đêm' : '1. Nightfall'}
                  </div>
                  <div className="text-slate-300 leading-snug">
                    {lang === 'vi'
                      ? 'Cả làng về nhà. Sói chọn nạn nhân, Tiên Tri soi, Bảo Vệ che, Phù Thủy cứu/độc.'
                      : 'Everyone rests indoors. Wolves hunt, Seer inspects, Guard shields, Witch acts.'}
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-lg bg-amber-500/15 border border-amber-400/35 flex items-center justify-center shrink-0">
                  <Sun className="w-3.5 h-3.5 text-amber-300" />
                </span>
                <div>
                  <div className="font-bold text-slate-100">
                    {lang === 'vi' ? '2. Bình Minh' : '2. Dawn'}
                  </div>
                  <div className="text-slate-300 leading-snug">
                    {lang === 'vi'
                      ? 'Dân làng ra quảng trường, máy chủ công bố người mất trong đêm.'
                      : 'Survivors gather in the plaza and learn overnight casualties.'}
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-lg bg-rose-500/15 border border-rose-400/35 flex items-center justify-center shrink-0">
                  <Scale className="w-3.5 h-3.5 text-rose-300" />
                </span>
                <div>
                  <div className="font-bold text-slate-100">
                    {lang === 'vi' ? '3. Thảo Luận & Bỏ Phiếu' : '3. Discussion & Voting'}
                  </div>
                  <div className="text-slate-300 leading-snug">
                    {lang === 'vi'
                      ? 'Trao đổi manh mối rồi bấm trực tiếp nhân vật ở vòng tròn để treo cổ.'
                      : 'Share clues and tap a villager in the circle to cast your vote.'}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Compact Win Conditions */}
          <div className="p-3.5 rounded-xl gothic-card space-y-2">
            <div className="font-bold text-violet-300 flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5" />
              {lang === 'vi' ? 'Điều kiện chiến thắng' : 'Win Conditions'}
            </div>
            <div className="space-y-1.5 text-[11px]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-emerald-300 shrink-0">
                  {lang === 'vi' ? 'Dân Làng' : 'Village'}
                </span>
                <span className="text-slate-300 text-right">
                  {lang === 'vi' ? 'Loại hết Sói & Sát Nhân' : 'Eliminate all Wolves & Killers'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-rose-300 shrink-0">
                  {lang === 'vi' ? 'Ma Sói' : 'Werewolves'}
                </span>
                <span className="text-slate-300 text-right">
                  {lang === 'vi' ? 'Số Sói ≥ người còn lại' : 'Wolves ≥ remaining players'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-amber-300 shrink-0">
                  {lang === 'vi' ? 'Phe Riêng' : 'Solo / Lovers'}
                </span>
                <span className="text-slate-300 text-right">
                  {lang === 'vi'
                    ? 'Ngố bị treo cổ • Đôi / Sát Nhân / Sói Trắng cuối cùng'
                    : 'Jester lynched • Last Lovers / SK / White Wolf'}
                </span>
              </div>
            </div>
          </div>

          {/* 13 Pixel Role Quick List */}
          <div className="space-y-2">
            <div className="font-bold text-violet-300 uppercase tracking-wider">
              {t('navRoles')} (13)
            </div>
            {ALL_ROLE_IDS.map((rid) => {
              const r = ROLE_REGISTRY[rid];
              return (
                <div
                  key={rid}
                  className="p-2.5 rounded-xl gothic-card flex items-start gap-2.5"
                >
                  <RoleEmblem roleId={rid} size="sm" />
                  <div className="min-w-0">
                    <div className="font-bold text-slate-100">{r.name[lang]}</div>
                    <div className="text-slate-300 mt-0.5 leading-snug">{r.abilitySummary[lang]}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
