import { useState } from 'react';
import {
  BookmarkPlus,
  Crown,
  Dices,
  Eye,
  EyeOff,
  Gift,
  Play,
  Radio,
  RefreshCw,
  Swords,
  Trash2,
  Users,
} from 'lucide-react';
import {
  RANK_CONFIGS,
  RANK_ORDER,
  calculateDerivedStats,
  generateWildPokemon,
  getEffectiveAttributeMax,
  rollInitiative,
} from '../engine';
import type { GameData } from '../hooks/useGameData';
import {
  buildRoomCombatants,
  makeCombatantRef,
  type InitiativeEntry,
} from '../services/roomHelpers';
import { useGameStore } from '../store/useGameStore';
import { useRoomStore } from '../store/useRoomStore';
import type {
  PhysicalAttributeKey,
  PokemonInstance,
  PokemonSkillKey,
  RankId,
  WildArchetype,
} from '../types';
import { DotTrack } from './DotTrack';
import { PokemonSprite } from './PokemonSprite';
import { RankBadge } from './RankBadge';
import { SpeciesPicker } from './SpeciesPicker';
import { TypeBadge } from './TypeBadge';

interface MasterTabProps {
  data: GameData;
}

const ARCHETYPE_OPTIONS: Array<{ id: WildArchetype; label: string }> = [
  { id: 'balanced', label: 'Bilanciato (Equilibrato)' },
  { id: 'physical', label: 'Fisico (Forza + Destrezza)' },
  { id: 'special', label: 'Speciale (Speciale + Destrezza)' },
  { id: 'fast', label: 'Veloce (Destrezza prioritaria)' },
  { id: 'tank', label: 'Difensivo (Vitalità + Percezione)' },
];

const PHYSICAL_ATTRS: Array<{ key: PhysicalAttributeKey; label: string }> = [
  { key: 'strength', label: 'Forza' },
  { key: 'dexterity', label: 'Destrezza' },
  { key: 'vitality', label: 'Vitalità' },
  { key: 'special', label: 'Speciale' },
  { key: 'insight', label: 'Percezione' },
];

const SKILL_LABELS: Record<PokemonSkillKey, string> = {
  brawl: 'Rissa',
  channel: 'Incanalare',
  clash: 'Contrasto',
  evasion: 'Evasione',
  alert: 'Allerta',
  athletic: 'Atletica',
  nature: 'Natura',
  stealth: 'Furtività',
  charm: 'Fascino',
  etiquette: 'Etichetta',
  intimidate: 'Intimidire',
  perform: 'Esibire',
};

