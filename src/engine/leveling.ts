import {
  POKEROLE_NATURES_IT,
  RANK_CONFIGS,
  RANK_ORDER,
  calculateDerivedStats,
  getNextRank,
  getRankIndex,
} from './ranks';
import type {
  DefenseRuleMode,
  MoveData,
  PhysicalAttributeKey,
  PokemonInstance,
  PokemonSkillKey,
  PokemonSpecies,
  RankId,
  SocialAttributeKey,
  WildArchetype,
} from '../types';

export interface RankBudget {
  attributePoints: number;
  socialPoints: number;
  skillPoints: number;
  skillLimit: number;
  maxTargets: number;
}

export function getRankBudget(rank: RankId): RankBudget {
  const cfg = RANK_CONFIGS[rank];
  return {
    attributePoints: cfg.attributePoints,
    socialPoints: cfg.socialPoints,
    skillPoints: cfg.skillPoints,
    skillLimit: cfg.skillLimit,
    maxTargets: cfg.maxTargets,
  };
}

export function getEffectiveAttributeMax(
  species: PokemonSpecies,
  rank: RankId,
  attr: PhysicalAttributeKey,
): number {
  const cfg = RANK_CONFIGS[rank];
  return species.attributes[attr].max + cfg.attributeLimitBonus;
}

export interface PointSpendingSummary {
  attributePointsSpent: number;
  attributePointsBudget: number;
  attributePointsRemaining: number;
  socialPointsSpent: number;
  socialPointsBudget: number;
  socialPointsRemaining: number;
  skillPointsSpent: number;
  skillPointsBudget: number;
  skillPointsRemaining: number;
  skillLimit: number;
}

const PHYSICAL_KEYS: readonly PhysicalAttributeKey[] = [
  'strength',
  'dexterity',
  'vitality',
  'special',
  'insight',
];

const SOCIAL_KEYS: readonly SocialAttributeKey[] = [
  'tough',
  'cool',
  'beauty',
  'cute',
  'clever',
];

const POKEMON_SKILLS: readonly PokemonSkillKey[] = [
  'brawl',
  'channel',
  'clash',
  'evasion',
  'alert',
  'athletic',
  'nature',
  'stealth',
  'charm',
  'etiquette',
  'intimidate',
  'perform',
];

export function getSpentPoints(
  pokemon: PokemonInstance,
  species: PokemonSpecies,
): PointSpendingSummary {
  const budget = getRankBudget(pokemon.rank);

  const attributePointsSpent = PHYSICAL_KEYS.reduce(
    (sum, key) => sum + (pokemon.attributes[key] - species.attributes[key].min),
    0,
  );
  const socialPointsSpent = SOCIAL_KEYS.reduce(
    (sum, key) => sum + (pokemon.socialAttributes[key] - 1),
    0,
  );
  const skillPointsSpent = POKEMON_SKILLS.reduce(
    (sum, key) => sum + (pokemon.skills[key] ?? 0),
    0,
  );

  return {
    attributePointsSpent,
    attributePointsBudget: budget.attributePoints,
    attributePointsRemaining: budget.attributePoints - attributePointsSpent,
    socialPointsSpent,
    socialPointsBudget: budget.socialPoints,
    socialPointsRemaining: budget.socialPoints - socialPointsSpent,
    skillPointsSpent,
    skillPointsBudget: budget.skillPoints,
    skillPointsRemaining: budget.skillPoints - skillPointsSpent,
    skillLimit: budget.skillLimit,
  };
}

export function getLearnableMovesForRank(
  species: PokemonSpecies,
  rank: RankId,
): string[] {
  const currentIndex = getRankIndex(rank);
  return species.learnset
    .filter((entry) => getRankIndex(entry.rank) <= currentIndex)
    .map((entry) => entry.moveId);
}

export function getNewlyUnlockedMoves(
  species: PokemonSpecies,
  newRank: RankId,
): string[] {
  return species.learnset
    .filter((entry) => entry.rank === newRank)
    .map((entry) => entry.moveId);
}

export interface CanRankUpResult {
  allowed: boolean;
  nextRank: RankId | null;
  tpCost: number;
  hasEnoughTp: boolean;
  exceedsTrainerRank: boolean;
  reasonIt?: string;
}

