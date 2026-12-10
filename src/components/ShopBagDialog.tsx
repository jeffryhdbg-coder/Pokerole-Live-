import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Backpack,
  Coins,
  Plus,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ITEM_CATEGORY_LABELS_IT,
  adjustInventory,
  applyItemToPokemon,
  applyTmItemToPokemon,
  buyItem,
  getInventoryCount,
  getSellPrice,
  normalizeTrainer,
  sellItem,
} from '../engine';
import type { GameData } from '../hooks/useGameData';
import { useGameStore } from '../store/useGameStore';
import { useRoomStore } from '../store/useRoomStore';
import type { ItemCategory, ItemData } from '../types';

interface ShopBagDialogProps {
  open: boolean;
  onClose: () => void;
  data: GameData | null;
}

const CATEGORIES: Array<{ id: ItemCategory | 'all'; label: string }> = [
  { id: 'all', label: 'Tutti' },
  { id: 'pokeball', label: 'Poké Ball' },
  { id: 'healing', label: 'Cure PS' },
  { id: 'status', label: 'Cure Stato' },
  { id: 'berry', label: 'Bacche' },
  { id: 'drink', label: 'Bevande' },
  { id: 'care', label: 'Cura' },
  { id: 'evolution', label: 'Evolutivi' },
  { id: 'held', label: 'Tenuti' },
  { id: 'tm', label: 'MT / DT' },
];

