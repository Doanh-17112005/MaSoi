import React, { useEffect, useState } from 'react';
import { COSMETIC_ITEMS, VEHICLES } from '@shared/catalog';
import type { VehicleCustomization } from '@shared/types';
import { apiFetch } from '../lib/api';
import { CarSprite } from '../components/CarSprite';
import { Check, Coins, Palette, ShoppingCart, Sparkles } from 'lucide-react';

interface Props {
  coins: number;
  customization: VehicleCustomization;
  onUpdated: () => void;
}

export const GarageShopScreen: React.FC<Props> = ({ coins, customization, onUpdated }) => {
  const [tab, setTab] = useState<'garage' | 'shop' | 'history'>('garage');
  const [ownedVehicles, setOwnedVehicles] = useState<string[]>([]);
  const [ownedCosmetics, setOwnedCosmetics] = useState<Array<{ slot: string; itemId: string }>>([]);
  const [draft, setDraft] = useState<VehicleCustomization>(customization);
  const [loadouts, setLoadouts] = useState<Array<{ id: string; name: string; config_json: string }>>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [loadoutName, setLoadoutName] = useState('');
  const [transactions, setTransactions] = useState<Array<{ id: string; type: string; amount: number; description: string; created_at: number }>>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadData = async () => {
    const g = await apiFetch<{
      customization: VehicleCustomization;
      ownedVehicles: string[];
      ownedCosmetics: Array<{ slot: string; itemId: string }>;
      loadouts?: Array<{ id: string; name: string; config_json: string }>;
      favorites?: string[];
    }>('/garage');
    setOwnedVehicles(g.ownedVehicles);
    setOwnedCosmetics(g.ownedCosmetics);
    setDraft(g.customization);
    if (g.loadouts) setLoadouts(g.loadouts);
    if (g.favorites) setFavorites(g.favorites);

    const tx = await apiFetch<{ transactions: typeof transactions }>('/economy/transactions');
    setTransactions(tx.transactions);
  };

  useEffect(() => {
    loadData().catch(() => {});
  }, []);

  const hasCosmetic = (slot: string, id: string) =>
    ownedCosmetics.some((c) => c.slot === slot && c.itemId === id);

  const saveCustomization = async () => {
    try {
      await apiFetch('/garage', { method: 'PUT', body: JSON.stringify(draft) });
      setStatusMsg('Customization saved & synced to multiplayer profile!');
      onUpdated();
      setTimeout(() => setStatusMsg(null), 2500);
    } catch (err) {
      setStatusMsg((err as Error).message);
    }
  };

  const buyVehicle = async (vehicleId: string) => {
    try {
      await apiFetch('/shop/purchase-vehicle', {
        method: 'POST',
        body: JSON.stringify({ vehicleId }),
      });
      await loadData();
      onUpdated();
      setStatusMsg('Vehicle unlocked!');
    } catch (err) {
      setStatusMsg((err as Error).message);
    }
  };

  const buyCosmetic = async (slot: string, itemId: string) => {
    try {
      await apiFetch('/shop/purchase-cosmetic', {
        method: 'POST',
        body: JSON.stringify({ slot, itemId }),
      });
      await loadData();
      onUpdated();
      setStatusMsg('Cosmetic unlocked!');
    } catch (err) {
      setStatusMsg((err as Error).message);
    }
  };

  const colors = ['#3b82f6', '#f97316', '#ef4444', '#10b981', '#eab308', '#a855f7', '#06b6d4', '#f8fafc'];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2 p-1 rounded-xl bg-slate-900 border border-slate-800">
          <button
            type="button"
            onClick={() => setTab('garage')}
            className={`px-4 py-2 rounded-lg text-sm font-bold ${
              tab === 'garage' ? 'bg-sky-500 text-slate-950' : 'text-slate-300'
            }`}
          >
            Garage
          </button>
          <button
            type="button"
            onClick={() => setTab('shop')}
            className={`px-4 py-2 rounded-lg text-sm font-bold ${
              tab === 'shop' ? 'bg-orange-500 text-slate-950' : 'text-slate-300'
            }`}
          >
            Car & Cosmetic Shop
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`px-4 py-2 rounded-lg text-sm font-bold ${
              tab === 'history' ? 'bg-slate-700 text-white' : 'text-slate-300'
            }`}
          >
            Transactions
          </button>
        </div>

        <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 font-bold text-sm">
          <Coins className="w-4 h-4" /> {coins} Rush Coins
        </div>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-xl bg-sky-500/15 border border-sky-500/40 text-sky-200 text-sm">
          {statusMsg}
        </div>
      )}

      {tab === 'garage' && (
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Live Preview */}
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 flex flex-col items-center justify-between space-y-6">
            <div className="w-full flex items-center justify-between">
              <div>
                <div className="text-xs uppercase tracking-wider text-slate-400">
                  Active Machine · Collection {ownedVehicles.length}/{VEHICLES.length}
                </div>
                <div className="text-xl font-bold text-white flex items-center gap-2">
                  {VEHICLES.find((v) => v.id === draft.vehicleId)?.name}
                  <span className="text-[11px] uppercase px-2 py-0.5 rounded bg-sky-500/20 text-sky-300">
                    {VEHICLES.find((v) => v.id === draft.vehicleId)?.rarity}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const res = await apiFetch<{ favorites: string[] }>('/garage/favorites', {
                    method: 'POST',
                    body: JSON.stringify({ vehicleId: draft.vehicleId }),
                  });
                  setFavorites(res.favorites);
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                  favorites.includes(draft.vehicleId)
                    ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                    : 'border-slate-700 text-slate-400'
                }`}
              >
                {favorites.includes(draft.vehicleId) ? '★ Favorite' : '☆ Favorite'}
              </button>
            </div>
            <div className="py-8 px-10 rounded-2xl bg-slate-950 border border-slate-800 w-full flex flex-col items-center gap-2">
              <CarSprite customization={draft} nitroActive size="lg" />
              <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 font-mono text-[11px] text-amber-300 tracking-widest">
                {draft.plateText || 'RUSH01'}
              </span>
            </div>
            <div className="w-full space-y-2">
              <button
                type="button"
                data-testid="save-garage-btn"
                onClick={saveCustomization}
                className="w-full py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm"
              >
                Save & Equip Vehicle
              </button>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={loadoutName}
                  onChange={(e) => setLoadoutName(e.target.value)}
                  placeholder="Loadout name..."
                  className="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const res = await apiFetch<{ loadouts: typeof loadouts }>('/garage/loadouts', {
                      method: 'POST',
                      body: JSON.stringify({ name: loadoutName || 'Setup', config: draft }),
                    });
                    setLoadouts(res.loadouts);
                    setLoadoutName('');
                    setStatusMsg('Loadout saved!');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white"
                >
                  Save Loadout
                </button>
              </div>
              {loadouts.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {loadouts.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => {
                        try {
                          setDraft(JSON.parse(l.config_json));
                        } catch {
                          // ignore
                        }
                      }}
                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-sky-300"
                    >
                      Load: {l.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Customization Controls */}
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
            <div>
              <div className="text-xs font-bold uppercase text-slate-400 mb-2">Select Owned Vehicle</div>
              <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto">
                {VEHICLES.filter((v) => ownedVehicles.includes(v.id)).map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setDraft({ ...draft, vehicleId: v.id })}
                    className={`p-2.5 rounded-xl border text-left text-xs ${
                      draft.vehicleId === v.id
                        ? 'border-sky-500 bg-sky-500/15 text-white'
                        : 'border-slate-800 bg-slate-950 text-slate-300'
                    }`}
                  >
                    <div className="font-bold">{v.name}</div>
                    <div className="text-[11px] text-slate-400 uppercase">{v.category}</div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-bold uppercase text-slate-400 mb-2 flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5" /> Body Paint
              </div>
              <div className="flex flex-wrap gap-2">
                {colors.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setDraft({ ...draft, bodyColor: c })}
                    className={`w-8 h-8 rounded-full border-2 ${
                      draft.bodyColor === c ? 'border-white scale-110' : 'border-slate-700'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            {(['wheelStyle', 'decalId', 'stripeStyle', 'effectId'] as const).map((slot) => (
              <div key={slot}>
                <div className="text-xs font-bold uppercase text-slate-400 mb-1.5">{slot}</div>
                <div className="flex flex-wrap gap-2">
                  {COSMETIC_ITEMS.filter((c) => c.slot === slot && hasCosmetic(slot, c.id)).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setDraft({ ...draft, [slot]: item.id })}
                      className={`px-3 py-1.5 rounded-lg text-xs border ${
                        draft[slot] === item.id
                          ? 'border-sky-500 bg-sky-500/20 text-sky-200'
                          : 'border-slate-800 bg-slate-950 text-slate-300'
                      }`}
                    >
                      {item.name}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {/* Garage 2.0: Body Kit, Spoiler, Underglow, License Plate */}
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-800">
              <div>
                <div className="text-xs font-bold uppercase text-slate-400 mb-1">Body Kit</div>
                <select
                  value={draft.bodyKit || 'stock'}
                  onChange={(e) => setDraft({ ...draft, bodyKit: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                >
                  <option value="stock">Stock</option>
                  <option value="street">Street Splitter</option>
                  <option value="gt-wide">GT Widebody</option>
                </select>
              </div>
              <div>
                <div className="text-xs font-bold uppercase text-slate-400 mb-1">Spoiler</div>
                <select
                  value={draft.spoiler || 'none'}
                  onChange={(e) => setDraft({ ...draft, spoiler: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                >
                  <option value="none">None</option>
                  <option value="lip">Carbon Lip</option>
                  <option value="gt-wing">GT Wing</option>
                </select>
              </div>
              <div>
                <div className="text-xs font-bold uppercase text-slate-400 mb-1">Neon Underglow</div>
                <select
                  value={draft.underglow || 'none'}
                  onChange={(e) => setDraft({ ...draft, underglow: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                >
                  <option value="none">None</option>
                  <option value="sky">Electric Blue</option>
                  <option value="orange">Racing Orange</option>
                  <option value="emerald">Nitro Green</option>
                  <option value="purple">Cyber Purple</option>
                </select>
              </div>
              <div>
                <div className="text-xs font-bold uppercase text-slate-400 mb-1">License Plate</div>
                <input
                  type="text"
                  maxLength={8}
                  value={draft.plateText || 'RUSH01'}
                  onChange={(e) => setDraft({ ...draft, plateText: e.target.value.toUpperCase() })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono uppercase text-amber-300"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'shop' && (
        <div className="space-y-6">
          <div>
            <h3 className="text-base font-bold text-white mb-3 flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 text-orange-400" /> Vehicles
            </h3>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {VEHICLES.map((v) => {
                const owned = ownedVehicles.includes(v.id);
                return (
                  <div
                    key={v.id}
                    className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col justify-between space-y-3"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white">{v.name}</span>
                        <span className="text-[11px] uppercase px-2 py-0.5 rounded bg-slate-800 text-sky-300">
                          {v.category}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">{v.description}</p>
                    </div>
                    <div className="py-3 flex justify-center bg-slate-950 rounded-xl">
                      <CarSprite
                        customization={{
                          vehicleId: v.id,
                          bodyColor: v.defaultColor,
                          wheelStyle: 'stock',
                          decalId: 'none',
                          stripeStyle: 'none',
                          effectId: 'standard',
                        }}
                      />
                    </div>
                    {owned ? (
                      <div className="py-2 rounded-xl bg-emerald-500/15 text-emerald-300 text-xs font-bold text-center flex items-center justify-center gap-1">
                        <Check className="w-4 h-4" /> Owned
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={coins < v.price}
                        onClick={() => buyVehicle(v.id)}
                        className="py-2 rounded-xl bg-orange-500 hover:bg-orange-400 disabled:opacity-40 text-slate-950 font-bold text-xs"
                      >
                        Buy for {v.price} Coins
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <h3 className="text-base font-bold text-white mb-3 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-sky-400" /> Cosmetics & Effects
            </h3>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {COSMETIC_ITEMS.filter((c) => c.price > 0).map((c) => {
                const owned = hasCosmetic(c.slot, c.id);
                return (
                  <div
                    key={`${c.slot}-${c.id}`}
                    className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 flex flex-col justify-between gap-2"
                  >
                    <div>
                      <div className="text-sm font-bold text-white">{c.name}</div>
                      <div className="text-[11px] text-slate-400">{c.slot}</div>
                    </div>
                    {owned ? (
                      <span className="text-xs text-emerald-400 font-bold">Owned ✓</span>
                    ) : (
                      <button
                        type="button"
                        disabled={coins < c.price}
                        onClick={() => buyCosmetic(c.slot, c.id)}
                        className="py-1.5 rounded-lg bg-sky-500 disabled:opacity-40 text-slate-950 font-bold text-xs"
                      >
                        {c.price} Coins
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
            {/* Garage 2.0: Body Kit, Spoiler, Underglow, License Plate */}
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-800">
              <div>
                <div className="text-xs font-bold uppercase text-slate-400 mb-1">Body Kit</div>
                <select
                  value={draft.bodyKit || 'stock'}
                  onChange={(e) => setDraft({ ...draft, bodyKit: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                >
                  <option value="stock">Stock</option>
                  <option value="street">Street Splitter</option>
                  <option value="gt-wide">GT Widebody</option>
                </select>
              </div>
              <div>
                <div className="text-xs font-bold uppercase text-slate-400 mb-1">Spoiler</div>
                <select
                  value={draft.spoiler || 'none'}
                  onChange={(e) => setDraft({ ...draft, spoiler: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                >
                  <option value="none">None</option>
                  <option value="lip">Carbon Lip</option>
                  <option value="gt-wing">GT Wing</option>
                </select>
              </div>
              <div>
                <div className="text-xs font-bold uppercase text-slate-400 mb-1">Neon Underglow</div>
                <select
                  value={draft.underglow || 'none'}
                  onChange={(e) => setDraft({ ...draft, underglow: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                >
                  <option value="none">None</option>
                  <option value="sky">Electric Blue</option>
                  <option value="orange">Racing Orange</option>
                  <option value="emerald">Nitro Green</option>
                  <option value="purple">Cyber Purple</option>
                </select>
              </div>
              <div>
                <div className="text-xs font-bold uppercase text-slate-400 mb-1">License Plate</div>
                <input
                  type="text"
                  maxLength={8}
                  value={draft.plateText || 'RUSH01'}
                  onChange={(e) => setDraft({ ...draft, plateText: e.target.value.toUpperCase() })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono uppercase text-amber-300"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'history' && (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-2">
          <h3 className="text-sm font-bold text-white">Rush Coin Transaction History</h3>
          {transactions.length === 0 ? (
            <div className="text-xs text-slate-400 py-6 text-center">No transactions yet.</div>
          ) : (
            transactions.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs"
              >
                <div>
                  <span className="font-semibold text-white">{t.description}</span>
                  <div className="text-[11px] text-slate-500">
                    {new Date(t.created_at).toLocaleString()}
                  </div>
                </div>
                <span className={t.amount >= 0 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                  {t.amount >= 0 ? `+${t.amount}` : t.amount} Coins
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
