import {
  useDeferredValue,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AlertTriangle,
  ArrowUpCircle,
  BookOpen,
  Check,
  Crown,
  Heart,
  Minus,
  Plus,
  Radio,
  RotateCcw,
  Search,
  Sparkles,
  Swords,
  Trash2,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  POKEROLE_NATURES_IT,
  RANK_CONFIGS,
  RANK_ORDER,
  STATUS_LABELS_IT,
  calculateDerivedStats,
  canOvercomeLimits,
  createPokemonFromSpecies,
  evolvePokemon,
  findEvolutionCandidates,
  getEffectiveAttributeMax,
  getInventoryCount,
  getLearnableMovesForRank,
  getNextRank,
  getRankIndex,
  getRetrainTpCost,
  getSpentPoints,
  inflictStatus,
  learnMoveOvercomeLimits,
  normalizeTrainer,
  parseEvolutionInfo,
  rankUpPokemon,
  rememberMoveWithTp,
  retrainPokemon,
  runCampRest,
  runDaycareStay,
  runTrainingSession,
  teachMoveViaTutor,
  type RankUpResult,
} from '../engine';
import type { GameData } from '../hooks/useGameData';
import { makeCombatantRef } from '../services/roomHelpers';
import { useGameStore } from '../store/useGameStore';
import { useRoomStore } from '../store/useRoomStore';
import type {
  MoveCategory,
  MoveData,
  PhysicalAttributeKey,
  PokemonInstance,
  PokemonSkillKey,
  PokemonType,
  RankId,
  SocialAttributeKey,
  StatusAilmentId,
} from '../types';
import { DotTrack } from './DotTrack';
import { PlayerSummarySheet } from './PlayerSummarySheet';
import { PokemonSprite } from './PokemonSprite';
import { RankBadge } from './RankBadge';
import { SpeciesPicker } from './SpeciesPicker';
import { TypeBadge } from './TypeBadge';

interface TeamTabProps {
  data: GameData;
}

const PHYSICAL_ATTRS: Array<{ key: PhysicalAttributeKey; label: string }> = [
  { key: 'strength', label: 'Forza' },
  { key: 'dexterity', label: 'Destrezza' },
  { key: 'vitality', label: 'Vitalità' },
  { key: 'special', label: 'Speciale' },
  { key: 'insight', label: 'Percezione' },
];

const SOCIAL_ATTRS: Array<{ key: SocialAttributeKey; label: string }> = [
  { key: 'tough', label: 'Grinta' },
  { key: 'cool', label: 'Classe' },
  { key: 'beauty', label: 'Bellezza' },
  { key: 'cute', label: 'Grazia' },
  { key: 'clever', label: 'Acume' },
];

const SKILL_GROUPS: Array<{
  title: string;
  items: Array<{ key: PokemonSkillKey; label: string }>;
}> = [
  {
    title: 'Combattimento',
    items: [
      { key: 'brawl', label: 'Rissa' },
      { key: 'channel', label: 'Incanalare' },
      { key: 'clash', label: 'Contrasto' },
      { key: 'evasion', label: 'Evasione' },
    ],
  },
  {
    title: 'Sopravvivenza',
    items: [
      { key: 'alert', label: 'Allerta' },
      { key: 'athletic', label: 'Atletica' },
      { key: 'nature', label: 'Natura' },
      { key: 'stealth', label: 'Furtività' },
    ],
  },
  {
    title: 'Sociali',
    items: [
      { key: 'charm', label: 'Fascino' },
      { key: 'etiquette', label: 'Etichetta' },
      { key: 'intimidate', label: 'Intimidire' },
      { key: 'perform', label: 'Esibire' },
    ],
  },
];

const ATTR_SHORT_IT: Record<string, string> = {
  strength: 'Forza',
  dexterity: 'Destrezza',
  vitality: 'Vitalità',
  special: 'Speciale',
  insight: 'Percezione',
  tough: 'Grinta',
  cool: 'Classe',
  beauty: 'Bellezza',
  cute: 'Grazia',
  clever: 'Acume',
  will: 'Volontà',
};