export function canRankUp(
  pokemon: PokemonInstance,
  trainerRank?: RankId,
  ignoreLimits = true,
): CanRankUpResult {
  const nextRank = getNextRank(pokemon.rank);
  if (!nextRank) {
    return {
      allowed: false,
      nextRank: null,
      tpCost: 0,
      hasEnoughTp: false,
      exceedsTrainerRank: false,
      reasonIt: 'Il Pokémon è già al Rango Campione (massimo).',
    };
  }

  const tpCost = RANK_CONFIGS[nextRank].rankUpTpCost;
  const hasEnoughTp = pokemon.trainingPoints >= tpCost;
  const exceedsTrainerRank = Boolean(
    trainerRank && getRankIndex(nextRank) > getRankIndex(trainerRank),
  );

  if (!ignoreLimits) {
    if (exceedsTrainerRank) {
      return {
        allowed: false,
        nextRank,
        tpCost,
        hasEnoughTp,
        exceedsTrainerRank: true,
        reasonIt:
          'Il Rango del Pokémon non può superare quello dell’Allenatore (pag. 31).',
      };
    }
    if (!hasEnoughTp) {
      return {
        allowed: false,
        nextRank,
        tpCost,
        hasEnoughTp: false,
        exceedsTrainerRank,
        reasonIt: `Servono ${tpCost} Punti Allenamento (attuali: ${pokemon.trainingPoints}).`,
      };
    }
  }

  return {
    allowed: true,
    nextRank,
    tpCost,
    hasEnoughTp,
    exceedsTrainerRank,
  };
}

export interface RankUpResult {
  updatedPokemon: PokemonInstance;
  previousRank: RankId;
  newRank: RankId;
  gainedAttributePoints: number;
  gainedSocialPoints: number;
  gainedSkillPoints: number;
  newSkillLimit: number;
  newMaxHp: number;
  newMaxWill: number;
  newlyUnlockedMoveIds: string[];
  tpSpent: number;
}

export function rankUpPokemon(
  pokemon: PokemonInstance,
  species: PokemonSpecies,
  defenseMode: DefenseRuleMode,
  options: { spendTp?: boolean } = {},
): RankUpResult {
  const previousRank = pokemon.rank;
  const nextRank = getNextRank(previousRank);
  if (!nextRank) {
    throw new Error('Cannot rank up past Champion rank.');
  }

  const prevCfg = RANK_CONFIGS[previousRank];
  const nextCfg = RANK_CONFIGS[nextRank];

  const oldStats = calculateDerivedStats(pokemon, species, defenseMode);
  const tpSpent = options.spendTp ? nextCfg.rankUpTpCost : 0;

  const updatedPokemon: PokemonInstance = {
    ...pokemon,
    rank: nextRank,
    trainingPoints: Math.max(0, pokemon.trainingPoints - tpSpent),
  };

  const newStats = calculateDerivedStats(updatedPokemon, species, defenseMode);
  const hpDelta = Math.max(0, newStats.maxHp - oldStats.maxHp);
  const willDelta = Math.max(0, newStats.maxWill - oldStats.maxWill);

  updatedPokemon.currentHp = Math.min(
    newStats.maxHp,
    pokemon.currentHp + hpDelta,
  );
  updatedPokemon.currentWill = Math.min(
    newStats.maxWill,
    pokemon.currentWill + willDelta,
  );

  return {
    updatedPokemon,
    previousRank,
    newRank: nextRank,
    gainedAttributePoints: nextCfg.attributePoints - prevCfg.attributePoints,
    gainedSocialPoints: nextCfg.socialPoints - prevCfg.socialPoints,
    gainedSkillPoints: nextCfg.skillPoints - prevCfg.skillPoints,
    newSkillLimit: nextCfg.skillLimit,
    newMaxHp: newStats.maxHp,
    newMaxWill: newStats.maxWill,
    newlyUnlockedMoveIds: getNewlyUnlockedMoves(species, nextRank),
    tpSpent,
  };
}

export interface CreatePokemonOptions {
  instanceId?: string;
  nickname?: string;
  abilityId?: string;
  nature?: string;
  isAlpha?: boolean;
  isWild?: boolean;
  defenseMode?: DefenseRuleMode;
  happiness?: number;
  loyalty?: number;
}

