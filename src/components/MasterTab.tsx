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
  HABITAT_CONFIGS,
  RANK_CONFIGS,
  RANK_ORDER,
  calculateDerivedStats,
  createSecretMasterRoll,
  generateHabitatEncounter,
  generateHordeEncounter,
  generateWildPokemon,
  getEffectiveAttributeMax,
  rollInitiative,
  type HabitatId,
  type SecretRollEntry,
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
  NpcTrainer,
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
  const npcRoster = useGameStore((s) => s.npcRoster);
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const setRoomDialogOpen = useGameStore((s) => s.setRoomDialogOpen);
  const addWildPokemon = useGameStore((s) => s.addWildPokemon);
  const removeWildPokemon = useGameStore((s) => s.removeWildPokemon);
  const sendWildToArenaAsDefender = useGameStore(
    (s) => s.sendWildToArenaAsDefender,
  );
  const saveNpcTrainer = useGameStore((s) => s.saveNpcTrainer);
  const removeNpcTrainer = useGameStore((s) => s.removeNpcTrainer);
  const appendCombatLog = useGameStore((s) => s.appendCombatLog);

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
  const saveRoomNpcTrainer = useRoomStore((s) => s.saveRoomNpcTrainer);
  const removeRoomNpcTrainer = useRoomStore((s) => s.removeRoomNpcTrainer);
  const tradeRoomItem = useRoomStore((s) => s.tradeRoomItem);
  const tradeRoomPokemon = useRoomStore((s) => s.tradeRoomPokemon);
  const appendRoomLog = useRoomStore((s) => s.appendRoomLog);

  const isLive = Boolean(
    roomCode &&
      roomDoc &&
      (roomStatus === 'connected' || roomStatus === 'reconnecting'),
  );
  const activeDefenseMode =
    isLive && roomDoc ? roomDoc.defenseMode : defenseMode;
  const activeWildRoster = isLive && roomDoc ? roomDoc.wildRoster : wildRoster;
  const activeNpcRoster =
    isLive && roomDoc ? (roomDoc.npcRoster ?? []) : npcRoster;

  const [localInitOrder, setLocalInitOrder] = useState<InitiativeEntry[]>([]);
  const [localTurnIndex, setLocalTurnIndex] = useState<number>(0);
  const [rewardItemId, setRewardItemId] = useState<string>(
    data.items[0]?.id ?? 'poke-ball',
  );
  const [masterToast, setMasterToast] = useState<string | null>(null);

  // Blocco 4 state: Habitat, Horde, NPC Roster, Secret Rolls, Live Trade
  const [selectedHabitat, setSelectedHabitat] = useState<HabitatId>('forest');
  const [hordeCount, setHordeCount] = useState<number>(3);
  const [npcName, setNpcName] = useState('');
  const [npcTitle, setNpcTitle] = useState('Capopalestra');
  const [npcRank, setNpcRank] = useState<RankId>('standard');
  const [secretLabel, setSecretLabel] = useState('');
  const [secretPool, setSecretPool] = useState<number>(4);
  const [secretRolls, setSecretRolls] = useState<SecretRollEntry[]>([]);
  const [tradeFromId, setTradeFromId] = useState<string>('');
  const [tradeToId, setTradeToId] = useState<string>('');
  const [tradeItemId, setTradeItemId] = useState<string>(
    data.items[0]?.id ?? 'poke-ball',
  );
  const [tradePkmnAId, setTradePkmnAId] = useState<string>('');
  const [tradePkmnBId, setTradePkmnBId] = useState<string>('');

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
  const [specialWildTag, setSpecialWildTag] = useState<
    'none' | 'boss' | 'shadow' | 'uncatchable'
  >('none');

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
    setPreview({
      ...generated,
      specialWildTag,
    });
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

          <div>
            <label
              htmlFor="wild-special-tag"
              className="mb-1 block text-xs font-medium text-slate-400"
            >
              Flag Master (Boss / Ombra / Non Catturabile)
            </label>
            <select
              id="wild-special-tag"
              value={specialWildTag}
              onChange={(e) => {
                const tag = e.target.value as
                  | 'none'
                  | 'boss'
                  | 'shadow'
                  | 'uncatchable';
                setSpecialWildTag(tag);
                setPreview((prev) => ({ ...prev, specialWildTag: tag }));
              }}
              className="w-full rounded-lg border border-[#303a4f] bg-[#10141c] px-3 py-2 text-xs text-slate-100"
            >
              <option value="none">Selvatico Standard</option>
              <option value="boss">Boss (+2 Difficoltà Cattura)</option>
              <option value="shadow">Ombra / Shadow (+2 Difficoltà Cattura)</option>
              <option value="uncatchable">Non Catturabile (Bloccato)</option>
            </select>
          </div>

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

      {/* Blocco 4 (alpha-1.0.S): 8 Habitat, Orde (2-5), Roster PNG / Capipalestra, Tiri Segreti & Scambi Live */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Generatore 8 Habitat & Orde */}
        <section className="space-y-3 rounded-2xl border border-[#283142] bg-[#151922] p-4">
          <h2 className="font-display flex items-center gap-2 text-sm font-bold text-slate-100">
            <Dices className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            Incontri per 8 Habitat (p. 610) &amp; Orde (2–5)
          </h2>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <select
              aria-label="Habitat Incontro"
              value={selectedHabitat}
              onChange={(e) => setSelectedHabitat(e.target.value as HabitatId)}
              className="rounded-lg border border-[#303a4f] bg-[#10141c] px-2.5 py-2 text-xs text-slate-100"
            >
              {(Object.keys(HABITAT_CONFIGS) as HabitatId[]).map((hid) => (
                <option key={hid} value={hid}>
                  {HABITAT_CONFIGS[hid].nameIt}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                const enc = generateHabitatEncounter(
                  selectedHabitat,
                  rank,
                  data.pokedex,
                  data.movesMap,
                  activeDefenseMode,
                );
                setSpeciesId(enc.species.id);
                setPreview(enc.pokemon);
                setMasterToast(
                  `🌿 Incontro in ${enc.habitat.nameIt}: apparso ${enc.species.name} (${RANK_CONFIGS[rank].nameIt})!`,
                );
              }}
              className="rounded-lg bg-emerald-500/20 px-3 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-500/30"
            >
              Genera Incontro Habitat
            </button>
          </div>
          <p className="text-[11px] text-slate-400">
            {HABITAT_CONFIGS[selectedHabitat].descriptionIt}
          </p>

          <div className="flex flex-wrap items-center gap-2 border-t border-[#283142] pt-3">
            <span className="text-xs font-semibold text-slate-300">
              Genera Orda di {data.speciesMap[speciesId]?.name ?? 'Pokémon'}:
            </span>
            <select
              aria-label="Numero Pokémon Orda"
              value={hordeCount}
              onChange={(e) => setHordeCount(Number(e.target.value))}
              className="rounded-lg border border-[#303a4f] bg-[#10141c] px-2 py-1 text-xs text-slate-100"
            >
              {[2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n} Pokémon
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                const sp = data.speciesMap[speciesId];
                if (!sp) return;
                const horde = generateHordeEncounter(
                  sp,
                  rank,
                  hordeCount,
                  data.movesMap,
                  activeDefenseMode,
                );
                for (const m of horde) {
                  handleSaveWild(m);
                }
                setMasterToast(
                  `🐾 Orda di ${horde.length}× ${sp.name} aggiunta agli Incontri!`,
                );
              }}
              className="rounded-lg bg-[#e5484d]/20 px-3 py-1.5 text-xs font-bold text-red-200 hover:bg-[#e5484d]/30"
            >
              Aggiungi Orda agli Incontri
            </button>
          </div>
        </section>

        {/* Tiri Segreti del Master */}
        <section className="space-y-3 rounded-2xl border border-[#283142] bg-[#151922] p-4">
          <h2 className="font-display flex items-center gap-2 text-sm font-bold text-slate-100">
            <EyeOff className="h-4 w-4 text-purple-400" aria-hidden="true" />
            Tiri Segreti del Master (Privati finché non rivelati)
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={secretLabel}
              onChange={(e) => setSecretLabel(e.target.value)}
              placeholder="Es. Percezione PNG / Trappola..."
              className="min-w-0 flex-1 rounded-lg border border-[#303a4f] bg-[#10141c] px-2.5 py-1.5 text-xs text-slate-100"
            />
            <input
              type="number"
              min={1}
              max={20}
              value={secretPool}
              onChange={(e) =>
                setSecretPool(Math.max(1, Math.min(20, Number(e.target.value) || 1)))
              }
              aria-label="Numero dadi tiro segreto"
              className="w-16 rounded-lg border border-[#303a4f] bg-[#10141c] px-2 py-1.5 text-xs text-slate-100"
            />
            <button
              type="button"
              onClick={() => {
                const entry = createSecretMasterRoll(secretLabel, secretPool);
                setSecretRolls((prev) => [entry, ...prev.slice(0, 9)]);
                setSecretLabel('');
              }}
              className="rounded-lg bg-purple-500/25 px-3 py-1.5 text-xs font-bold text-purple-100 hover:bg-purple-500/35"
            >
              Tira Segreto
            </button>
          </div>

          {secretRolls.length > 0 && (
            <ul className="max-h-40 space-y-1.5 overflow-y-auto">
              {secretRolls.map((r) => (
                <li
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#283142] bg-[#10141c] px-2.5 py-1.5 text-xs"
                >
                  <div>
                    <span className="font-semibold text-slate-200">{r.label}</span>{' '}
                    <span className="font-mono-num text-purple-300">
                      ({r.dicePool}d6 → {r.successes} succ. [{r.dice.join(', ')}])
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={r.revealed}
                    onClick={() => {
                      const msg = `🎲 [Tiro Master Rivelato] ${r.label}: ${r.dicePool}d6 → ${r.successes} successi [${r.dice.join(', ')}]`;
                      if (isLive) void appendRoomLog('info', msg);
                      else appendCombatLog('info', msg);
                      setSecretRolls((prev) =>
                        prev.map((x) =>
                          x.id === r.id ? { ...x, revealed: true } : x,
                        ),
                      );
                    }}
                    className="rounded bg-purple-500/20 px-2 py-0.5 text-[11px] font-bold text-purple-200 hover:bg-purple-500/30 disabled:opacity-40"
                  >
                    {r.revealed ? 'Rivelato ✓' : 'Rivela ai Giocatori'}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Roster Allenatori PNG / Capipalestra */}
      <section className="space-y-3 rounded-2xl border border-[#283142] bg-[#151922] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display flex items-center gap-2 text-sm font-bold text-slate-100">
            <Crown className="h-4 w-4 text-amber-400" aria-hidden="true" />
            Roster Allenatori PNG / Capipalestra ({activeNpcRoster.length})
          </h2>
          <span className="text-[11px] text-slate-400">
            Crea PNG con squadre fino a 6 Pokémon e caricali negli Incontri/Arena
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
          <input
            type="text"
            value={npcName}
            onChange={(e) => setNpcName(e.target.value)}
            placeholder="Nome PNG (es. Brock)"
            className="rounded-lg border border-[#303a4f] bg-[#10141c] px-2.5 py-1.5 text-xs text-slate-100"
          />
          <input
            type="text"
            value={npcTitle}
            onChange={(e) => setNpcTitle(e.target.value)}
            placeholder="Titolo (es. Capopalestra)"
            className="rounded-lg border border-[#303a4f] bg-[#10141c] px-2.5 py-1.5 text-xs text-slate-100"
          />
          <select
            aria-label="Rango PNG"
            value={npcRank}
            onChange={(e) => setNpcRank(e.target.value as RankId)}
            className="rounded-lg border border-[#303a4f] bg-[#10141c] px-2 py-1.5 text-xs text-slate-100"
          >
            {RANK_ORDER.map((r) => (
              <option key={r} value={r}>
                {RANK_CONFIGS[r].nameIt}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              const name = npcName.trim() || 'Allenatore PNG';
              const newNpc: NpcTrainer = {
                id: `npc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                name,
                title: npcTitle.trim() || 'PNG',
                rank: npcRank,
                team: [
                  {
                    ...preview,
                    instanceId: `npc-pkmn-${Date.now()}`,
                    nickname: `${preview.nickname} (${name})`,
                    specialWildTag: 'uncatchable',
                  },
                ],
              };
              if (isLive) void saveRoomNpcTrainer(newNpc);
              else saveNpcTrainer(newNpc);
              setNpcName('');
              setMasterToast(`👑 PNG ${name} creato con ${preview.nickname}!`);
            }}
            className="rounded-lg bg-amber-500/20 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/30"
          >
            + Crea PNG con Anteprima
          </button>
        </div>

        {activeNpcRoster.length > 0 && (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {activeNpcRoster.map((npc) => (
              <div
                key={npc.id}
                className="space-y-2 rounded-xl border border-[#283142] bg-[#10141c] p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-sm font-bold text-slate-100">
                      {npc.title} {npc.name}
                    </span>{' '}
                    <RankBadge rank={npc.rank} />
                  </div>
                  <div className="flex items-center gap-1.5">
                    {npc.team.length < 6 && (
                      <button
                        type="button"
                        onClick={() => {
                          const updated: NpcTrainer = {
                            ...npc,
                            team: [
                              ...npc.team,
                              {
                                ...preview,
                                instanceId: `npc-pkmn-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                                nickname: `${preview.nickname} (${npc.name})`,
                                specialWildTag: 'uncatchable',
                              },
                            ],
                          };
                          if (isLive) void saveRoomNpcTrainer(updated);
                          else saveNpcTrainer(updated);
                        }}
                        className="rounded bg-sky-500/20 px-2 py-0.5 text-[10px] font-bold text-sky-200 hover:bg-sky-500/30"
                      >
                        + Anteprima ({npc.team.length}/6)
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        for (const p of npc.team) {
                          handleSaveWild(p);
                        }
                        if (npc.team[0]) {
                          handleSendWildToArena(npc.team[0]);
                        }
                        setMasterToast(
                          `⚔️ Squadra di ${npc.name} (${npc.team.length}) caricata in Arena!`,
                        );
                      }}
                      className="rounded bg-[#e5484d] px-2 py-0.5 text-[10px] font-bold text-white hover:bg-[#d63d42]"
                    >
                      Carica in Arena
                    </button>
                    <button
                      type="button"
                      aria-label={`Elimina PNG ${npc.name}`}
                      onClick={() => {
                        if (isLive) void removeRoomNpcTrainer(npc.id);
                        else removeNpcTrainer(npc.id);
                      }}
                      className="rounded border border-red-500/30 p-1 text-red-300 hover:bg-red-500/15"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {npc.team.map((p) => (
                    <span
                      key={p.instanceId}
                      className="rounded-lg border border-[#283142] bg-[#151922] px-2 py-0.5 text-[11px] text-slate-300"
                    >
                      {p.nickname} ({p.currentHp} PS)
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Scambio Oggetti & Pokémon nella Stanza Live */}
      {isLive && roomDoc && Object.keys(roomDoc.players ?? {}).length >= 2 && (
        <section className="space-y-3 rounded-2xl border border-[#283142] bg-[#151922] p-4">
          <h2 className="font-display flex items-center gap-2 text-sm font-bold text-slate-100">
            <RefreshCw className="h-4 w-4 text-sky-400" aria-hidden="true" />
            Scambio Oggetti &amp; Pokémon nella Stanza Live (con Evoluzione da Scambio)
          </h2>

          {(() => {
            const players = Object.values(roomDoc.players);
            const pA =
              players.find((p) => p.playerId === tradeFromId) ?? players[0];
            const pB =
              players.find((p) => p.playerId === tradeToId) ??
              players.find((p) => p.playerId !== pA?.playerId) ??
              players[1];
            if (!pA || !pB) return null;
            const pkmnA =
              pA.team.find((x) => x.instanceId === tradePkmnAId) ?? pA.team[0];
            const pkmnB =
              pB.team.find((x) => x.instanceId === tradePkmnBId) ?? pB.team[0];

            return (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {/* Scambio Oggetti */}
                <div className="space-y-2 rounded-xl border border-[#283142] bg-[#10141c] p-3">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Trasferisci Oggetto tra Giocatori
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      aria-label="Da Giocatore"
                      value={pA.playerId}
                      onChange={(e) => setTradeFromId(e.target.value)}
                      className="rounded-lg border border-[#303a4f] bg-[#151922] px-2 py-1 text-xs text-slate-100"
                    >
                      {players.map((p) => (
                        <option key={p.playerId} value={p.playerId}>
                          Da: {p.trainerName}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="A Giocatore"
                      value={pB.playerId}
                      onChange={(e) => setTradeToId(e.target.value)}
                      className="rounded-lg border border-[#303a4f] bg-[#151922] px-2 py-1 text-xs text-slate-100"
                    >
                      {players.map((p) => (
                        <option key={p.playerId} value={p.playerId}>
                          A: {p.trainerName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex gap-1.5">
                    <select
                      aria-label="Oggetto da scambiare"
                      value={tradeItemId}
                      onChange={(e) => setTradeItemId(e.target.value)}
                      className="flex-1 rounded-lg border border-[#303a4f] bg-[#151922] px-2 py-1 text-xs text-slate-100"
                    >
                      {data.items.map((it) => (
                        <option key={it.id} value={it.id}>
                          {it.nameIt} (disp.: {pA.inventory?.[it.id] ?? 0})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await tradeRoomItem(
                          pA.playerId,
                          pB.playerId,
                          tradeItemId,
                          1,
                        );
                        if (res.ok) {
                          const itemName =
                            data.itemsMap[tradeItemId]?.nameIt ?? tradeItemId;
                          const msg = `🎒 Scambio: ${pA.trainerName} passa 1× ${itemName} a ${pB.trainerName}.`;
                          setMasterToast(msg);
                          void appendRoomLog('info', msg);
                        } else {
                          setMasterToast(res.errorIt ?? 'Scambio fallito.');
                        }
                      }}
                      className="rounded-lg bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-200 hover:bg-emerald-500/30"
                    >
                      Trasferisci
                    </button>
                  </div>
                </div>

                {/* Scambio Pokémon */}
                <div className="space-y-2 rounded-xl border border-[#283142] bg-[#10141c] p-3">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Scambia Pokémon (con check Evoluzione da Scambio)
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      aria-label="Pokémon Giocatore A"
                      value={pkmnA?.instanceId ?? ''}
                      onChange={(e) => setTradePkmnAId(e.target.value)}
                      className="rounded-lg border border-[#303a4f] bg-[#151922] px-2 py-1 text-xs text-slate-100"
                    >
                      {pA.team.map((pk) => (
                        <option key={pk.instanceId} value={pk.instanceId}>
                          {pA.trainerName}: {pk.nickname}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Pokémon Giocatore B"
                      value={pkmnB?.instanceId ?? ''}
                      onChange={(e) => setTradePkmnBId(e.target.value)}
                      className="rounded-lg border border-[#303a4f] bg-[#151922] px-2 py-1 text-xs text-slate-100"
                    >
                      {pB.team.map((pk) => (
                        <option key={pk.instanceId} value={pk.instanceId}>
                          {pB.trainerName}: {pk.nickname}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    disabled={!pkmnA || !pkmnB}
                    onClick={async () => {
                      if (!pkmnA || !pkmnB) return;
                      const res = await tradeRoomPokemon(
                        pA.playerId,
                        pkmnA.instanceId,
                        pB.playerId,
                        pkmnB.instanceId,
                        data.speciesMap,
                      );
                      if (res.ok) {
                        const evoNote =
                          res.tradeEvoNames && res.tradeEvoNames.length > 0
                            ? ` ✨ EVOLUZIONE DA SCAMBIO SBLOCCATA per: ${res.tradeEvoNames.join(', ')}!`
                            : '';
                        const msg = `🔄 Scambio Pokémon: ${pA.trainerName} (${pkmnA.nickname}) ⇄ ${pB.trainerName} (${pkmnB.nickname}).${evoNote}`;
                        setMasterToast(msg);
                        void appendRoomLog('info', msg);
                      } else {
                        setMasterToast(res.errorIt ?? 'Scambio Pokémon fallito.');
                      }
                    }}
                    className="w-full rounded-lg bg-sky-500/20 px-3 py-1.5 text-xs font-bold text-sky-200 hover:bg-sky-500/30 disabled:opacity-40"
                  >
                    Esegui Scambio Pokémon
                  </button>
                </div>
              </div>
            );
          })()}
        </section>
      )}
    </div>
  );
}