const SKILL_SHORT_IT: Record<string, string> = {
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

const STATUS_LIST: StatusAilmentId[] = [
  'burn1',
  'burn2',
  'burn3',
  'paralysis',
  'poison',
  'badlyPoisoned',
  'sleep',
  'confusion',
  'frozen',
];

export function TeamTab({ data }: TeamTabProps) {
  const team = useGameStore((s) => s.team);
  const box = useGameStore((s) => s.box);
  const selectedTeamId = useGameStore((s) => s.selectedTeamId);
  const defenseMode = useGameStore((s) => s.defenseMode);
  const trainer = useGameStore((s) => s.trainer);
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const uiRole = useGameStore((s) => s.uiRole);
  const setRoomDialogOpen = useGameStore((s) => s.setRoomDialogOpen);
  const setSelectedTeamId = useGameStore((s) => s.setSelectedTeamId);
  const addPokemonToTeam = useGameStore((s) => s.addPokemonToTeam);
  const removePokemonFromTeam = useGameStore((s) => s.removePokemonFromTeam);
  const movePokemonToBox = useGameStore((s) => s.movePokemonToBox);
  const movePokemonToTeam = useGameStore((s) => s.movePokemonToTeam);
  const removePokemonFromBox = useGameStore((s) => s.removePokemonFromBox);
  const updatePokemon = useGameStore((s) => s.updatePokemon);
  const updateTrainer = useGameStore((s) => s.updateTrainer);
  const appendCombatLog = useGameStore((s) => s.appendCombatLog);
  const sendPokemonToArenaAsAttacker = useGameStore(
    (s) => s.sendPokemonToArenaAsAttacker,
  );

  const roomStatus = useRoomStore((s) => s.status);
  const roomCode = useRoomStore((s) => s.roomCode);
  const roomDoc = useRoomStore((s) => s.roomDoc);
  const roomPlayerId = useRoomStore((s) => s.playerId);
  const setRoomAttacker = useRoomStore((s) => s.setRoomAttacker);
  const setRoomDefender = useRoomStore((s) => s.setRoomDefender);
  const appendRoomLog = useRoomStore((s) => s.appendRoomLog);

  const isLive = Boolean(
    roomCode &&
      roomDoc &&
      (roomStatus === 'connected' || roomStatus === 'reconnecting'),
  );

  const otherParticipants = useMemo(() => {
    if (!isLive || !roomDoc) return [];
    return Object.values(roomDoc.players ?? {})
      .filter((p) => p.playerId !== roomPlayerId)
      .sort((a, b) => {
        if (a.role === 'master' && b.role !== 'master') return -1;
        if (b.role === 'master' && a.role !== 'master') return 1;
        return a.trainerName.localeCompare(b.trainerName, 'it');
      });
  }, [isLive, roomDoc, roomPlayerId]);

  const selectedPokemon = useMemo(
    () =>
      team.find((p) => p.instanceId === selectedTeamId) ?? team[0] ?? null,
    [team, selectedTeamId],
  );

  const selectedSpecies = selectedPokemon
    ? data.speciesMap[selectedPokemon.speciesId]
    : undefined;

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [movesModalOpen, setMovesModalOpen] = useState(false);
  const [evolveModalOpen, setEvolveModalOpen] = useState(false);
  const [evolveTargetId, setEvolveTargetId] = useState<string>('');
  const [evolveTpCost, setEvolveTpCost] = useState<number>(30);
  const [trainAttr, setTrainAttr] = useState<PhysicalAttributeKey>('strength');
  const [trainSkill, setTrainSkill] = useState<PokemonSkillKey>('athletic');
  const [daycareDays, setDaycareDays] = useState<number>(1);
  const [consumeCampFood, setConsumeCampFood] = useState<boolean>(true);
  const [outOfCombatNotice, setOutOfCombatNotice] = useState<string | null>(
    null,
  );
  const [evolveFreeRetrain, setEvolveFreeRetrain] = useState<boolean>(false);
  const [progressionNotice, setProgressionNotice] = useState<string | null>(null);
  const [overcomeError, setOvercomeError] = useState<string | null>(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [rankUpBanner, setRankUpBanner] = useState<RankUpResult | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);
  const [statusToAdd, setStatusToAdd] = useState<StatusAilmentId>('paralysis');
  const [spendTpOnRankUp, setSpendTpOnRankUp] = useState(false);

  // Add Pokémon Modal state
  const [newSpeciesId, setNewSpeciesId] = useState<string>(
    data.pokedex[0]?.id ?? 'bulbasaur',
  );
  const [newRank, setNewRank] = useState<RankId>(trainer.rank);
  const [newNickname, setNewNickname] = useState('');
  const [newAbilityId, setNewAbilityId] = useState<string>(
    data.pokedex[0]?.abilities[0] ?? 'overgrow',
  );

  // Manage Moves Modal filter & search state
  const [moveMode, setMoveMode] = useState<'species' | 'all'>('species');
  const [moveQuery, setMoveQuery] = useState('');
  const [moveTypeFilter, setMoveTypeFilter] = useState<PokemonType | ''>('');
  const [moveCategoryFilter, setMoveCategoryFilter] = useState<
    MoveCategory | ''
  >('');
  const [moveRankFilter, setMoveRankFilter] = useState<RankId | ''>('');
  const [moveVisibleCount, setMoveVisibleCount] = useState(60);
  const deferredMoveQuery = useDeferredValue(moveQuery);

  const addDialogRef = useRef<HTMLDialogElement>(null);
  const movesDialogRef = useRef<HTMLDialogElement>(null);
  const evolveDialogRef = useRef<HTMLDialogElement>(null);
  const addTitleId = useId();
  const movesTitleId = useId();
  const evolveTitleId = useId();
  const moveSearchId = useId();
  const moveTypeId = useId();
  const moveCategoryId = useId();
  const moveRankId = useId();

  useEffect(() => {
    const d = addDialogRef.current;
    if (!d) return;
    if (addModalOpen && !d.open) d.showModal();
    else if (!addModalOpen && d.open) d.close();
  }, [addModalOpen]);

  useEffect(() => {
    const d = movesDialogRef.current;
    if (!d) return;
    if (movesModalOpen && !d.open) d.showModal();
    else if (!movesModalOpen && d.open) d.close();
  }, [movesModalOpen]);

  useEffect(() => {
    const d = evolveDialogRef.current;
    if (!d) return;
    if (evolveModalOpen && !d.open) d.showModal();
    else if (!evolveModalOpen && d.open) d.close();
  }, [evolveModalOpen]);

  const handleOpenAddModal = () => {
    const sp = data.speciesMap[newSpeciesId] ?? data.pokedex[0];
    if (sp) {
      setNewSpeciesId(sp.id);
      setNewAbilityId(sp.abilities[0] ?? '');
    }
    setNewNickname('');
    setNewRank(trainer.rank);
    setAddModalOpen(true);
  };

  const handleOpenMovesModal = () => {
    setMoveMode('species');
    setMoveQuery('');
    setMoveTypeFilter('');
    setMoveCategoryFilter('');
    setMoveRankFilter('');
    setMoveVisibleCount(60);
    setMovesModalOpen(true);
  };

  const handleCreatePokemon = (e: React.FormEvent) => {
    e.preventDefault();
    const sp = data.speciesMap[newSpeciesId];
    if (!sp) return;
    const created = createPokemonFromSpecies(sp, newRank, data.movesMap, {
      nickname: newNickname,
      abilityId: newAbilityId,
      defenseMode,
    });
    const res = addPokemonToTeam(created);
    if (!res.ok) {
      setStatusFeedback(res.reason ?? 'Squadra al completo.');
    } else {
      setRankUpBanner(null);
      setAddModalOpen(false);
    }
  };

  const derived = useMemo(() => {
    if (!selectedPokemon || !selectedSpecies) return null;
    return calculateDerivedStats(selectedPokemon, selectedSpecies, defenseMode);
  }, [selectedPokemon, selectedSpecies, defenseMode]);

  const spending = useMemo(() => {
    if (!selectedPokemon || !selectedSpecies) return null;
    return getSpentPoints(selectedPokemon, selectedSpecies);
  }, [selectedPokemon, selectedSpecies]);

  const handleChangeAttr = (key: PhysicalAttributeKey, delta: number) => {
    if (!selectedPokemon || !selectedSpecies || !spending) return;
    const minVal = selectedSpecies.attributes[key].min;
    const maxVal = getEffectiveAttributeMax(
      selectedSpecies,
      selectedPokemon.rank,
      key,
    );
    const curVal = selectedPokemon.attributes[key];
    const nextVal = curVal + delta;
    if (nextVal < minVal || nextVal > maxVal) return;
    if (delta > 0 && spending.attributePointsRemaining <= 0) return;

    updatePokemon(selectedPokemon.instanceId, (prev) => {
      const updated: PokemonInstance = {
        ...prev,
        attributes: {
          ...prev.attributes,
          [key]: nextVal,
        },
      };
      const oldStats = calculateDerivedStats(prev, selectedSpecies, defenseMode);
      const newStats = calculateDerivedStats(
        updated,
        selectedSpecies,
        defenseMode,
      );
      if (newStats.maxHp > oldStats.maxHp) {
        updated.currentHp = Math.min(
          newStats.maxHp,
          prev.currentHp + (newStats.maxHp - oldStats.maxHp),
        );
      } else {
        updated.currentHp = Math.min(newStats.maxHp, prev.currentHp);
      }
      if (newStats.maxWill > oldStats.maxWill) {
        updated.currentWill = Math.min(
          newStats.maxWill,
          prev.currentWill + (newStats.maxWill - oldStats.maxWill),
        );
      } else {
        updated.currentWill = Math.min(newStats.maxWill, prev.currentWill);
      }
      return updated;
    });
  };

  const handleChangeSocial = (key: SocialAttributeKey, delta: number) => {
    if (!selectedPokemon || !spending) return;
    const curVal = selectedPokemon.socialAttributes[key];
    const nextVal = curVal + delta;
    if (nextVal < 1 || nextVal > 5) return;
    if (delta > 0 && spending.socialPointsRemaining <= 0) return;

    updatePokemon(selectedPokemon.instanceId, (prev) => ({
      ...prev,
      socialAttributes: {
        ...prev.socialAttributes,
        [key]: nextVal,
      },
    }));
  };

  const handleChangeSkill = (key: PokemonSkillKey, delta: number) => {
    if (!selectedPokemon || !spending) return;
    const curVal = selectedPokemon.skills[key] ?? 0;
    const nextVal = curVal + delta;
    if (nextVal < 0 || nextVal > spending.skillLimit) return;
    if (delta > 0 && spending.skillPointsRemaining <= 0) return;

    updatePokemon(selectedPokemon.instanceId, (prev) => ({
      ...prev,
      skills: {
        ...prev.skills,
        [key]: nextVal,
      },
    }));
  };

  const handleRankUp = () => {
    if (!selectedPokemon || !selectedSpecies) return;
    const nextRank = getNextRank(selectedPokemon.rank);
    if (!nextRank) return;
    const tpCost = RANK_CONFIGS[nextRank].rankUpTpCost;
    const shouldSpendTp =
      spendTpOnRankUp && selectedPokemon.trainingPoints >= tpCost;

    const result = rankUpPokemon(
      selectedPokemon,
      selectedSpecies,
      defenseMode,
      { spendTp: shouldSpendTp },
    );
    updatePokemon(selectedPokemon.instanceId, result.updatedPokemon);
    setRankUpBanner(result);
  };

  const handleToggleMove = (moveId: string) => {
    if (!selectedPokemon || !derived) return;
    setOvercomeError(null);
    const knows = selectedPokemon.knownMoveIds.includes(moveId);
    if (knows) {
      updatePokemon(selectedPokemon.instanceId, (prev) => ({
        ...prev,
        knownMoveIds: prev.knownMoveIds.filter((id) => id !== moveId),
        overcomeLimitMoveId:
          prev.overcomeLimitMoveId === moveId
            ? undefined
            : prev.overcomeLimitMoveId,
      }));
    } else {
      if (selectedPokemon.knownMoveIds.length >= derived.maxKnownMoves) return;
      updatePokemon(selectedPokemon.instanceId, (prev) => ({
        ...prev,
        knownMoveIds: [...prev.knownMoveIds, moveId],
      }));
    }
  };

  const handleLearnOvercomeLimits = (moveId: string, moveRank: RankId) => {
    if (!selectedPokemon || !selectedSpecies) return;
    const res = learnMoveOvercomeLimits(
      selectedPokemon,
      selectedSpecies,
      moveId,
      moveRank,
      { spendTp: true },
    );
    if (!res.ok) {
      setOvercomeError(res.reasonIt);
      return;
    }
    setOvercomeError(null);
    updatePokemon(selectedPokemon.instanceId, res.updatedPokemon);
    setProgressionNotice(
      `${selectedPokemon.nickname} ha Superato i Limiti e imparato ${
        data.movesMap[moveId]?.nameIt ?? moveId
      } (−${res.tpSpent} PA)!`,
    );
  };

  const evolutionCandidates = useMemo(
    () =>
      selectedSpecies
        ? findEvolutionCandidates(selectedSpecies, data.pokedex)
        : [],
    [selectedSpecies, data.pokedex],
  );

  const handleOpenEvolveModal = () => {
    if (!selectedPokemon || !selectedSpecies) return;
    const info = parseEvolutionInfo(selectedSpecies);
    const firstCand = evolutionCandidates[0] ?? selectedSpecies;
    setEvolveTargetId(firstCand.id);
    setEvolveTpCost(info.suggestedTpCost);
    setEvolveFreeRetrain(false);
    setEvolveModalOpen(true);
  };

  const handleConfirmEvolve = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPokemon || !selectedSpecies) return;
    const nextSpecies = data.speciesMap[evolveTargetId];
    if (!nextSpecies || nextSpecies.id === selectedSpecies.id) return;
    const res = evolvePokemon(
      selectedPokemon,
      selectedSpecies,
      nextSpecies,
      defenseMode,
      {
        tpCost: evolveTpCost,
        freeRetrain: evolveFreeRetrain,
      },
    );
    updatePokemon(selectedPokemon.instanceId, res.updatedPokemon);
    setEvolveModalOpen(false);
    setProgressionNotice(
      `${selectedPokemon.nickname} si è evoluto in ${nextSpecies.name}! PS Max ${res.oldMaxHp} → ${res.newMaxHp}${
        res.tpSpent > 0 ? ` (−${res.tpSpent} PA)` : ''
      }${res.retrained ? ' • Riallenamento gratuito applicato.' : ''}`,
    );
  };

  const handleRetrain = (spendTp: boolean) => {
    if (!selectedPokemon || !selectedSpecies) return;
    const cost = getRetrainTpCost(selectedPokemon.rank);
    if (spendTp && selectedPokemon.trainingPoints < cost) return;
    const res = retrainPokemon(selectedPokemon, selectedSpecies, defenseMode, {
      spendTp,
    });
    updatePokemon(selectedPokemon.instanceId, res.updatedPokemon);
    setProgressionNotice(
      `${selectedPokemon.nickname} riallenato${
        res.tpSpent > 0 ? ` (−${res.tpSpent} PA)` : ' (gratuito)'
      }: ora puoi ridistribuire tutti i punti di Rango!${
        res.excessMovesCount > 0
          ? ` Attenzione: dimentica ${res.excessMovesCount} mosse in eccesso (limite ${res.newMaxMoves}).`
          : ''
      }`,
    );
  };

  const handleInflictStatus = () => {
    if (!selectedPokemon || !selectedSpecies) return;
    const res = inflictStatus(selectedPokemon, selectedSpecies, statusToAdd);
    if (res.blockedReason) {
      setStatusFeedback(res.blockedReason);
      return;
    }
    updatePokemon(selectedPokemon.instanceId, res.updatedPokemon);
    setStatusFeedback(
      res.immediateDamage > 0
        ? `Applicato ${STATUS_LABELS_IT[res.appliedId!]} (−${res.immediateDamage} PS immediati).`
        : `Applicato ${STATUS_LABELS_IT[res.appliedId!]}.`,
    );
  };

  const nextRankId = selectedPokemon ? getNextRank(selectedPokemon.rank) : null;
  const nextRankConfig = nextRankId ? RANK_CONFIGS[nextRankId] : null;
  const isDisobedient = selectedPokemon
    ? getRankIndex(selectedPokemon.rank) > getRankIndex(trainer.rank)
    : false;

  const moveTypeOptions = useMemo(() => {
    return (Object.keys(data.typeChart) as PokemonType[]).sort((a, b) =>
      (data.typeChart[a]?.nameIt ?? a).localeCompare(
        data.typeChart[b]?.nameIt ?? b,
        'it',
      ),
    );
  }, [data.typeChart]);

  const speciesLearnsetRankMap = useMemo(() => {
    const map: Record<string, RankId> = {};
    if (!selectedSpecies) return map;
    for (const entry of selectedSpecies.learnset) {
      map[entry.moveId] = entry.rank;
    }
    return map;
  }, [selectedSpecies]);

  const filteredMoves = useMemo(() => {
    if (!selectedPokemon || !selectedSpecies) return [];

    const learnableSet = new Set(
      getLearnableMovesForRank(selectedSpecies, selectedPokemon.rank),
    );
    const q = deferredMoveQuery.trim().toLowerCase();

    const baseList: Array<{
      move: MoveData;
      rank: RankId | null;
      unlocked: boolean;
      isCurrentRank: boolean;
    }> = [];

    if (moveMode === 'species') {
      for (const entry of selectedSpecies.learnset) {
        const move = data.movesMap[entry.moveId];
        if (!move) continue;
        baseList.push({
          move,
          rank: entry.rank,
          unlocked: learnableSet.has(entry.moveId),
          isCurrentRank: entry.rank === selectedPokemon.rank,
        });
      }
    } else {
      for (const move of data.moves) {
        const learnRank = speciesLearnsetRankMap[move.id] ?? null;
        baseList.push({
          move,
          rank: learnRank,
          unlocked: true,
          isCurrentRank: learnRank === selectedPokemon.rank,
        });
      }
    }

    return baseList.filter(({ move, rank }) => {
      if (moveTypeFilter && move.type !== moveTypeFilter) return false;
      if (moveCategoryFilter && move.category !== moveCategoryFilter)
        return false;
      if (moveMode === 'species' && moveRankFilter && rank !== moveRankFilter)
        return false;
      if (q) {
        const match =
          move.nameIt.toLowerCase().includes(q) ||
          move.name.toLowerCase().includes(q) ||
          move.effectIt.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [
    data.moves,
    data.movesMap,
    deferredMoveQuery,
    moveCategoryFilter,
    moveMode,
    moveRankFilter,
    moveTypeFilter,
    selectedPokemon,
    selectedSpecies,
    speciesLearnsetRankMap,
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-100">
            Squadra &amp; Schede Pokémon
          </h1>
          <p className="text-sm text-slate-400">
            Gestisci la tua squadra (max 6), distribuisci i punti nel rispetto
            dei limiti di specie e sali di Rango in un clic.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenAddModal}
          disabled={team.length >= 6}
          className="inline-flex items-center gap-2 rounded-lg bg-[#e5484d] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#f2555a] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Aggiungi dal Pokédex ({team.length}/6)</span>
        </button>
      </div>

      {/* Team Roster Strip */}
      <section aria-label="Elenco squadra attiva">
        {team.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#39465e] bg-[#151922] p-8 text-center">
            <p className="text-sm text-slate-300">
              Nessun Pokémon in squadra. Aggiungi un compagno dal Pokédex o
              catturane uno nell&apos;Arena.
            </p>
            <button
              type="button"
              onClick={handleOpenAddModal}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#e5484d] px-4 py-2 text-sm font-semibold text-white hover:bg-[#f2555a]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Scegli Primo Pokémon</span>
            </button>
            {uiRole === 'player' && (
              <button
                type="button"
                onClick={() => setRoomDialogOpen(true)}
                className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#303a4f] px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-[#1c222e]"
              >
                <Radio className="h-4 w-4" aria-hidden="true" />
                <span>Entra in una Stanza Live</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {team.map((pkmn) => {
              const sp = data.speciesMap[pkmn.speciesId];
              if (!sp) return null;
              const stats = calculateDerivedStats(pkmn, sp, defenseMode);
              const isSelected = selectedPokemon?.instanceId === pkmn.instanceId;
              const hpPct =
                stats.maxHp > 0
                  ? Math.round((pkmn.currentHp / stats.maxHp) * 100)
                  : 0;

              return (
                <button
                  key={pkmn.instanceId}
                  type="button"
                  onClick={() => {
                    setSelectedTeamId(pkmn.instanceId);
                    setIsEditMode(false);
                    setRankUpBanner(null);
                    setStatusFeedback(null);
                  }}
                  aria-pressed={isSelected}
                  className={`flex flex-col gap-2 rounded-xl border p-3.5 text-left transition-colors ${
                    isSelected
                      ? 'border-[#e5484d] bg-[#1c222e]'
                      : 'border-[#283142] bg-[#151922] hover:border-[#39465e] hover:bg-[#191f2a]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <PokemonSprite
                        species={sp}
                        typeChart={data.typeChart}
                        size="md"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-display truncate text-base font-bold text-slate-100">
                            {pkmn.nickname}
                          </span>
                          <span className="font-mono-num text-xs text-slate-400">
                            #{String(sp.dexNumber).padStart(3, '0')}
                          </span>
                        </div>
                        <span className="block truncate text-xs text-slate-400">
                          {sp.name}
                        </span>
                        <div className="mt-1 flex flex-wrap items-center gap-1">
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
                    <RankBadge rank={pkmn.rank} />
                  </div>

                  <div className="mt-1 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-400">PS</span>
                      <span className="font-mono-num font-semibold text-slate-200">
                        {pkmn.currentHp}/{stats.maxHp}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#0d1015]">
                      <div
                        className={`h-full transition-all ${
                          hpPct > 50
                            ? 'bg-emerald-500'
                            : hpPct > 20
                              ? 'bg-amber-400'
                              : 'bg-red-500'
                        }`}
                        style={{ width: `${hpPct}%` }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Player summary (read-only) */}
      {uiRole === 'player' &&
        !isEditMode &&
        selectedPokemon &&
        selectedSpecies &&
        derived &&
        spending && (
          <PlayerSummarySheet
            data={data}
            pokemon={selectedPokemon}
            species={selectedSpecies}
            derived={derived}
            skillLimit={spending.skillLimit}
            physicalAttrs={PHYSICAL_ATTRS}
            socialAttrs={SOCIAL_ATTRS}
            skillGroups={SKILL_GROUPS}
            onSendToArena={() => {
              if (isLive) {
                void setRoomAttacker(
                  makeCombatantRef(roomPlayerId, selectedPokemon.instanceId),
                );
                setActiveTab('arena');
              } else {
                sendPokemonToArenaAsAttacker(selectedPokemon.instanceId);
              }
            }}
            onEdit={() => setIsEditMode(true)}
          />
        )}

      {uiRole === 'player' && isEditMode && selectedPokemon && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-3">
          <span className="text-sm font-semibold text-amber-100">
            Modalità Modifica: {selectedPokemon.nickname}
          </span>
          <button
            type="button"
            onClick={() => setIsEditMode(false)}
            className="min-h-11 rounded-lg bg-amber-400 px-4 text-sm font-bold text-slate-950 hover:bg-amber-300"
          >
            Fine Modifica
          </button>
        </div>
      )}

      {/* Detailed Sheet */}
      {(uiRole !== 'player' || isEditMode) &&
        selectedPokemon &&
        selectedSpecies &&
        derived &&
        spending && (
        <section
          aria-label={`Scheda di ${selectedPokemon.nickname}`}
          className="space-y-5 rounded-2xl border border-[#283142] bg-[#151922] p-4 sm:p-6"
        >
          {rankUpBanner && (
            <div
              role="status"
              className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm text-emerald-100"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 font-semibold">
                  <Sparkles className="h-4 w-4 text-amber-300" aria-hidden="true" />
                  <span>
                    Passaggio di Rango completato:{' '}
                    {RANK_CONFIGS[rankUpBanner.previousRank].nameIt} →{' '}
                    {RANK_CONFIGS[rankUpBanner.newRank].nameIt}!
                  </span>
                </div>
                <p className="text-xs text-emerald-200/90">
                  Sbloccati: +{rankUpBanner.gainedAttributePoints} Punti
                  Attributo, +{rankUpBanner.gainedSocialPoints} Punti Sociali, +
                  {rankUpBanner.gainedSkillPoints} Punti Abilità (Limite Abilità{' '}
                  {rankUpBanner.newSkillLimit}).
                  {rankUpBanner.newlyUnlockedMoveIds.length > 0 &&
                    ` Nuove mosse disponibili: ${rankUpBanner.newlyUnlockedMoveIds
                      .map((id) => data.movesMap[id]?.nameIt ?? id)
                      .join(', ')}.`}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {rankUpBanner.newlyUnlockedMoveIds.length > 0 && (
                  <button
                    type="button"
                    onClick={handleOpenMovesModal}
                    className="rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/30"
                  >
                    Scegli Nuove Mosse
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setRankUpBanner(null)}
                  aria-label="Chiudi notifica Rank Up"
                  className="rounded-md p-1 text-emerald-200 hover:bg-emerald-500/20"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {/* Header Bar */}
          <div className="flex flex-col justify-between gap-4 border-b border-[#283142] pb-5 lg:flex-row lg:items-center">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <PokemonSprite
                species={selectedSpecies}
                typeChart={data.typeChart}
                size="xl"
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:flex lg:flex-wrap lg:items-end">
                <div>
                  <label
                    htmlFor="pkmn-nickname"
                    className="mb-1 block text-xs font-medium text-slate-400"
                  >
                    Soprannome ({selectedSpecies.name} #
                    {String(selectedSpecies.dexNumber).padStart(3, '0')})
                  </label>
                  <input
                    id="pkmn-nickname"
                    type="text"
                    value={selectedPokemon.nickname}
                    onChange={(e) =>
                      updatePokemon(selectedPokemon.instanceId, {
                        nickname: e.target.value,
                      })
                    }
                    className="font-display w-full rounded-lg border border-[#303a4f] bg-[#10141c] px-3 py-1.5 text-lg font-bold text-slate-100 sm:w-52"
                  />
                </div>

              <div>
                <label
                  htmlFor="pkmn-ability"
                  className="mb-1 block text-xs font-medium text-slate-400"
                >
                  Abilità
                </label>
                <select
                  id="pkmn-ability"
                  value={selectedPokemon.abilityId}
                  onChange={(e) =>
                    updatePokemon(selectedPokemon.instanceId, {
                      abilityId: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-[#303a4f] bg-[#10141c] px-3 py-2 text-sm text-slate-100"
                >
                  {selectedSpecies.abilities.map((abId) => (
                    <option key={abId} value={abId}>
                      {data.abilitiesMap[abId]?.nameIt ?? abId}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="pkmn-nature"
                  className="mb-1 block text-xs font-medium text-slate-400"
                >
                  Natura
                </label>
                <select
                  id="pkmn-nature"
                  value={selectedPokemon.nature}
                  onChange={(e) =>
                    updatePokemon(selectedPokemon.instanceId, {
                      nature: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-[#303a4f] bg-[#10141c] px-3 py-2 text-sm text-slate-100"
                >
                  {POKEROLE_NATURES_IT.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-end pb-1">
                {selectedSpecies.types.map((t) => (
                  <TypeBadge key={t} type={t} typeChart={data.typeChart} />
                ))}
                <RankBadge rank={selectedPokemon.rank} showTier />
              </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {nextRankConfig && (
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-300">
                    <input
                      type="checkbox"
                      checked={spendTpOnRankUp}
                      onChange={(e) => setSpendTpOnRankUp(e.target.checked)}
                      className="h-4 w-4 rounded accent-amber-400"
                    />
                    <span>Scala PA ({nextRankConfig.rankUpTpCost})</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleRankUp}
                    disabled={
                      spendTpOnRankUp &&
                      selectedPokemon.trainingPoints < nextRankConfig.rankUpTpCost
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <ArrowUpCircle className="h-4 w-4" aria-hidden="true" />
                    <span>Sali a {nextRankConfig.nameIt}</span>
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={handleOpenEvolveModal}
                className="inline-flex items-center gap-1.5 rounded-lg border border-purple-500/45 bg-purple-500/15 px-3 py-2 text-xs font-semibold text-purple-200 hover:bg-purple-500/25"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Evolvi</span>
              </button>

              <button
                type="button"
                onClick={() => handleRetrain(true)}
                disabled={
                  selectedPokemon.trainingPoints <
                  getRetrainTpCost(selectedPokemon.rank)
                }
                title={`Riallena (pag. 116): resetta i punti spesi di Rango per ${getRetrainTpCost(selectedPokemon.rank)} PA`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/20 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  Riallena ({getRetrainTpCost(selectedPokemon.rank)} PA)
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (isLive) {
                    void setRoomAttacker(
                      makeCombatantRef(roomPlayerId, selectedPokemon.instanceId),
                    );
                    setActiveTab('arena');
                  } else {
                    sendPokemonToArenaAsAttacker(selectedPokemon.instanceId);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#303a4f] bg-[#1c222e] px-3.5 py-2 text-xs font-semibold text-slate-100 hover:bg-[#262f40]"
              >
                <Swords className="h-4 w-4 text-[#e5484d]" aria-hidden="true" />
                <span>Invia in Arena</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  movePokemonToBox(selectedPokemon.instanceId);
                  setProgressionNotice(
                    `${selectedPokemon.nickname} depositato nel Box / PC.`,
                  );
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-[#303a4f] bg-[#1c222e] px-2.5 py-2 text-xs font-semibold text-slate-200 hover:bg-[#262f40]"
              >
                <span>Deposita Box</span>
              </button>

              <button
                type="button"
                onClick={() => removePokemonFromTeam(selectedPokemon.instanceId)}
                aria-label={`Rimuovi ${selectedPokemon.nickname} dalla squadra`}
                className="inline-flex items-center gap-1 rounded-lg border border-[#303a4f] bg-[#1c222e] px-2.5 py-2 text-xs font-medium text-slate-300 hover:border-red-500/50 hover:text-red-300"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {isDisobedient && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                <strong>Disobbedienza (pag. 29):</strong> questo Pokémon ha un
                Rango superiore all&apos;Allenatore ({RANK_CONFIGS[trainer.rank].nameIt}).
              </span>
            </div>
          )}

          {progressionNotice && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-purple-500/40 bg-purple-500/10 px-3 py-2 text-xs text-purple-100">
              <span>{progressionNotice}</span>
              <button
                type="button"
                onClick={() => setProgressionNotice(null)}
                aria-label="Chiudi notifica progressione"
                className="rounded p-0.5 text-purple-200 hover:bg-purple-500/20"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Ability effect, held item & species info */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="rounded-xl border border-[#283142] bg-[#10141c] p-3.5">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Effetto Abilità —{' '}
                {data.abilitiesMap[selectedPokemon.abilityId]?.nameIt ??
                  selectedPokemon.abilityId}
              </div>
              <p className="mt-1 text-sm text-slate-200">
                {data.abilitiesMap[selectedPokemon.abilityId]?.effectIt ??
                  'Nessuna descrizione.'}
              </p>
            </div>
            <div className="rounded-xl border border-[#283142] bg-[#10141c] p-3.5">
              <label
                htmlFor="pkmn-held-item"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-400"
              >
                Strumento Tenuto
              </label>
              <select
                id="pkmn-held-item"
                value={selectedPokemon.heldItem ?? ''}
                onChange={(e) =>
                  updatePokemon(selectedPokemon.instanceId, {
                    heldItem: e.target.value || undefined,
                  })
                }
                className="mt-1 w-full rounded-lg border border-[#303a4f] bg-[#151922] px-2.5 py-1.5 text-xs text-slate-100"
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
              {selectedPokemon.heldItem &&
                data.itemsMap[selectedPokemon.heldItem] && (
                  <p className="mt-1.5 text-xs text-emerald-200">
                    {data.itemsMap[selectedPokemon.heldItem].effectIt}
                  </p>
                )}
            </div>
            <div className="rounded-xl border border-[#283142] bg-[#10141c] p-3.5">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Dati Pokédex • PS Base {selectedSpecies.baseHp}
              </div>
              <p className="mt-1 text-sm text-slate-200">
                {selectedSpecies.evolutionInfoIt} ({selectedSpecies.heightM}m •{' '}
                {selectedSpecies.weightKg}kg)
              </p>
            </div>
          </div>

          {/* Vitals, Will, PA, Bond, Statuses */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            {/* PS */}
            <div className="rounded-xl border border-[#283142] bg-[#10141c] p-3.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                  <Heart className="h-3.5 w-3.5 text-[#e5484d]" aria-hidden="true" />
                  <span>Punti Salute (PS)</span>
                </span>
                <span className="font-mono-num text-sm font-bold text-slate-100">
                  {selectedPokemon.currentHp}/{derived.maxHp}
                </span>
              </div>
              <div className="mt-2 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    updatePokemon(selectedPokemon.instanceId, (p) => ({
                      ...p,
                      currentHp: Math.max(0, p.currentHp - 1),
                    }))
                  }
                  aria-label="Riduci PS di 1"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#303a4f] bg-[#1c222e] text-slate-200 hover:bg-[#262f40]"
                >
                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updatePokemon(selectedPokemon.instanceId, (p) => ({
                      ...p,
                      currentHp: Math.min(derived.maxHp, p.currentHp + 1),
                    }))
                  }
                  aria-label="Aumenta PS di 1"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#303a4f] bg-[#1c222e] text-slate-200 hover:bg-[#262f40]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updatePokemon(selectedPokemon.instanceId, {
                      currentHp: derived.maxHp,
                      currentWill: derived.maxWill,
                      statuses: [],
                    })
                  }
                  className="ml-auto rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
                >
                  Centro Pokémon
                </button>
              </div>
              <div className="mt-2 flex items-center gap-1.5 text-xs">
                {derived.pain.fainted || derived.pain.penalty > 0 ? (
                  <span className="inline-flex items-center gap-1 text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{derived.pain.labelIt}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-emerald-300">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{derived.pain.labelIt}</span>
                  </span>
                )}
              </div>
            </div>

            {/* PV & PA */}
            <div className="rounded-xl border border-[#283142] bg-[#10141c] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                  <Zap className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                  <span>Volontà (PV)</span>
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      updatePokemon(selectedPokemon.instanceId, (p) => ({
                        ...p,
                        currentWill: Math.max(0, p.currentWill - 1),
                      }))
                    }
                    aria-label="Riduci PV"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#303a4f] bg-[#1c222e] text-slate-200 hover:bg-[#262f40]"
                  >
                    <Minus className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <span className="font-mono-num min-w-[2.5rem] text-center text-sm font-bold text-slate-100">
                    {selectedPokemon.currentWill}/{derived.maxWill}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updatePokemon(selectedPokemon.instanceId, (p) => ({
                        ...p,
                        currentWill: Math.min(derived.maxWill, p.currentWill + 1),
                      }))
                    }
                    aria-label="Aumenta PV"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#303a4f] bg-[#1c222e] text-slate-200 hover:bg-[#262f40]"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[#283142] pt-2">
                <span className="text-xs font-semibold text-slate-300">
                  Punti Allenamento (PA)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      updatePokemon(selectedPokemon.instanceId, (p) => ({
                        ...p,
                        trainingPoints: Math.max(0, p.trainingPoints - 1),
                      }))
                    }
                    aria-label="Riduci PA"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#303a4f] bg-[#1c222e] text-slate-200 hover:bg-[#262f40]"
                  >
                    <Minus className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <span className="font-mono-num min-w-[2.5rem] text-center text-sm font-bold text-amber-300">
                    {selectedPokemon.trainingPoints}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updatePokemon(selectedPokemon.instanceId, (p) => ({
                        ...p,
                        trainingPoints: p.trainingPoints + 1,
                      }))
                    }
                    aria-label="Aumenta PA"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#303a4f] bg-[#1c222e] text-slate-200 hover:bg-[#262f40]"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            {/* Felicità & Lealtà */}
            <div className="rounded-xl border border-[#283142] bg-[#10141c] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-300">
                  Felicità (0–5)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      updatePokemon(selectedPokemon.instanceId, (p) => ({
                        ...p,
                        happiness: Math.max(0, p.happiness - 1),
                      }))
                    }
                    aria-label="Riduci Felicità"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#303a4f] bg-[#1c222e] text-slate-200 hover:bg-[#262f40]"
                  >
                    <Minus className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <span className="font-mono-num min-w-[2rem] text-center text-sm font-bold text-slate-100">
                    {selectedPokemon.happiness}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updatePokemon(selectedPokemon.instanceId, (p) => ({
                        ...p,
                        happiness: Math.min(5, p.happiness + 1),
                      }))
                    }
                    aria-label="Aumenta Felicità"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#303a4f] bg-[#1c222e] text-slate-200 hover:bg-[#262f40]"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[#283142] pt-2">
                <span className="text-xs font-semibold text-slate-300">
                  Lealtà (0–5)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      updatePokemon(selectedPokemon.instanceId, (p) => ({
                        ...p,
                        loyalty: Math.max(0, p.loyalty - 1),
                      }))
                    }
                    aria-label="Riduci Lealtà"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#303a4f] bg-[#1c222e] text-slate-200 hover:bg-[#262f40]"
                  >
                    <Minus className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <span className="font-mono-num min-w-[2rem] text-center text-sm font-bold text-slate-100">
                    {selectedPokemon.loyalty}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updatePokemon(selectedPokemon.instanceId, (p) => ({
                        ...p,
                        loyalty: Math.min(5, p.loyalty + 1),
                      }))
                    }
                    aria-label="Aumenta Lealtà"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#303a4f] bg-[#1c222e] text-slate-200 hover:bg-[#262f40]"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            {/* Stati Alterati */}
            <div className="rounded-xl border border-[#283142] bg-[#10141c] p-3.5 space-y-2">
              <div className="text-xs font-semibold text-slate-300">
                Stati Alterati
              </div>
              <div className="flex flex-wrap gap-1.5">
                {selectedPokemon.statuses.length === 0 ? (
                  <span className="text-xs text-emerald-300">In salute</span>
                ) : (
                  selectedPokemon.statuses.map((st) => (
                    <span
                      key={st.id}
                      className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-200"
                    >
                      <span>{STATUS_LABELS_IT[st.id]}</span>
                      <button
                        type="button"
                        onClick={() =>
                          updatePokemon(selectedPokemon.instanceId, (p) => ({
                            ...p,
                            statuses: p.statuses.filter((s) => s.id !== st.id),
                          }))
                        }
                        aria-label={`Rimuovi ${STATUS_LABELS_IT[st.id]}`}
                        className="rounded hover:text-white"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </span>
                  ))
                )}
              </div>
              <div className="flex items-center gap-1.5 pt-1">
                <label htmlFor="sheet-status-select" className="sr-only">
                  Aggiungi stato alterato
                </label>
                <select
                  id="sheet-status-select"
                  value={statusToAdd}
                  onChange={(e) =>
                    setStatusToAdd(e.target.value as StatusAilmentId)
                  }
                  className="min-w-0 flex-1 rounded-md border border-[#303a4f] bg-[#151922] px-2 py-1 text-xs text-slate-200"
                >
                  {STATUS_LIST.map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABELS_IT[s]}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleInflictStatus}
                  className="rounded-md border border-[#303a4f] bg-[#1c222e] px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-[#262f40]"
                >
                  Applica
                </button>
              </div>
              {statusFeedback && (
                <p className="text-[11px] text-amber-300">{statusFeedback}</p>
              )}
            </div>
          </div>

          {/* Derived Combat Stats Strip */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: 'Iniziativa Base', value: derived.baseInitiative },
              { label: 'Difesa', value: derived.baseDefense },
              { label: 'Dif. Speciale', value: derived.baseSpDefense },
              { label: 'Pool Schivata', value: `${derived.evasionPool} d6` },
              {
                label: 'Pool Contrasto',
                value: `${derived.clashPhysicalPool}/${derived.clashSpecialPool} d6`,
              },
              {
                label: 'Limite Mosse',
                value: `${selectedPokemon.knownMoveIds.length}/${derived.maxKnownMoves}`,
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-lg border border-[#283142] bg-[#10141c] px-3 py-2"
              >
                <div className="text-[11px] text-slate-400">{stat.label}</div>
                <div className="font-mono-num text-sm font-bold text-slate-100">
                  {stat.value}
                </div>
              </div>
            ))}
          </div>

          {/* Attributes & Social Attributes */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-100">
                  Attributi Fisici &amp; Mentali
                </h2>
                <span
                  className={`font-mono-num rounded-md border px-2 py-0.5 text-xs font-semibold ${
                    spending.attributePointsRemaining > 0
                      ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                      : 'border-[#283142] bg-[#10141c] text-slate-400'
                  }`}
                >
                  Rimasti: {spending.attributePointsRemaining} /{' '}
                  {spending.attributePointsBudget}
                </span>
              </div>
              <div className="space-y-2">
                {PHYSICAL_ATTRS.map(({ key, label }) => (
                  <DotTrack
                    key={key}
                    label={label}
                    value={selectedPokemon.attributes[key]}
                    min={selectedSpecies.attributes[key].min}
                    max={getEffectiveAttributeMax(
                      selectedSpecies,
                      selectedPokemon.rank,
                      key,
                    )}
                    canIncrement={spending.attributePointsRemaining > 0}
                    onIncrement={() => handleChangeAttr(key, 1)}
                    onDecrement={() => handleChangeAttr(key, -1)}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-100">
                  Attributi Sociali
                </h2>
                <span
                  className={`font-mono-num rounded-md border px-2 py-0.5 text-xs font-semibold ${
                    spending.socialPointsRemaining > 0
                      ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                      : 'border-[#283142] bg-[#10141c] text-slate-400'
                  }`}
                >
                  Rimasti: {spending.socialPointsRemaining} /{' '}
                  {spending.socialPointsBudget}
                </span>
              </div>
              <div className="space-y-2">
                {SOCIAL_ATTRS.map(({ key, label }) => (
                  <DotTrack
                    key={key}
                    label={label}
                    value={selectedPokemon.socialAttributes[key]}
                    min={1}
                    max={5}
                    canIncrement={spending.socialPointsRemaining > 0}
                    onIncrement={() => handleChangeSocial(key, 1)}
                    onDecrement={() => handleChangeSocial(key, -1)}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Skills */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-100">
                Abilità (Limite Rango: max {spending.skillLimit})
              </h2>
              <span
                className={`font-mono-num rounded-md border px-2 py-0.5 text-xs font-semibold ${
                  spending.skillPointsRemaining > 0
                    ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                    : 'border-[#283142] bg-[#10141c] text-slate-400'
                }`}
              >
                Punti Rimasti: {spending.skillPointsRemaining} /{' '}
                {spending.skillPointsBudget}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {SKILL_GROUPS.map((group) => (
                <div key={group.title} className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    {group.title}
                  </h3>
                  {group.items.map(({ key, label }) => (
                    <DotTrack
                      key={key}
                      label={label}
                      value={selectedPokemon.skills[key] ?? 0}
                      min={0}
                      max={spending.skillLimit}
                      canIncrement={spending.skillPointsRemaining > 0}
                      onIncrement={() => handleChangeSkill(key, 1)}
                      onDecrement={() => handleChangeSkill(key, -1)}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>

          {/* Known Moves */}
          <div className="space-y-3 border-t border-[#283142] pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-100">
                  Mosse Conosciute ({selectedPokemon.knownMoveIds.length}/
                  {derived.maxKnownMoves})
                </h2>
                <p className="text-xs text-slate-400">
                  Limite massimo = Percezione + 3 ({selectedPokemon.attributes.insight}{' '}
                  + 3 = {derived.maxKnownMoves}).
                </p>
              </div>
              <button
                type="button"
                onClick={handleOpenMovesModal}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#303a4f] bg-[#1c222e] px-3.5 py-2 text-xs font-semibold text-slate-100 hover:bg-[#262f40]"
              >
                <BookOpen className="h-4 w-4 text-amber-400" aria-hidden="true" />
                <span>Gestisci Mosse</span>
              </button>
            </div>

            {selectedPokemon.knownMoveIds.length === 0 ? (
              <p className="text-sm text-slate-400">
                Nessuna mossa assegnata. Apri &ldquo;Gestisci Mosse&rdquo; per
                imparare le mosse del tuo Rango.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {selectedPokemon.knownMoveIds.map((moveId) => {
                  const move = data.movesMap[moveId];
                  if (!move) return null;
                  const accFormula = `${move.accuracyAttributes
                    .map((a) => ATTR_SHORT_IT[a] ?? a)
                    .join('/')} + ${move.accuracySkills
                    .map((s) => SKILL_SHORT_IT[s] ?? s)
                    .join('/')}`;
                  const catIt =
                    move.category === 'Physical'
                      ? 'Fisica'
                      : move.category === 'Special'
                        ? 'Speciale'
                        : 'Supporto';

                  return (
                    <div
                      key={move.id}
                      className="flex flex-col justify-between gap-2 rounded-xl border border-[#283142] bg-[#10141c] p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold text-slate-100">
                          {move.nameIt}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <TypeBadge
                            type={move.type}
                            typeChart={data.typeChart}
                            size="sm"
                          />
                          <span className="rounded-md border border-[#303a4f] bg-[#151922] px-2 py-0.5 text-[11px] font-medium text-slate-300">
                            {catIt}
                            {move.power > 0 ? ` • Pot ${move.power}` : ''}
                          </span>
                        </div>
                      </div>
                      <div className="text-xs text-slate-400">
                        Precisione: <span className="text-slate-200">{accFormula}</span>
                      </div>
                      <p className="text-xs text-slate-300">{move.effectIt}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Live Room Participants Teams */}
      {isLive && roomDoc && (
        <section
          aria-label="Squadre dei partecipanti nella Stanza Live"
          className="space-y-4 rounded-2xl border border-emerald-500/30 bg-[#151922] p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Radio
                className="h-4 w-4 text-emerald-400 animate-pulse"
                aria-hidden="true"
              />
              <h2 className="text-base font-bold text-slate-100">
                Squadre nella Stanza Live ({roomCode})
              </h2>
            </div>
            <span className="inline-flex items-center gap-1 text-xs text-slate-400">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {otherParticipants.length === 0
                  ? 'Nessun altro giocatore ancora connesso'
                  : `${otherParticipants.length} ${
                      otherParticipants.length === 1
                        ? 'altro partecipante'
                        : 'altri partecipanti'
                    }`}
              </span>
            </span>
          </div>

          {otherParticipants.length === 0 ? (
            <p className="text-xs text-slate-400">
              Quando altri giocatori entreranno con il codice{' '}
              <code className="font-mono-num text-emerald-300">{roomCode}</code>
              , le loro squadre appariranno qui in tempo reale e saranno
              selezionabili in Arena.
            </p>
          ) : (
            <div className="space-y-4">
              {otherParticipants.map((participant) => {
                const roomDefMode = roomDoc.defenseMode;
                return (
                  <div
                    key={participant.playerId}
                    className="space-y-3 rounded-xl border border-[#283142] bg-[#10141c] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-100">
                          {participant.trainerName}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold ${
                            participant.role === 'master'
                              ? 'bg-amber-500/20 text-amber-200'
                              : 'bg-[#1c222e] text-slate-300'
                          }`}
                        >
                          {participant.role === 'master' && (
                            <Crown className="h-3 w-3" aria-hidden="true" />
                          )}
                          {participant.role === 'master' ? 'Master' : 'Giocatore'}
                        </span>
                        <RankBadge rank={participant.trainerRank} />
                      </div>
                      <span className="font-mono-num text-xs text-slate-400">
                        {participant.team.length} Pokémon
                      </span>
                    </div>

                    {participant.team.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        Nessun Pokémon in squadra al momento.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                        {participant.team.map((pkmn) => {
                          const sp = data.speciesMap[pkmn.speciesId];
                          const stats = sp
                            ? calculateDerivedStats(pkmn, sp, roomDefMode)
                            : null;
                          const maxHp = stats?.maxHp ?? Math.max(1, pkmn.currentHp);
                          const hpPct = Math.min(
                            100,
                            Math.round((pkmn.currentHp / maxHp) * 100),
                          );
                          const refId = makeCombatantRef(
                            participant.playerId,
                            pkmn.instanceId,
                          );

                          return (
                            <div
                              key={pkmn.instanceId}
                              className="flex flex-col justify-between gap-2 rounded-lg border border-[#283142] bg-[#151922] p-3"
                            >
                              <div>
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex min-w-0 items-center gap-2.5">
                                    <PokemonSprite
                                      species={sp}
                                      speciesId={pkmn.speciesId}
                                      name={sp?.name ?? pkmn.nickname}
                                      typeChart={data.typeChart}
                                      size="sm"
                                    />
                                    <div className="min-w-0">
                                      <div className="font-display truncate text-sm font-bold text-slate-100">
                                        {pkmn.nickname}
                                      </div>
                                      <div className="truncate text-[11px] text-slate-400">
                                        {sp?.name ?? pkmn.speciesId}
                                      </div>
                                    </div>
                                  </div>
                                  <RankBadge rank={pkmn.rank} />
                                </div>

                                {sp && (
                                  <div className="mt-1.5 flex flex-wrap gap-1">
                                    {sp.types.map((t) => (
                                      <TypeBadge
                                        key={t}
                                        type={t}
                                        typeChart={data.typeChart}
                                        size="sm"
                                      />
                                    ))}
                                  </div>
                                )}
                              </div>

                              <div className="space-y-1.5">
                                <div className="flex items-center justify-between text-[11px]">
                                  <span className="font-mono-num text-slate-300">
                                    PS {pkmn.currentHp}/{maxHp}
                                  </span>
                                  {pkmn.statuses.length > 0 && (
                                    <span className="text-amber-300">
                                      {pkmn.statuses
                                        .map((st) => STATUS_LABELS_IT[st.id])
                                        .join(', ')}
                                    </span>
                                  )}
                                </div>
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1c222e]">
                                  <div
                                    className={`h-full ${
                                      hpPct > 50
                                        ? 'bg-emerald-500'
                                        : hpPct > 20
                                          ? 'bg-amber-400'
                                          : 'bg-red-500'
                                    }`}
                                    style={{ width: `${hpPct}%` }}
                                  />
                                </div>

                                <div className="flex items-center gap-1.5 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      void setRoomAttacker(refId);
                                      setActiveTab('arena');
                                    }}
                                    className="flex-1 rounded border border-[#303a4f] bg-[#1c222e] px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-[#262f40]"
                                  >
                                    Attaccante
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      void setRoomDefender(refId);
                                      setActiveTab('arena');
                                    }}
                                    className="flex-1 rounded border border-[#303a4f] bg-[#1c222e] px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-[#262f40]"
                                  >
                                    Difensore
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Blocco 3 (alpha-1.0.S): Fuori-Lotta — Allenamento, Riposo/Accampamento & Pensione */}
      <details className="rounded-2xl border border-[#283142] bg-[#151922] p-4">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-bold text-slate-100">
          <span className="inline-flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            Attività Fuori-Lotta (Allenamento, Riposo / Accampamento &amp; Pensione)
          </span>
          <span className="text-[11px] font-normal text-slate-400">
            Razioni Cibo: {getInventoryCount(normalizeTrainer(trainer), 'cibo-pokemon')}
          </span>
        </summary>

        <div className="mt-3 space-y-3 border-t border-[#283142] pt-3">
          {outOfCombatNotice && (
            <p className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-100">
              {outOfCombatNotice}
            </p>
          )}

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {/* Sessione di Allenamento */}
            <div className="space-y-2 rounded-xl border border-[#283142] bg-[#10141c] p-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                Sessione di Allenamento (p. 113)
              </div>
              {selectedPokemon ? (
                <>
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      aria-label="Attributo Allenamento"
                      value={trainAttr}
                      onChange={(e) =>
                        setTrainAttr(e.target.value as PhysicalAttributeKey)
                      }
                      className="rounded-lg border border-[#303a4f] bg-[#151922] px-2 py-1 text-xs text-slate-100"
                    >
                      {PHYSICAL_ATTRS.map((a) => (
                        <option key={a.key} value={a.key}>
                          {a.label}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Abilità Allenamento"
                      value={trainSkill}
                      onChange={(e) =>
                        setTrainSkill(e.target.value as PokemonSkillKey)
                      }
                      className="rounded-lg border border-[#303a4f] bg-[#151922] px-2 py-1 text-xs text-slate-100"
                    >
                      {SKILL_GROUPS.flatMap((g) => g.items).map((sk) => (
                        <option key={sk.key} value={sk.key}>
                          {sk.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const res = runTrainingSession(
                        selectedPokemon,
                        trainAttr,
                        trainSkill,
                        2,
                      );
                      updatePokemon(
                        selectedPokemon.instanceId,
                        res.updatedPokemon,
                      );
                      setOutOfCombatNotice(res.summaryText);
                      if (isLive) void appendRoomLog('info', res.summaryText);
                      else appendCombatLog('info', res.summaryText);
                    }}
                    className="w-full rounded-lg bg-amber-500/20 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/30"
                  >
                    Allena {selectedPokemon.nickname} (+PA / Legame)
                  </button>
                </>
              ) : (
                <p className="text-xs text-slate-500">
                  Seleziona un Pokémon della squadra.
                </p>
              )}
            </div>

            {/* Riposo / Accampamento */}
            <div className="space-y-2 rounded-xl border border-[#283142] bg-[#10141c] p-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                Riposo / Accampamento (pp. 110–112)
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={consumeCampFood}
                  onChange={(e) => setConsumeCampFood(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-emerald-500"
                />
                <span>
                  Consuma Cibo Pokémon (
                  {getInventoryCount(normalizeTrainer(trainer), 'cibo-pokemon')}{' '}
                  disp.)
                </span>
              </label>
              <button
                type="button"
                onClick={() => {
                  const res = runCampRest(
                    trainer,
                    team,
                    data.speciesMap,
                    defenseMode,
                    consumeCampFood,
                  );
                  updateTrainer(res.updatedTrainer);
                  for (const p of res.updatedTeam) {
                    updatePokemon(p.instanceId, p);
                  }
                  setOutOfCombatNotice(res.summaryText);
                  if (isLive) void appendRoomLog('info', res.summaryText);
                  else appendCombatLog('info', res.summaryText);
                }}
                className="w-full rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/30"
              >
                Riposa &amp; Recupera PS / PV / Mega (10/10)
              </button>
            </div>

            {/* Pensione Pokémon */}
            <div className="space-y-2 rounded-xl border border-[#283142] bg-[#10141c] p-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                Pensione Pokémon (p. 117 · 1d6 PA/giorno)
              </div>
              {selectedPokemon ? (
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={14}
                    value={daycareDays}
                    onChange={(e) =>
                      setDaycareDays(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="w-16 rounded-lg border border-[#303a4f] bg-[#151922] px-2 py-1 text-xs text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const res = runDaycareStay(selectedPokemon, daycareDays);
                      updatePokemon(
                        selectedPokemon.instanceId,
                        res.updatedPokemon,
                      );
                      setOutOfCombatNotice(res.summaryText);
                      if (isLive) void appendRoomLog('info', res.summaryText);
                      else appendCombatLog('info', res.summaryText);
                    }}
                    className="flex-1 rounded-lg bg-sky-500/20 px-3 py-1.5 text-xs font-bold text-sky-200 hover:bg-sky-500/30"
                  >
                    Ritira dopo {daycareDays}g
                  </button>
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  Seleziona un Pokémon della squadra.
                </p>
              )}
            </div>
          </div>
        </div>
      </details>

      {/* Box / PC Riserve */}
      <section
        aria-label="Box PC Pokémon"
        className="space-y-3 rounded-2xl border border-[#283142] bg-[#151922] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-100">
              Box / PC di Deposito ({box.length})
            </h2>
            <p className="text-xs text-slate-400">
              I Pokémon catturati oltre il limite di 6 in squadra vengono
              trasferiti automaticamente qui.
            </p>
          </div>
        </div>

        {box.length === 0 ? (
          <p className="text-xs text-slate-500">
            Nessun Pokémon nel Box. Puoi depositare un Pokémon dalla sua scheda
            per fare spazio in squadra.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {box.map((pkmn) => {
              const sp = data.speciesMap[pkmn.speciesId];
              return (
                <div
                  key={pkmn.instanceId}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#283142] bg-[#10141c] p-3"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <PokemonSprite
                      species={sp}
                      speciesId={pkmn.speciesId}
                      name={sp?.name ?? pkmn.nickname}
                      typeChart={data.typeChart}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-slate-100">
                        {pkmn.nickname}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <RankBadge rank={pkmn.rank} />
                        <span className="font-mono-num text-[11px] text-slate-400">
                          PS {pkmn.currentHp}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={team.length >= 6}
                      onClick={() => {
                        const res = movePokemonToTeam(pkmn.instanceId);
                        if (!res.ok && res.reason) {
                          setProgressionNotice(res.reason);
                        }
                      }}
                      className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Ritira
                    </button>
                    <button
                      type="button"
                      onClick={() => removePokemonFromBox(pkmn.instanceId)}
                      aria-label={`Libera ${pkmn.nickname} dal Box`}
                      className="rounded-lg border border-[#303a4f] bg-[#1c222e] p-1.5 text-slate-400 hover:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Add Pokémon Modal */}
      <dialog
        ref={addDialogRef}
        aria-labelledby={addTitleId}
        onClose={() => setAddModalOpen(false)}
        className="max-h-[90dvh] overflow-y-auto"
      >
        <div className="flex items-center justify-between border-b border-[#283142] bg-[#1c222e] px-5 py-4">
          <h2 id={addTitleId} className="text-lg font-bold text-slate-100">
            Aggiungi Pokémon dal Pokédex
          </h2>
          <button
            type="button"
            onClick={() => setAddModalOpen(false)}
            aria-label="Chiudi finestra"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#303a4f] bg-[#151922] text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleCreatePokemon} className="space-y-4 p-5">
          <SpeciesPicker
            pokedex={data.pokedex}
            typeChart={data.typeChart}
            selectedSpeciesId={newSpeciesId}
            onSelect={(sp) => {
              setNewSpeciesId(sp.id);
              setNewAbilityId(sp.abilities[0] ?? '');
            }}
            idPrefix="team-add-species"
            label="Specie"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="add-nickname"
                className="mb-1 block text-xs font-medium text-slate-300"
              >
                Soprannome (opzionale)
              </label>
              <input
                id="add-nickname"
                type="text"
                value={newNickname}
                onChange={(e) => setNewNickname(e.target.value)}
                placeholder={data.speciesMap[newSpeciesId]?.name ?? ''}
                className="w-full rounded-lg border border-[#303a4f] bg-[#10141c] px-3 py-2 text-sm text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="add-rank"
                className="mb-1 block text-xs font-medium text-slate-300"
              >
                Rango Iniziale
              </label>
              <select
                id="add-rank"
                value={newRank}
                onChange={(e) => setNewRank(e.target.value as RankId)}
                className="w-full rounded-lg border border-[#303a4f] bg-[#10141c] px-3 py-2 text-sm text-slate-100"
              >
                {RANK_ORDER.map((r) => (
                  <option key={r} value={r}>
                    {RANK_CONFIGS[r].nameIt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="add-ability"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              Abilità
            </label>
            <select
              id="add-ability"
              value={newAbilityId}
              onChange={(e) => setNewAbilityId(e.target.value)}
              className="w-full rounded-lg border border-[#303a4f] bg-[#10141c] px-3 py-2 text-sm text-slate-100"
            >
              {(data.speciesMap[newSpeciesId]?.abilities ?? []).map((ab) => (
                <option key={ab} value={ab}>
                  {data.abilitiesMap[ab]?.nameIt ?? ab}
                </option>
              ))}
            </select>
            {data.abilitiesMap[newAbilityId] && (
              <p className="mt-1.5 text-xs text-slate-400">
                {data.abilitiesMap[newAbilityId].effectIt}
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-[#283142] pt-3">
            <button
              type="button"
              onClick={() => setAddModalOpen(false)}
              className="rounded-lg border border-[#303a4f] bg-[#1c222e] px-4 py-2 text-sm font-medium text-slate-200 hover:bg-[#262f40]"
            >
              Annulla
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#e5484d] px-4 py-2 text-sm font-semibold text-white hover:bg-[#f2555a]"
            >
              Aggiungi in Squadra
            </button>
          </div>
        </form>
      </dialog>

      {/* Manage Moves Modal */}
      <dialog
        ref={movesDialogRef}
        aria-labelledby={movesTitleId}
        onClose={() => setMovesModalOpen(false)}
        className="max-h-[90dvh] overflow-y-auto"
      >
        <div className="flex items-center justify-between border-b border-[#283142] bg-[#1c222e] px-5 py-4">
          <div>
            <h2 id={movesTitleId} className="text-lg font-bold text-slate-100">
              Mosse Apprendibili — {selectedPokemon?.nickname}
            </h2>
            {selectedPokemon && derived && (
              <p className="text-xs text-slate-400">
                Selezionate: {selectedPokemon.knownMoveIds.length} /{' '}
                {derived.maxKnownMoves} (Rango{' '}
                {RANK_CONFIGS[selectedPokemon.rank].nameIt})
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setMovesModalOpen(false)}
            aria-label="Chiudi gestione mosse"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#303a4f] bg-[#151922] text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {selectedPokemon && selectedSpecies && derived && (
          <div className="space-y-3 p-5">
            {/* Mode Toggle & Search Toolbar */}
            <div className="space-y-2.5 rounded-xl border border-[#283142] bg-[#10141c] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  role="group"
                  aria-label="Modalità elenco mosse"
                  className="inline-flex rounded-lg border border-[#303a4f] bg-[#151922] p-0.5"
                >
                  <button
                    type="button"
                    aria-pressed={moveMode === 'species'}
                    onClick={() => {
                      setMoveMode('species');
                      setMoveVisibleCount(60);
                    }}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                      moveMode === 'species'
                        ? 'bg-[#e5484d] text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Lista Specie ({selectedSpecies.learnset.length})
                  </button>
                  <button
                    type="button"
                    aria-pressed={moveMode === 'all'}
                    onClick={() => {
                      setMoveMode('all');
                      setMoveRankFilter('');
                      setMoveVisibleCount(60);
                    }}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                      moveMode === 'all'
                        ? 'bg-[#e5484d] text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Tutte le Mosse / MT ({data.moves.length})
                  </button>
                </div>

                <span className="text-xs font-medium text-slate-400">
                  {filteredMoves.length}{' '}
                  {filteredMoves.length === 1 ? 'mossa' : 'mosse'}
                </span>
              </div>

              <div className="relative">
                <label htmlFor={moveSearchId} className="sr-only">
                  Cerca mossa
                </label>
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id={moveSearchId}
                  type="search"
                  value={moveQuery}
                  onChange={(e) => {
                    setMoveQuery(e.target.value);
                    setMoveVisibleCount(60);
                  }}
                  placeholder="Cerca mossa per nome o effetto..."
                  className="w-full rounded-lg border border-[#303a4f] bg-[#151922] py-1.5 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="min-w-[130px] flex-1">
                  <label htmlFor={moveTypeId} className="sr-only">
                    Filtra per Tipo
                  </label>
                  <select
                    id={moveTypeId}
                    value={moveTypeFilter}
                    onChange={(e) => {
                      setMoveTypeFilter(e.target.value as PokemonType | '');
                      setMoveVisibleCount(60);
                    }}
                    className="w-full rounded-lg border border-[#303a4f] bg-[#151922] px-2.5 py-1.5 text-xs text-slate-100"
                  >
                    <option value="">Tutti i Tipi</option>
                    {moveTypeOptions.map((t) => (
                      <option key={t} value={t}>
                        {data.typeChart[t]?.nameIt ?? t}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="min-w-[130px] flex-1">
                  <label htmlFor={moveCategoryId} className="sr-only">
                    Filtra per Categoria
                  </label>
                  <select
                    id={moveCategoryId}
                    value={moveCategoryFilter}
                    onChange={(e) => {
                      setMoveCategoryFilter(
                        e.target.value as MoveCategory | '',
                      );
                      setMoveVisibleCount(60);
                    }}
                    className="w-full rounded-lg border border-[#303a4f] bg-[#151922] px-2.5 py-1.5 text-xs text-slate-100"
                  >
                    <option value="">Tutte le Categorie</option>
                    <option value="Physical">Fisica</option>
                    <option value="Special">Speciale</option>
                    <option value="Support">Supporto</option>
                  </select>
                </div>

                {moveMode === 'species' && (
                  <div className="min-w-[130px] flex-1">
                    <label htmlFor={moveRankId} className="sr-only">
                      Filtra per Rango
                    </label>
                    <select
                      id={moveRankId}
                      value={moveRankFilter}
                      onChange={(e) => {
                        setMoveRankFilter(e.target.value as RankId | '');
                        setMoveVisibleCount(60);
                      }}
                      className="w-full rounded-lg border border-[#303a4f] bg-[#151922] px-2.5 py-1.5 text-xs text-slate-100"
                    >
                      <option value="">Tutti i Ranghi</option>
                      {RANK_ORDER.map((r) => (
                        <option key={r} value={r}>
                          {RANK_CONFIGS[r].nameIt}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {(moveQuery ||
                  moveTypeFilter ||
                  moveCategoryFilter ||
                  (moveMode === 'species' && moveRankFilter)) && (
                  <button
                    type="button"
                    onClick={() => {
                      setMoveQuery('');
                      setMoveTypeFilter('');
                      setMoveCategoryFilter('');
                      setMoveRankFilter('');
                      setMoveVisibleCount(60);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#303a4f] bg-[#151922] px-2.5 py-1.5 text-xs text-slate-300 hover:bg-[#1c222e] hover:text-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            </div>

            <div className="max-h-[52vh] space-y-2 overflow-y-auto pr-1">
              {filteredMoves.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#303a4f] bg-[#10141c] p-6 text-center text-sm text-slate-400">
                  Nessuna mossa trovata con i filtri selezionati.
                </p>
              ) : (
                filteredMoves
                  .slice(0, moveVisibleCount)
                  .map(({ move, rank, unlocked, isCurrentRank }) => {
                    const isKnown = selectedPokemon.knownMoveIds.includes(
                      move.id,
                    );
                    const atCap =
                      selectedPokemon.knownMoveIds.length >=
                      derived.maxKnownMoves;
                    const categoryLabel =
                      move.category === 'Physical'
                        ? 'Fisica'
                        : move.category === 'Special'
                          ? 'Speciale'
                          : 'Supporto';

                    return (
                      <div
                        key={move.id}
                        className={`picker-item-deferred flex items-center justify-between gap-3 rounded-xl border p-3 ${
                          unlocked
                            ? 'border-[#283142] bg-[#10141c]'
                            : 'border-[#202736] bg-[#10141c]/50 opacity-55'
                        }`}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-display text-sm font-bold text-slate-100">
                              {move.nameIt}
                            </span>
                            <TypeBadge
                              type={move.type}
                              typeChart={data.typeChart}
                              size="sm"
                            />
                            <span className="rounded bg-[#1c222e] px-1.5 py-0.5 text-[10px] font-medium text-slate-300">
                              {categoryLabel}
                              {move.power > 0 ? ` · Pot. ${move.power}` : ''}
                            </span>
                            {rank && <RankBadge rank={rank} />}
                            {isCurrentRank && (
                              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">
                                Sbloccata a questo Rango
                              </span>
                            )}
                            {selectedPokemon.overcomeLimitMoveId === move.id && (
                              <span className="rounded bg-purple-500/25 px-1.5 py-0.5 text-[10px] font-semibold text-purple-200">
                                Supera i Limiti
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-400">
                            {move.effectIt}
                          </p>
                        </div>

                        {!unlocked && moveMode === 'species' && rank ? (
                          (() => {
                            const oc = canOvercomeLimits(
                              selectedPokemon,
                              selectedSpecies,
                              rank,
                              true,
                            );
                            return (
                              <button
                                type="button"
                                disabled={!oc.allowed || (atCap && !isKnown)}
                                title={
                                  oc.reasonIt ??
                                  `Supera i Limiti (pag. 115): impara per ${oc.tpCost} PA`
                                }
                                onClick={() =>
                                  handleLearnOvercomeLimits(move.id, rank)
                                }
                                className="shrink-0 rounded-lg border border-purple-500/45 bg-purple-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-purple-200 transition-colors hover:bg-purple-500/25 disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                {oc.allowed
                                  ? `Supera Limiti (${oc.tpCost} PA)`
                                  : `Rango ${RANK_CONFIGS[rank].nameIt}`}
                              </button>
                            );
                          })()
                        ) : (
                          <div className="flex shrink-0 items-center gap-1.5">
                            {!isKnown && !atCap && moveMode === 'species' && (
                              <button
                                type="button"
                                title="Ricorda Mossa del Learnset spendendo 1 PA"
                                onClick={() => {
                                  const res = rememberMoveWithTp(
                                    selectedPokemon,
                                    selectedSpecies,
                                    move.id,
                                    1,
                                  );
                                  if (!res.ok) {
                                    setOvercomeError(res.errorIt ?? null);
                                  } else {
                                    setOvercomeError(null);
                                    updatePokemon(
                                      selectedPokemon.instanceId,
                                      res.updatedPokemon,
                                    );
                                  }
                                }}
                                className="rounded-lg border border-sky-500/40 bg-sky-500/15 px-2 py-1.5 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25"
                              >
                                Ricorda (1 PA)
                              </button>
                            )}
                            {!isKnown && !atCap && moveMode === 'all' && (
                              <button
                                type="button"
                                title="Insegnamosse / Move Tutor (3 PA)"
                                onClick={() => {
                                  const res = teachMoveViaTutor(
                                    selectedPokemon,
                                    move.id,
                                    3,
                                  );
                                  if (!res.ok) {
                                    setOvercomeError(res.errorIt ?? null);
                                  } else {
                                    setOvercomeError(null);
                                    updatePokemon(
                                      selectedPokemon.instanceId,
                                      res.updatedPokemon,
                                    );
                                  }
                                }}
                                className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-2 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25"
                              >
                                Tutor (3 PA)
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={!isKnown && atCap}
                              onClick={() => handleToggleMove(move.id)}
                              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                                isKnown
                                  ? 'border border-emerald-500/50 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                                  : 'border border-[#303a4f] bg-[#1c222e] text-slate-200 hover:bg-[#262f40] disabled:cursor-not-allowed disabled:opacity-40'
                              }`}
                            >
                              {isKnown ? 'Dimentica' : 'Impara'}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
              )}

              {filteredMoves.length > moveVisibleCount && (
                <button
                  type="button"
                  onClick={() => setMoveVisibleCount((c) => c + 60)}
                  className="w-full rounded-lg border border-[#303a4f] bg-[#1c222e] py-2 text-xs font-semibold text-slate-200 hover:bg-[#262f40]"
                >
                  Mostra altre (+
                  {Math.min(60, filteredMoves.length - moveVisibleCount)})
                </button>
              )}
            </div>

            {overcomeError && (
              <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                {overcomeError}
              </p>
            )}

            <div className="flex justify-end border-t border-[#283142] pt-3">
              <button
                type="button"
                onClick={() => setMovesModalOpen(false)}
                className="rounded-lg bg-[#e5484d] px-4 py-2 text-sm font-semibold text-white hover:bg-[#f2555a]"
              >
                Fatto
              </button>
            </div>
          </div>
        )}
      </dialog>

      {/* Evolution Modal */}
      <dialog
        ref={evolveDialogRef}
        aria-labelledby={evolveTitleId}
        onClose={() => setEvolveModalOpen(false)}
        className="max-h-[90dvh] w-[min(95vw,36rem)] overflow-y-auto"
      >
        {selectedPokemon && selectedSpecies && (
          <form onSubmit={handleConfirmEvolve} className="space-y-4 p-5">
            <div className="flex items-center justify-between border-b border-[#283142] pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-purple-400" aria-hidden="true" />
                <h2
                  id={evolveTitleId}
                  className="text-base font-bold text-slate-100"
                >
                  Evolvi {selectedPokemon.nickname}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEvolveModalOpen(false)}
                aria-label="Chiudi modale evoluzione"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#303a4f] bg-[#151922] text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="rounded-xl border border-[#283142] bg-[#10141c] p-3 text-xs text-slate-300">
              <strong className="text-slate-100">Info Pokédex:</strong>{' '}
              {selectedSpecies.evolutionInfoIt} • PA attuali:{' '}
              <strong className="font-mono-num text-amber-300">
                {selectedPokemon.trainingPoints}
              </strong>
            </div>

            {evolutionCandidates.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-300">
                  Evoluzioni suggerite:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {evolutionCandidates.map((cand) => (
                    <button
                      key={cand.id}
                      type="button"
                      onClick={() => setEvolveTargetId(cand.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                        evolveTargetId === cand.id
                          ? 'border-purple-400 bg-purple-500/25 text-purple-100'
                          : 'border-[#303a4f] bg-[#151922] text-slate-200 hover:bg-[#1c222e]'
                      }`}
                    >
                      <span>{cand.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <SpeciesPicker
              pokedex={data.pokedex}
              typeChart={data.typeChart}
              selectedSpeciesId={evolveTargetId || selectedSpecies.id}
              onSelect={(sp) => setEvolveTargetId(sp.id)}
              idPrefix="evolve-species"
              label="Specie evoluta (cerca nel Pokédex)"
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="evolve-tp-cost"
                  className="mb-1 block text-xs font-medium text-slate-300"
                >
                  Costo PA (Rapido 10 / Medio 30 / Lento 50 / Narrativo 0)
                </label>
                <input
                  id="evolve-tp-cost"
                  type="number"
                  min={0}
                  max={100}
                  value={evolveTpCost}
                  onChange={(e) =>
                    setEvolveTpCost(Math.max(0, Number(e.target.value) || 0))
                  }
                  className="font-mono-num w-full rounded-lg border border-[#303a4f] bg-[#10141c] px-3 py-2 text-sm text-slate-100"
                />
              </div>

              <label className="flex items-center gap-2 self-end rounded-lg border border-[#283142] bg-[#10141c] px-3 py-2 text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={evolveFreeRetrain}
                  onChange={(e) => setEvolveFreeRetrain(e.target.checked)}
                  className="h-4 w-4 rounded accent-purple-400"
                />
                <span>Riallenamento gratuito all&apos;evoluzione (pag. 116)</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 border-t border-[#283142] pt-3">
              <button
                type="button"
                onClick={() => setEvolveModalOpen(false)}
                className="rounded-lg border border-[#303a4f] bg-[#1c222e] px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-[#262f40]"
              >
                Annulla
              </button>
              <button
                type="submit"
                disabled={
                  !evolveTargetId ||
                  evolveTargetId === selectedSpecies.id ||
                  selectedPokemon.trainingPoints < evolveTpCost
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-purple-500 px-4 py-2 text-xs font-bold text-white hover:bg-purple-400 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Conferma Evoluzione</span>
              </button>
            </div>
          </form>
        )}
      </dialog>
    </div>
  );
}