export function MasterTab({ data }: MasterTabProps) {
  const defenseMode = useGameStore((s) => s.defenseMode);
  const team = useGameStore((s) => s.team);
  const wildRoster = useGameStore((s) => s.wildRoster);
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const setRoomDialogOpen = useGameStore((s) => s.setRoomDialogOpen);
  const addWildPokemon = useGameStore((s) => s.addWildPokemon);
  const removeWildPokemon = useGameStore((s) => s.removeWildPokemon);
  const sendWildToArenaAsDefender = useGameStore(
    (s) => s.sendWildToArenaAsDefender,
  );

  const roomStatus = useRoomStore((s) => s.status);
  const roomCode = useRoomStore((s) => s.roomCode);
  const roomDoc = useRoomStore((s) => s.roomDoc);
  const roomPlayerId = useRoomStore((s) => s.playerId);
  const addRoomWild = useRoomStore((s) => s.addRoomWild);
  const removeRoomWild = useRoomStore((s) => s.removeRoomWild);
  const sendRoomWildToArena = useRoomStore((s) => s.sendRoomWildToArena);
  const setRoomAttacker = useRoomStore((s) => s.setRoomAttacker);
  const setRoomDefender = useRoomStore((s) => s.setRoomDefender);
  const updateRoomPokemon = useRoomStore((s) => s.updateRoomPokemon);
  const setRoomInitiativeOrder = useRoomStore((s) => s.setRoomInitiativeOrder);
  const setRoomHideEnemyDetails = useRoomStore(
    (s) => s.setRoomHideEnemyDetails,
  );
  const grantRoomPlayerReward = useRoomStore((s) => s.grantRoomPlayerReward);

  const isLive = Boolean(
    roomCode &&
      roomDoc &&
      (roomStatus === 'connected' || roomStatus === 'reconnecting'),
  );
  const activeDefenseMode =
    isLive && roomDoc ? roomDoc.defenseMode : defenseMode;
  const activeWildRoster = isLive && roomDoc ? roomDoc.wildRoster : wildRoster;

  const [localInitOrder, setLocalInitOrder] = useState<InitiativeEntry[]>([]);
  const [localTurnIndex, setLocalTurnIndex] = useState<number>(0);
  const [rewardItemId, setRewardItemId] = useState<string>(
    data.items[0]?.id ?? 'poke-ball',
  );
  const [masterToast, setMasterToast] = useState<string | null>(null);

  const activeInitOrder =
    isLive && roomDoc?.initiativeOrder
      ? roomDoc.initiativeOrder
      : localInitOrder;
  const activeTurnIndex =
    isLive && typeof roomDoc?.activeTurnIndex === 'number'
      ? roomDoc.activeTurnIndex
      : localTurnIndex;

  const handleRollAllInitiative = () => {
    const entries: InitiativeEntry[] = [];
    if (isLive && roomDoc) {
      const all = buildRoomCombatants(roomDoc, roomPlayerId);
      for (const c of all) {
        const sp = data.speciesMap[c.pokemon.speciesId];
        if (!sp) continue;
        const dv = calculateDerivedStats(c.pokemon, sp, activeDefenseMode);
        const r = rollInitiative(dv.baseInitiative);
        entries.push({
          refId: c.refId,
          name: c.pokemon.nickname,
          ownerName: c.ownerName,
          initiative: r.total,
          isWild: c.ownerId === 'wild',
        });
      }
    } else {
      for (const p of team) {
        const sp = data.speciesMap[p.speciesId];
        if (!sp) continue;
        const dv = calculateDerivedStats(p, sp, activeDefenseMode);
        entries.push({
          refId: p.instanceId,
          name: p.nickname,
          ownerName: 'Squadra',
          initiative: rollInitiative(dv.baseInitiative).total,
          isWild: false,
        });
      }
      for (const w of wildRoster) {
        const sp = data.speciesMap[w.speciesId];
        if (!sp) continue;
        const dv = calculateDerivedStats(w, sp, activeDefenseMode);
        entries.push({
          refId: w.instanceId,
          name: w.nickname,
          ownerName: 'Selvatico',
          initiative: rollInitiative(dv.baseInitiative).total,
          isWild: true,
        });
      }
    }
    entries.sort((a, b) => b.initiative - a.initiative);
    if (isLive) {
      void setRoomInitiativeOrder(entries, 0);
    } else {
      setLocalInitOrder(entries);
      setLocalTurnIndex(0);
    }
  };

  const handleNextTurn = () => {
    if (activeInitOrder.length === 0) return;
    const nextIdx = (activeTurnIndex + 1) % activeInitOrder.length;
    if (isLive) {
      void setRoomInitiativeOrder(activeInitOrder, nextIdx);
    } else {
      setLocalTurnIndex(nextIdx);
    }
  };

  const initialSpecies = data.speciesMap.pidgey ?? data.pokedex[0];
  const [speciesId, setSpeciesId] = useState<string>(initialSpecies.id);
  const [rank, setRank] = useState<RankId>(initialSpecies.suggestedRank);
  const [archetype, setArchetype] = useState<WildArchetype>('balanced');
  const [nickname, setNickname] = useState('');
  const [isAlpha, setIsAlpha] = useState(false);

  const [preview, setPreview] = useState<PokemonInstance>(() =>
    generateWildPokemon(
      initialSpecies,
      initialSpecies.suggestedRank,
      data.movesMap,
      { defenseMode: activeDefenseMode },
    ),
  );
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const handleGenerate = (e?: React.FormEvent) => {
    e?.preventDefault();
    const sp = data.speciesMap[speciesId];
    if (!sp) return;
    const generated = generateWildPokemon(sp, rank, data.movesMap, {
      archetype,
      nickname,
      isAlpha,
      defenseMode: activeDefenseMode,
    });
    setPreview(generated);
    setSavedNotice(null);
  };

  const handleSaveWild = (pokemon: PokemonInstance) => {
    if (isLive) {
      void addRoomWild(pokemon);
    } else {
      addWildPokemon(pokemon);
    }
    setSavedNotice(
      isLive
        ? `${pokemon.nickname} salvato negli Incontri della Stanza ${roomCode}.`
        : `${pokemon.nickname} salvato negli Incontri.`,
    );
  };

  const handleSendWildToArena = (pokemon: PokemonInstance) => {
    if (isLive) {
      void sendRoomWildToArena(pokemon);
      setActiveTab('arena');
    } else {
      sendWildToArenaAsDefender(pokemon);
    }
  };

  const handleDeleteWild = (instanceId: string) => {
    if (isLive) {
      void removeRoomWild(instanceId);
    } else {
      removeWildPokemon(instanceId);
    }
  };

  const previewSpecies = data.speciesMap[preview.speciesId];
  const previewDerived = previewSpecies
    ? calculateDerivedStats(preview, previewSpecies, activeDefenseMode)
    : null;

  const roomParticipants = roomDoc
    ? Object.values(roomDoc.players ?? {}).sort((a, b) => {
        if (a.role === 'master' && b.role !== 'master') return -1;
        if (b.role === 'master' && a.role !== 'master') return 1;
        return a.trainerName.localeCompare(b.trainerName, 'it');
      })
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-100">
            Pannello Master — Generatore Incontri
          </h1>
          <p className="text-sm text-slate-400">
            Genera rapidamente Pokémon selvatici con attributi, abilità e mosse
            coerenti al Rango scelto e inviali direttamente nell&apos;Arena.
          </p>
        </div>
        {!isLive && (
          <button
            type="button"
            onClick={() => setRoomDialogOpen(true)}
            className="min-h-10 rounded-lg border border-amber-400/50 px-3 text-sm font-semibold text-amber-200 hover:bg-amber-400/10"
          >
            Crea Stanza Live
          </button>
        )}
      </div>

      {isLive && roomCode && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-100">
          <div className="flex items-center gap-2">
            <Radio
              className="h-4 w-4 text-emerald-400 animate-pulse"
              aria-hidden="true"
            />
            <span>
              <strong>Modalità Master Live ({roomCode}):</strong> i selvatici
              inviati in Arena appaiono istantaneamente a tutti i partecipanti.
            </span>
          </div>
          <span className="inline-flex items-center gap-1 rounded bg-[#10141c]/70 px-2 py-0.5 text-[11px]">
            <Users className="h-3 w-3" aria-hidden="true" />
            <span>{roomParticipants.length} partecipanti</span>
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Generator Form */}
        <form
          onSubmit={handleGenerate}
          className="space-y-4 rounded-2xl border border-[#283142] bg-[#151922] p-5 lg:col-span-5"
        >
          <div className="flex items-center gap-2 border-b border-[#283142] pb-3">
            <Crown className="h-5 w-5 text-amber-400" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-100">
              Parametri Selvatico
            </h2>
          </div>

          <SpeciesPicker
            pokedex={data.pokedex}
            typeChart={data.typeChart}
            selectedSpeciesId={speciesId}
            onSelect={(sp) => {
              setSpeciesId(sp.id);
              setRank(sp.suggestedRank);
            }}
            idPrefix="master-species"
            label="Specie Pokémon Selvatico"
          />

          <div>
            <label
              htmlFor="master-rank"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              Rango
            </label>
            <select
              id="master-rank"
              value={rank}
              onChange={(e) => setRank(e.target.value as RankId)}
              className="w-full rounded-lg border border-[#303a4f] bg-[#10141c] px-3 py-2 text-sm text-slate-100"
            >
              {RANK_ORDER.map((r) => (
                <option key={r} value={r}>
                  {RANK_CONFIGS[r].nameIt} (+{RANK_CONFIGS[r].attributePoints}{' '}
                  Attr, +{RANK_CONFIGS[r].skillPoints} Abilità • Cattura:{' '}
                  {RANK_CONFIGS[r].catchRequired} succ.)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="master-archetype"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              Distribuzione Punti (Archetipo)
            </label>
            <select
              id="master-archetype"
              value={archetype}
              onChange={(e) => setArchetype(e.target.value as WildArchetype)}
              className="w-full rounded-lg border border-[#303a4f] bg-[#10141c] px-3 py-2 text-sm text-slate-100"
            >
              {ARCHETYPE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="master-nickname"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              Nome Incontro (opzionale)
            </label>
            <input
              id="master-nickname"
              type="text"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder={`${data.speciesMap[speciesId]?.name ?? 'Pokémon'} Selvatico`}
              className="w-full rounded-lg border border-[#303a4f] bg-[#10141c] px-3 py-2 text-sm text-slate-100"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-200">
            <input
              type="checkbox"
              checked={isAlpha}
              onChange={(e) => setIsAlpha(e.target.checked)}
              className="h-4 w-4 rounded accent-amber-400"
            />
            <span>Pokémon Alfa (+2 PS Base, pag. 101)</span>
          </label>

          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#e5484d] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#f2555a]"
          >
            <Dices className="h-4 w-4" aria-hidden="true" />
            <span>Genera Pokémon Selvatico</span>
          </button>
        </form>

        {/* Preview Panel */}
        {previewSpecies && previewDerived && (
          <section
            aria-label="Anteprima Pokémon generato"
            className="space-y-4 rounded-2xl border border-[#283142] bg-[#151922] p-5 lg:col-span-7"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#283142] pb-4">
              <div className="flex min-w-0 items-center gap-3">
                <PokemonSprite
                  species={previewSpecies}
                  typeChart={data.typeChart}
                  size="lg"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display truncate text-xl font-bold text-slate-100">
                      {preview.nickname}
                    </h2>
                    {preview.isAlpha && (
                      <span className="rounded bg-amber-500/20 px-2 py-0.5 text-xs font-bold text-amber-200">
                        ALFA
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {previewSpecies.types.map((t) => (
                      <TypeBadge
                        key={t}
                        type={t}
                        typeChart={data.typeChart}
                        size="sm"
                      />
                    ))}
                    <RankBadge rank={preview.rank} showTier />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleGenerate()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#303a4f] bg-[#1c222e] px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-[#262f40]"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Rigenera</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSaveWild(preview)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#303a4f] bg-[#1c222e] px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-[#262f40]"
                >
                  <BookmarkPlus className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                  <span>Salva</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSendWildToArena(preview)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
                >
                  <Swords className="h-4 w-4" aria-hidden="true" />
                  <span>Invia nell&apos;Arena come Nemico</span>
                </button>
              </div>
            </div>

            {savedNotice && (
              <p className="text-xs font-medium text-emerald-300">
                {savedNotice}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-lg border border-[#283142] bg-[#10141c] px-3 py-2">
                <div className="text-[11px] text-slate-400">PS Max</div>
                <div className="font-mono-num text-base font-bold text-slate-100">
                  {previewDerived.maxHp}
                </div>
              </div>
              <div className="rounded-lg border border-[#283142] bg-[#10141c] px-3 py-2">
                <div className="text-[11px] text-slate-400">Dif / D.Sp</div>
                <div className="font-mono-num text-base font-bold text-slate-100">
                  {previewDerived.baseDefense} / {previewDerived.baseSpDefense}
                </div>
              </div>
              <div className="rounded-lg border border-[#283142] bg-[#10141c] px-3 py-2">
                <div className="text-[11px] text-slate-400">Iniz / Schivata</div>
                <div className="font-mono-num text-base font-bold text-slate-100">
                  {previewDerived.baseInitiative} / {previewDerived.evasionPool}d6
                </div>
              </div>
              <div className="rounded-lg border border-[#283142] bg-[#10141c] px-3 py-2">
                <div className="text-[11px] text-slate-400">Cattura Richiesta</div>
                <div className="font-mono-num text-base font-bold text-amber-300">
                  {RANK_CONFIGS[preview.rank].catchRequired} succ.
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="rounded-xl border border-[#283142] bg-[#10141c] p-2.5 text-xs">
                <label
                  htmlFor="master-preview-ability"
                  className="mb-1 block font-semibold text-slate-400"
                >
                  Abilità (modificabile)
                </label>
                <select
                  id="master-preview-ability"
                  value={preview.abilityId}
                  onChange={(e) =>
                    setPreview((p) => ({ ...p, abilityId: e.target.value }))
                  }
                  className="w-full rounded-lg border border-[#303a4f] bg-[#151922] px-2 py-1 text-xs text-slate-100"
                >
                  {previewSpecies.abilities.map((abId) => (
                    <option key={abId} value={abId}>
                      {data.abilitiesMap[abId]?.nameIt ?? abId}
                    </option>
                  ))}
                </select>
              </div>
              <div className="rounded-xl border border-[#283142] bg-[#10141c] p-2.5 text-xs">
                <label
                  htmlFor="master-preview-held"
                  className="mb-1 block font-semibold text-slate-400"
                >
                  Strumento Tenuto (opzionale)
                </label>
                <select
                  id="master-preview-held"
                  value={preview.heldItem ?? ''}
                  onChange={(e) =>
                    setPreview((p) => ({
                      ...p,
                      heldItem: e.target.value || undefined,
                    }))
                  }
                  className="w-full rounded-lg border border-[#303a4f] bg-[#151922] px-2 py-1 text-xs text-slate-100"
                >
                  <option value="">— Nessuno —</option>
                  {data.items
                    .filter((it) => it.category === 'held')
                    .map((it) => (
                      <option key={it.id} value={it.id}>
                        {it.nameIt}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Attributi (modificabili a mano)
                </h3>
                {PHYSICAL_ATTRS.map(({ key, label }) => {
                  const cap = getEffectiveAttributeMax(
                    previewSpecies,
                    preview.rank,
                    key,
                  );
                  const minVal = previewSpecies.attributes[key].min;
                  return (
                    <DotTrack
                      key={key}
                      label={label}
                      value={preview.attributes[key]}
                      min={minVal}
                      max={cap}
                      onDecrement={() =>
                        setPreview((p) => ({
                          ...p,
                          attributes: {
                            ...p.attributes,
                            [key]: Math.max(minVal, p.attributes[key] - 1),
                          },
                        }))
                      }
                      onIncrement={() =>
                        setPreview((p) => ({
                          ...p,
                          attributes: {
                            ...p.attributes,
                            [key]: Math.min(cap, p.attributes[key] + 1),
                          },
                        }))
                      }
                    />
                  );
                })}
              </div>

              <div className="space-y-3">
                <div>
                  <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Abilità Principali
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {(Object.entries(preview.skills) as Array<[PokemonSkillKey, number]>)
                      .filter(([, val]) => val > 0)
                      .map(([k, val]) => (
                        <span
                          key={k}
                          className="font-mono-num rounded-md border border-[#283142] bg-[#10141c] px-2.5 py-1 text-xs text-slate-200"
                        >
                          {SKILL_LABELS[k]}: <strong>{val}</strong>
                        </span>
                      ))}
                  </div>
                </div>

                <div>
                  <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Mosse ({preview.knownMoveIds.length})
                  </h3>
                  <div className="space-y-1.5">
                    {preview.knownMoveIds.map((mId) => {
                      const m = data.movesMap[mId];
                      if (!m) return null;
                      return (
                        <div
                          key={m.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-[#283142] bg-[#10141c] px-3 py-1.5 text-xs"
                        >
                          <span className="font-semibold text-slate-100">
                            {m.nameIt}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <TypeBadge
                              type={m.type}
                              typeChart={data.typeChart}
                              size="sm"
                            />
                            {m.power > 0 && (
                              <span className="font-mono-num text-slate-300">
                                Pot {m.power}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}
      </div>

      {/* Saved Wild Encounters */}
      <section
        aria-label="Incontri selvatici salvati"
        className="space-y-3 rounded-2xl border border-[#283142] bg-[#151922] p-5"
      >
        <h2 className="text-base font-bold text-slate-100">
          {isLive
            ? `Selvatici nella Stanza (${activeWildRoster.length})`
            : `Incontri Selvatici in Sessione (${activeWildRoster.length})`}
        </h2>

        {activeWildRoster.length === 0 ? (
          <p className="text-xs text-slate-400">
            Nessun Pokémon selvatico salvato. Genera un Pokémon qui sopra e
            invialo in Arena o salvalo.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {activeWildRoster.map((wild) => {
              const sp = data.speciesMap[wild.speciesId];
              if (!sp) return null;
              const stats = calculateDerivedStats(wild, sp, activeDefenseMode);
              return (
                <div
                  key={wild.instanceId}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-[#283142] bg-[#10141c] p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <PokemonSprite
                        species={sp}
                        typeChart={data.typeChart}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="font-display truncate text-sm font-bold text-slate-100">
                          {wild.nickname}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {sp.types.map((t) => (
                            <TypeBadge
                              key={t}
                              type={t}
                              typeChart={data.typeChart}
                              size="sm"
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                    <RankBadge rank={wild.rank} />
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="font-mono-num">
                      PS {wild.currentHp}/{stats.maxHp}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleSendWildToArena(wild)}
                        className="inline-flex items-center gap-1 rounded-md bg-amber-500 px-2.5 py-1 text-xs font-bold text-slate-950 hover:bg-amber-400"
                      >
                        <Swords className="h-3 w-3" aria-hidden="true" />
                        <span>Arena</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteWild(wild.instanceId)}
                        aria-label={`Elimina ${wild.nickname}`}
                        className="rounded-md border border-[#303a4f] bg-[#1c222e] p-1 text-slate-300 hover:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Multi-Combatant Initiative Tracker */}
      <section
        aria-label="Tracker Iniziativa Multi-Combattente"
        className="space-y-3 rounded-2xl border border-[#283142] bg-[#151922] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-100">
              <Dices className="h-4 w-4 text-amber-400" aria-hidden="true" />
              <span>Tracker Iniziativa &amp; Ordine Turni</span>
            </h2>
            <p className="text-xs text-slate-400">
              Tira l&apos;Iniziativa per tutti i Pokémon attivi in sessione e gestisci
              l&apos;ordine dei turni{isLive ? ' (sincronizzato Live)' : ''}.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRollAllInitiative}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tira Iniziativa Tutti</span>
            </button>
            {activeInitOrder.length > 0 && (
              <button
                type="button"
                onClick={handleNextTurn}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/45 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Turno Successivo</span>
              </button>
            )}
          </div>
        </div>

        {activeInitOrder.length === 0 ? (
          <p className="text-xs text-slate-500">
            Clicca &quot;Tira Iniziativa Tutti&quot; per generare l&apos;ordine di
            turno della scena.
          </p>
        ) : (
          <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {activeInitOrder.map((entry, idx) => {
              const isCurrent = idx === activeTurnIndex;
              return (
                <li
                  key={`${entry.refId}-${idx}`}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                    isCurrent
                      ? 'border-emerald-400 bg-emerald-500/15 text-emerald-100'
                      : 'border-[#283142] bg-[#10141c] text-slate-200'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono-num font-bold text-amber-300">
                        #{idx + 1}
                      </span>
                      <span className="truncate font-bold">{entry.name}</span>
                      {isCurrent && (
                        <span className="rounded bg-emerald-500 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
                          TURNO
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {entry.ownerName}
                    </div>
                  </div>
                  <span className="font-mono-num rounded-md bg-[#151922] px-2 py-1 text-sm font-bold text-amber-200">
                    {entry.initiative}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {/* Live Room Participants Overview & Controls for Master */}
      {isLive && roomDoc && (
        <section
          aria-label="Partecipanti nella Stanza"
          className="space-y-3 rounded-2xl border border-[#283142] bg-[#151922] p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-100">
              <Users className="h-4 w-4 text-sky-400" aria-hidden="true" />
              <span>Controlli Live Partecipanti ({roomParticipants.length})</span>
            </h2>

            <button
              type="button"
              onClick={() =>
                void setRoomHideEnemyDetails(!roomDoc.hideEnemyDetails)
              }
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                roomDoc.hideEnemyDetails
                  ? 'border-purple-400 bg-purple-500/20 text-purple-100'
                  : 'border-[#303a4f] bg-[#10141c] text-slate-300 hover:bg-[#1c222e]'
              }`}
            >
              {roomDoc.hideEnemyDetails ? (
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {roomDoc.hideEnemyDetails
                  ? 'PS Nemici Nascosti ai Giocatori'
                  : 'PS Nemici Visibili ai Giocatori'}
              </span>
            </button>
          </div>

          {masterToast && (
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
              {masterToast}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#283142] bg-[#10141c] px-3 py-2 text-xs">
            <Gift className="h-4 w-4 text-amber-400" aria-hidden="true" />
            <label
              htmlFor="master-reward-item"
              className="font-semibold text-slate-300"
            >
              Oggetto da assegnare:
            </label>
            <select
              id="master-reward-item"
              value={rewardItemId}
              onChange={(e) => setRewardItemId(e.target.value)}
              className="rounded-lg border border-[#303a4f] bg-[#151922] px-2.5 py-1 text-xs text-slate-100"
            >
              {data.items.map((it) => (
                <option key={it.id} value={it.id}>
                  {it.nameIt}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {roomParticipants.map((p) => (
              <div
                key={p.playerId}
                className="space-y-2.5 rounded-xl border border-[#283142] bg-[#10141c] p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-100">
                      {p.trainerName}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        p.role === 'master'
                          ? 'bg-amber-500/20 text-amber-200'
                          : 'bg-[#1c222e] text-slate-300'
                      }`}
                    >
                      {p.role === 'master' ? 'Master' : 'Giocatore'}
                    </span>
                    <RankBadge rank={p.trainerRank} />
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        void grantRoomPlayerReward(p.playerId, {
                          moneyDelta: 500,
                        });
                        setMasterToast(
                          `+₽500 assegnati a ${p.trainerName}.`,
                        );
                      }}
                      className="rounded border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-200 hover:bg-amber-500/25"
                    >
                      +₽500
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void grantRoomPlayerReward(p.playerId, {
                          itemId: rewardItemId,
                          itemQty: 1,
                        });
                        setMasterToast(
                          `+1 ${
                            data.itemsMap[rewardItemId]?.nameIt ?? rewardItemId
                          } assegnato a ${p.trainerName}.`,
                        );
                      }}
                      className="rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/25"
                    >
                      +Oggetto
                    </button>
                  </div>
                </div>

                {p.team.length === 0 ? (
                  <p className="text-xs text-slate-500">Nessun Pokémon attivo.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {p.team.map((pkmn) => {
                      const sp = data.speciesMap[pkmn.speciesId];
                      const stats = sp
                        ? calculateDerivedStats(pkmn, sp, activeDefenseMode)
                        : null;
                      const maxHp = stats?.maxHp ?? pkmn.currentHp;
                      const refId = makeCombatantRef(
                        p.playerId,
                        pkmn.instanceId,
                      );
                      return (
                        <li
                          key={pkmn.instanceId}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#202736] bg-[#151922] px-2.5 py-1.5 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <PokemonSprite
                              species={sp}
                              speciesId={pkmn.speciesId}
                              name={sp?.name ?? pkmn.nickname}
                              typeChart={data.typeChart}
                              size="xs"
                            />
                            <span className="truncate font-semibold text-slate-100">
                              {pkmn.nickname}
                            </span>
                            <RankBadge rank={pkmn.rank} />
                            <span className="font-mono-num text-slate-400">
                              PS {pkmn.currentHp}/{maxHp} • PA {pkmn.trainingPoints}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                void updateRoomPokemon(refId, (prev) => ({
                                  ...prev,
                                  trainingPoints: prev.trainingPoints + 1,
                                }))
                              }
                              className="rounded border border-amber-500/35 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200 hover:bg-amber-500/20"
                            >
                              +1 PA
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void updateRoomPokemon(refId, (prev) => ({
                                  ...prev,
                                  currentHp: Math.max(0, prev.currentHp - 1),
                                }))
                              }
                              className="rounded border border-red-500/35 bg-red-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-red-200 hover:bg-red-500/20"
                            >
                              −1 PS
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void updateRoomPokemon(refId, (prev) => ({
                                  ...prev,
                                  currentHp: maxHp,
                                  statuses: [],
                                }))
                              }
                              className="rounded border border-emerald-500/35 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-200 hover:bg-emerald-500/20"
                            >
                              Cura
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                void setRoomAttacker(refId);
                                setActiveTab('arena');
                              }}
                              className="rounded border border-[#303a4f] bg-[#1c222e] px-2 py-0.5 text-[10px] font-semibold text-slate-200 hover:bg-[#262f40]"
                            >
                              Att.
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                void setRoomDefender(refId);
                                setActiveTab('arena');
                              }}
                              className="rounded border border-[#303a4f] bg-[#1c222e] px-2 py-0.5 text-[10px] font-semibold text-slate-200 hover:bg-[#262f40]"
                            >
                              Dif.
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