export function ShopBagDialog({ open, onClose, data }: ShopBagDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  const rawTrainer = useGameStore((s) => s.trainer);
  const team = useGameStore((s) => s.team);
  const defenseMode = useGameStore((s) => s.defenseMode);
  const uiRole = useGameStore((s) => s.uiRole);
  const updateTrainer = useGameStore((s) => s.updateTrainer);
  const updatePokemon = useGameStore((s) => s.updatePokemon);
  const appendCombatLog = useGameStore((s) => s.appendCombatLog);

  const roomStatus = useRoomStore((s) => s.status);
  const roomCode = useRoomStore((s) => s.roomCode);
  const roomDoc = useRoomStore((s) => s.roomDoc);
  const appendRoomLog = useRoomStore((s) => s.appendRoomLog);

  const isLive = Boolean(
    roomCode &&
      roomDoc &&
      (roomStatus === 'connected' || roomStatus === 'reconnecting'),
  );
  const activeDefenseMode =
    isLive && roomDoc ? roomDoc.defenseMode : defenseMode;

  const trainer = useMemo(() => normalizeTrainer(rawTrainer), [rawTrainer]);

  const [tab, setTab] = useState<'bag' | 'shop'>('bag');
  const [category, setCategory] = useState<ItemCategory | 'all'>('all');
  const [targetPokemonId, setTargetPokemonId] = useState<string>(
    team[0]?.instanceId ?? '',
  );
  const [notice, setNotice] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const selectedPokemon = useMemo(
    () => team.find((p) => p.instanceId === targetPokemonId) ?? team[0] ?? null,
    [team, targetPokemonId],
  );

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    else if (!open && d.open) d.close();
  }, [open]);

  const allItems = useMemo(() => data?.items ?? [], [data?.items]);

  const bagItems = useMemo(() => {
    return allItems.filter((item) => {
      const qty = getInventoryCount(trainer, item.id);
      if (qty <= 0) return false;
      if (category !== 'all' && item.category !== category) return false;
      return true;
    });
  }, [allItems, trainer, category]);

  const shopItems = useMemo(() => {
    return allItems.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      return uiRole === 'master' ? true : item.price !== null;
    });
  }, [allItems, category, uiRole]);

  const handleBuy = (item: ItemData, qty = 1) => {
    const res = buyItem(trainer, item, qty);
    if (res.ok) {
      updateTrainer({
        money: res.updatedTrainer.money,
        inventory: res.updatedTrainer.inventory,
      });
    }
    setNotice({ ok: res.ok, text: res.messageIt });
  };

  const handleSell = (item: ItemData, qty = 1) => {
    const res = sellItem(trainer, item, qty);
    if (res.ok) {
      updateTrainer({
        money: res.updatedTrainer.money,
        inventory: res.updatedTrainer.inventory,
      });
    }
    setNotice({ ok: res.ok, text: res.messageIt });
  };

  const handleMasterGrant = (item: ItemData) => {
    const next = adjustInventory(trainer, item.id, 1);
    updateTrainer({ inventory: next.inventory });
    setNotice({
      ok: true,
      text: `+1 ${item.nameIt} aggiunto allo Zaino (Master).`,
    });
  };

  const handleUseOnPokemon = (item: ItemData) => {
    if (!selectedPokemon || !data) return;
    const sp = data.speciesMap[selectedPokemon.speciesId];
    if (!sp) return;

    if (item.category === 'held') {
      const prevHeld = selectedPokemon.heldItem;
      let nextTrainer = adjustInventory(trainer, item.id, -1);
      if (prevHeld) {
        nextTrainer = adjustInventory(nextTrainer, prevHeld, 1);
      }
      updateTrainer({ inventory: nextTrainer.inventory });
      updatePokemon(selectedPokemon.instanceId, { heldItem: item.id });
      setNotice({
        ok: true,
        text: `${item.nameIt} equipaggiato su ${selectedPokemon.nickname}.`,
      });
      return;
    }

    if (item.category === 'tm') {
      const res = applyTmItemToPokemon(trainer, selectedPokemon, item);
      if (res.ok) {
        updateTrainer({ inventory: res.updatedTrainer.inventory });
        updatePokemon(selectedPokemon.instanceId, res.updatedPokemon);
        const msg = res.summaryIt ?? `${selectedPokemon.nickname} impara da ${item.nameIt}!`;
        if (isLive) {
          void appendRoomLog('info', msg);
        } else {
          appendCombatLog('info', msg);
        }
        setNotice({ ok: true, text: msg });
      } else {
        setNotice({ ok: false, text: res.errorIt ?? 'Impossibile usare questa MT.' });
      }
      return;
    }

    const res = applyItemToPokemon(
      trainer,
      selectedPokemon,
      sp,
      item,
      activeDefenseMode,
      { inBattle: false, consumeFromBag: true },
    );
    if (res.ok) {
      updateTrainer({ inventory: res.updatedTrainer.inventory });
      updatePokemon(selectedPokemon.instanceId, res.updatedPokemon);
      if (isLive) {
        void appendRoomLog('info', res.messageIt);
      } else {
        appendCombatLog('info', res.messageIt);
      }
    }
    setNotice({ ok: res.ok, text: res.messageIt });
  };

  const isUsableItem = (item: ItemData) =>
    Boolean(
      item.healHp ||
        item.healFull ||
        item.revive ||
        item.curesStatuses ||
        item.happinessDelta ||
        item.category === 'held' ||
        item.category === 'tm',
    );

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      className="max-h-[92dvh] w-[min(96vw,52rem)] overflow-y-auto"
    >
      <div className="sticky top-0 z-10 border-b border-[#283142] bg-[#1c222e]">
        <div className="flex items-center justify-between px-5 py-3.5">
          <div className="flex items-center gap-3">
            <ShoppingBag className="h-5 w-5 text-emerald-400" aria-hidden="true" />
            <h2 id={titleId} className="text-lg font-bold text-slate-100">
              Zaino &amp; Pokémarket
            </h2>
            <span className="font-mono-num inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-xs font-bold text-amber-200">
              <Coins className="h-3.5 w-3.5" aria-hidden="true" />
              ₽{trainer.money.toLocaleString('it-IT')}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi Zaino e Pokémarket"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#303a4f] bg-[#151922] text-slate-300 hover:bg-[#262f40] hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 border-t border-[#283142] bg-[#151922] p-1.5">
          <button
            type="button"
            onClick={() => setTab('bag')}
            className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors ${
              tab === 'bag'
                ? 'bg-[#e5484d] text-white'
                : 'text-slate-300 hover:bg-[#1c222e]'
            }`}
          >
            <Backpack className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Zaino</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('shop')}
            className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors ${
              tab === 'shop'
                ? 'bg-[#e5484d] text-white'
                : 'text-slate-300 hover:bg-[#1c222e]'
            }`}
          >
            <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Pokémarket</span>
          </button>
        </div>
      </div>

      <div className="space-y-4 p-5">
        {/* Category pills */}
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                category === c.id
                  ? 'bg-amber-500 text-slate-950'
                  : 'border border-[#303a4f] bg-[#10141c] text-slate-300 hover:bg-[#1c222e]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        {notice && (
          <div
            className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-medium ${
              notice.ok
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                : 'border-red-500/40 bg-red-500/10 text-red-200'
            }`}
          >
            <span>{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="opacity-70 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {tab === 'bag' && (
          <div className="space-y-3">
            {team.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#283142] bg-[#10141c] px-3 py-2 text-xs">
                <label
                  htmlFor="bag-target-pkmn"
                  className="font-semibold text-slate-300"
                >
                  Usa / Equipaggia su:
                </label>
                <select
                  id="bag-target-pkmn"
                  value={selectedPokemon?.instanceId ?? ''}
                  onChange={(e) => setTargetPokemonId(e.target.value)}
                  className="rounded-lg border border-[#303a4f] bg-[#151922] px-2.5 py-1 text-xs text-slate-100"
                >
                  {team.map((p) => (
                    <option key={p.instanceId} value={p.instanceId}>
                      {p.nickname} (PS {p.currentHp})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {bagItems.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#303a4f] bg-[#10141c] p-6 text-center text-sm text-slate-400">
                Nessun oggetto nello Zaino per questa categoria. Apri il{' '}
                <strong>Pokémarket</strong> per fare scorta!
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {bagItems.map((item) => {
                  const qty = getInventoryCount(trainer, item.id);
                  const sellPrice = getSellPrice(item);
                  return (
                    <div
                      key={item.id}
                      className="flex flex-col justify-between gap-2.5 rounded-xl border border-[#283142] bg-[#10141c] p-3"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-sm text-slate-100">
                            {item.nameIt}
                          </span>
                          <span className="font-mono-num rounded bg-[#1c222e] px-2 py-0.5 text-xs font-bold text-amber-300">
                            ×{qty}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          {ITEM_CATEGORY_LABELS_IT[item.category]} •{' '}
                          {item.effectIt}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {selectedPokemon && isUsableItem(item) && (
                          <button
                            type="button"
                            onClick={() => handleUseOnPokemon(item)}
                            className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30"
                          >
                            {item.category === 'held' ? 'Equipaggia' : 'Usa'}
                          </button>
                        )}
                        {sellPrice > 0 && (
                          <button
                            type="button"
                            onClick={() => handleSell(item, 1)}
                            className="rounded-lg border border-[#303a4f] bg-[#1c222e] px-2.5 py-1 text-xs font-semibold text-slate-200 hover:bg-[#262f40]"
                          >
                            Vendi (+₽{sellPrice})
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {tab === 'shop' && (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {shopItems.map((item) => {
              const owned = getInventoryCount(trainer, item.id);
              const canAfford =
                item.price !== null && trainer.money >= item.price;
              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-2.5 rounded-xl border border-[#283142] bg-[#10141c] p-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-slate-100">
                        {item.nameIt}
                      </span>
                      <span className="font-mono-num text-xs font-bold text-amber-300">
                        {item.price !== null
                          ? `₽${item.price}`
                          : (item.rarity ?? 'Raro')}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-300">
                      {item.effectIt}
                    </p>
                    <p className="mt-0.5 text-[10px] text-slate-500">
                      In Zaino: {owned}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.price !== null ? (
                      <>
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => handleBuy(item, 1)}
                          className="rounded-lg bg-emerald-500 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          Compra ×1
                        </button>
                        <button
                          type="button"
                          disabled={trainer.money < item.price * 5}
                          onClick={() => handleBuy(item, 5)}
                          className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          ×5
                        </button>
                      </>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] text-purple-300">
                        <Sparkles className="h-3 w-3" aria-hidden="true" />
                        Solo Loot / Master
                      </span>
                    )}
                    {uiRole === 'master' && (
                      <button
                        type="button"
                        onClick={() => handleMasterGrant(item)}
                        className="ml-auto inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25"
                      >
                        <Plus className="h-3 w-3" aria-hidden="true" />
                        Master +1
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </dialog>
  );
}