export function createPokemonFromSpecies(
  species: PokemonSpecies,
  rank: RankId,
  movesMap: Record<string, MoveData>,
  options: CreatePokemonOptions = {},
): PokemonInstance {
  const defenseMode = options.defenseMode ?? 'videogame';
  const learnableIds = getLearnableMovesForRank(species, rank).filter(
    (id) => Boolean(movesMap[id]),
  );

  const initialInsight = species.attributes.insight.min;
  const maxMoves = initialInsight + 3;
  const knownMoveIds = learnableIds.slice(0, maxMoves);

  const instance: PokemonInstance = {
    instanceId:
      options.instanceId ??
      `pkmn-${species.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    speciesId: species.id,
    nickname: options.nickname?.trim() || species.name,
    rank,
    abilityId: options.abilityId ?? species.abilities[0] ?? 'overgrow',
    nature: options.nature ?? 'Audace',
    isAlpha: options.isAlpha ?? false,
    isWild: options.isWild ?? false,
    attributes: {
      strength: species.attributes.strength.min,
      dexterity: species.attributes.dexterity.min,
      vitality: species.attributes.vitality.min,
      special: species.attributes.special.min,
      insight: species.attributes.insight.min,
    },
    socialAttributes: {
      tough: 1,
      cool: 1,
      beauty: 1,
      cute: 1,
      clever: 1,
    },
    skills: {},
    currentHp: 0,
    currentWill: 0,
    trainingPoints: 0,
    happiness: options.happiness ?? (options.isWild ? 2 : 2),
    loyalty: options.loyalty ?? (options.isWild ? 2 : 2),
    knownMoveIds,
    statuses: [],
  };

  const derived = calculateDerivedStats(instance, species, defenseMode);
  instance.currentHp = derived.maxHp;
  instance.currentWill = derived.maxWill;

  return instance;
}

const ARCHETYPE_WEIGHTS: Record<WildArchetype, PhysicalAttributeKey[]> = {
  balanced: ['vitality', 'dexterity', 'strength', 'special', 'insight'],
  physical: ['strength', 'dexterity', 'vitality', 'insight', 'special'],
  special: ['special', 'dexterity', 'vitality', 'insight', 'strength'],
  fast: ['dexterity', 'strength', 'special', 'insight', 'vitality'],
  tank: ['vitality', 'insight', 'strength', 'special', 'dexterity'],
};

export interface GenerateWildOptions extends CreatePokemonOptions {
  archetype?: WildArchetype;
}

export function generateWildPokemon(
  species: PokemonSpecies,
  rank: RankId,
  movesMap: Record<string, MoveData>,
  options: GenerateWildOptions = {},
  rng: () => number = Math.random,
): PokemonInstance {
  const defenseMode = options.defenseMode ?? 'videogame';
  const archetype = options.archetype ?? 'balanced';
  const budget = getRankBudget(rank);

  const chosenAbility =
    options.abilityId ??
    species.abilities[Math.floor(rng() * species.abilities.length)] ??
    species.abilities[0];
  const chosenNature =
    options.nature ??
    POKEROLE_NATURES_IT[Math.floor(rng() * POKEROLE_NATURES_IT.length)];

  const attributes: Record<PhysicalAttributeKey, number> = {
    strength: species.attributes.strength.min,
    dexterity: species.attributes.dexterity.min,
    vitality: species.attributes.vitality.min,
    special: species.attributes.special.min,
    insight: species.attributes.insight.min,
  };

  // Distribute Attribute Points respecting species limits (+ Champion +2 bonus)
  let attrRemaining = budget.attributePoints;
  const priorityAttrs = ARCHETYPE_WEIGHTS[archetype];
  let safety = 0;
  while (attrRemaining > 0 && safety < 100) {
    safety++;
    let spentInPass = false;
    for (const attr of priorityAttrs) {
      if (attrRemaining <= 0) break;
      const cap = getEffectiveAttributeMax(species, rank, attr);
      if (attributes[attr] < cap) {
        attributes[attr] += 1;
        attrRemaining -= 1;
        spentInPass = true;
      }
    }
    if (!spentInPass) break;
  }

  // Distribute Social Points respecting cap of 5
  const socialAttributes: Record<SocialAttributeKey, number> = {
    tough: 1,
    cool: 1,
    beauty: 1,
    cute: 1,
    clever: 1,
  };
  let socialRemaining = budget.socialPoints;
  let socialIdx = Math.floor(rng() * SOCIAL_KEYS.length);
  let socialSafety = 0;
  while (socialRemaining > 0 && socialSafety < 100) {
    socialSafety++;
    const key = SOCIAL_KEYS[socialIdx % SOCIAL_KEYS.length];
    if (socialAttributes[key] < 5) {
      socialAttributes[key] += 1;
      socialRemaining -= 1;
    }
    socialIdx++;
  }

  // Pick coherent moves up to (Insight + 3) prioritizing higher rank & STAB attacks
  const rankIdx = getRankIndex(rank);
  const availableEntries = species.learnset
    .filter(
      (entry) =>
        getRankIndex(entry.rank) <= rankIdx && Boolean(movesMap[entry.moveId]),
    )
    .sort((a, b) => {
      const moveA = movesMap[a.moveId];
      const moveB = movesMap[b.moveId];
      const scoreA =
        getRankIndex(a.rank) * 4 +
        (moveA.power > 0 ? 3 : 0) +
        (species.types.includes(moveA.type) ? 2 : 0);
      const scoreB =
        getRankIndex(b.rank) * 4 +
        (moveB.power > 0 ? 3 : 0) +
        (species.types.includes(moveB.type) ? 2 : 0);
      return scoreB - scoreA;
    });

  const maxMoves = attributes.insight + 3;
  const selectedMoveIds = availableEntries
    .slice(0, maxMoves)
    .map((entry) => entry.moveId);

  // Distribute Skill Points prioritizing skills used by selected moves + core combat skills
  const prioritySkills: PokemonSkillKey[] = [];
  for (const moveId of selectedMoveIds) {
    const move = movesMap[moveId];
    if (!move) continue;
    for (const sk of move.accuracySkills) {
      if (
        POKEMON_SKILLS.includes(sk as PokemonSkillKey) &&
        !prioritySkills.includes(sk as PokemonSkillKey)
      ) {
        prioritySkills.push(sk as PokemonSkillKey);
      }
    }
  }
  const fallbackSkills: PokemonSkillKey[] = [
    'evasion',
    'clash',
    'alert',
    'brawl',
    'channel',
    'athletic',
    'nature',
    'stealth',
    'intimidate',
    'charm',
    'perform',
    'etiquette',
  ];
  for (const sk of fallbackSkills) {
    if (!prioritySkills.includes(sk)) {
      prioritySkills.push(sk);
    }
  }

  const skills: Partial<Record<PokemonSkillKey, number>> = {};
  let skillRemaining = budget.skillPoints;
  let skillSafety = 0;
  while (skillRemaining > 0 && skillSafety < 100) {
    skillSafety++;
    let spentInPass = false;
    for (const sk of prioritySkills) {
      if (skillRemaining <= 0) break;
      const cur = skills[sk] ?? 0;
      if (cur < budget.skillLimit) {
        skills[sk] = cur + 1;
        skillRemaining -= 1;
        spentInPass = true;
      }
    }
    if (!spentInPass) break;
  }

  const wildPokemon: PokemonInstance = {
    instanceId:
      options.instanceId ??
      `wild-${species.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    speciesId: species.id,
    nickname: options.nickname?.trim() || `${species.name} Selvatico`,
    rank,
    abilityId: chosenAbility,
    nature: chosenNature,
    isAlpha: options.isAlpha ?? false,
    isWild: true,
    attributes,
    socialAttributes,
    skills,
    currentHp: 0,
    currentWill: 0,
    trainingPoints: 0,
    happiness: 2,
    loyalty: 2,
    knownMoveIds: selectedMoveIds,
    statuses: [],
  };

  const derived = calculateDerivedStats(wildPokemon, species, defenseMode);
  wildPokemon.currentHp = derived.maxHp;
  wildPokemon.currentWill = derived.maxWill;

  return wildPokemon;
}

export function getRankOrderIndex(rank: RankId): number {
  return RANK_ORDER.indexOf(rank);
}
