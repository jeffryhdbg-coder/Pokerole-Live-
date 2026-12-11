import { rollDicePool, type DiceRollResult } from './dice';
import {
  RANK_CONFIGS,
  calculateDerivedStats,
  getPainPenalization,
  type PainPenalizationInfo,
} from './ranks';
import type {
  AttributeOrTraitKey,
  DefenseRuleMode,
  PokemonInstance,
  PokemonSkillKey,
  PokemonSpecies,
  SocialAttributeKey,
  Trainer,
  TrainerAgeGroup,
  TrainerMilestone,
  TrainerSkillKey,
} from '../types';

export interface TrainerAgeConfig {
  id: TrainerAgeGroup;
  labelIt: string;
  attributeBonus: number;
  socialBonus: number;
}

export const TRAINER_AGE_CONFIGS: Record<TrainerAgeGroup, TrainerAgeConfig> = {
  child: {
    id: 'child',
    labelIt: 'Bambino (+0 Attr / +0 Soc)',
    attributeBonus: 0,
    socialBonus: 0,
  },
  teen: {
    id: 'teen',
    labelIt: 'Adolescente (+2 Attr / +2 Soc)',
    attributeBonus: 2,
    socialBonus: 2,
  },
  adult: {
    id: 'adult',
    labelIt: 'Adulto (+4 Attr / +4 Soc)',
    attributeBonus: 4,
    socialBonus: 4,
  },
  senior: {
    id: 'senior',
    labelIt: 'Anziano (+3 Attr / +6 Soc)',
    attributeBonus: 3,
    socialBonus: 6,
  },
};

export const TRAINER_SKILL_GROUPS: Array<{
  title: string;
  items: Array<{ key: TrainerSkillKey; label: string }>;
}> = [
  {
    title: 'Combattimento',
    items: [
      { key: 'brawl', label: 'Rissa' },
      { key: 'throw', label: 'Lancio' },
      { key: 'weapons', label: 'Armi' },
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
      { key: 'empathy', label: 'Empatia' },
      { key: 'etiquette', label: 'Etichetta' },
      { key: 'intimidate', label: 'Intimidire' },
      { key: 'perform', label: 'Esibire' },
    ],
  },
  {
    title: 'Competenza',
    items: [
      { key: 'crafts', label: 'Artigianato' },
      { key: 'lore', label: 'Storia' },
      { key: 'medicine', label: 'Medicina' },
      { key: 'science', label: 'Scienza' },
    ],
  },
];

export const TRAINER_SKILL_LABELS_IT: Record<TrainerSkillKey, string> = {
  brawl: 'Rissa',
  throw: 'Lancio',
  weapons: 'Armi',
  evasion: 'Evasione',
  alert: 'Allerta',
  athletic: 'Atletica',
  nature: 'Natura',
  stealth: 'Furtività',
  empathy: 'Empatia',
  etiquette: 'Etichetta',
  intimidate: 'Intimidire',
  perform: 'Esibire',
  crafts: 'Artigianato',
  lore: 'Storia',
  medicine: 'Medicina',
  science: 'Scienza',
};

export const TRAINER_ATTR_LABELS_IT: Record<
  'strength' | 'dexterity' | 'vitality' | 'insight' | SocialAttributeKey | 'will',
  string
> = {
  strength: 'Forza',
  dexterity: 'Destrezza',
  vitality: 'Vitalità',
  insight: 'Percezione',
  tough: 'Grinta',
  cool: 'Classe',
  beauty: 'Bellezza',
  cute: 'Grazia',
  clever: 'Acume',
  will: 'Volontà',
};

export const DEFAULT_TRAINER_MILESTONES: TrainerMilestone[] = [
  { id: 'ms-friend', label: 'Stringi amicizia con un Pokémon', completed: true },
  { id: 'ms-first-catch', label: 'Cattura il tuo primo Pokémon selvatico', completed: false },
  { id: 'ms-first-badge', label: 'Vinci la tua prima Medaglia in Palestra', completed: false },
  { id: 'ms-dex-15', label: 'Registra 15 specie diverse sul Pokédex', completed: false },
];

const SOCIAL_KEYS: readonly SocialAttributeKey[] = [
  'tough',
  'cool',
  'beauty',
  'cute',
  'clever',
];

export function normalizeTrainer(raw: Partial<Trainer>): Trainer {
  const vitality = Math.min(5, Math.max(1, raw.vitality ?? 2));
  const insight = Math.min(5, Math.max(1, raw.insight ?? 2));
  const rank = raw.rank ?? 'rookie';
  const rankCfg = RANK_CONFIGS[rank];
  const maxHp = 4 + vitality + rankCfg.flatStatBonus;
  const maxWill = 3 + insight + rankCfg.flatStatBonus;

  const existingSkills = raw.skills ?? {};
  const throwVal =
    typeof existingSkills.throw === 'number'
      ? existingSkills.throw
      : (raw.throwSkill ?? 2);

  const socialAttributes: Record<SocialAttributeKey, number> = {
    tough: Math.min(5, Math.max(1, raw.socialAttributes?.tough ?? 1)),
    cool: Math.min(5, Math.max(1, raw.socialAttributes?.cool ?? 1)),
    beauty: Math.min(5, Math.max(1, raw.socialAttributes?.beauty ?? 1)),
    cute: Math.min(5, Math.max(1, raw.socialAttributes?.cute ?? 1)),
    clever: Math.min(5, Math.max(1, raw.socialAttributes?.clever ?? 1)),
  };

  const skills: Partial<Record<TrainerSkillKey, number>> = {
    ...existingSkills,
    throw: Math.min(5, Math.max(0, throwVal)),
  };

  const badgeList = raw.badgeList ?? [];
  const badges = Math.max(raw.badges ?? 0, badgeList.length);

  return {
    name: raw.name ?? 'Alex',
    ageGroup: raw.ageGroup ?? 'teen',
    rank,
    nature: raw.nature ?? 'Audace',
    concept: raw.concept ?? 'Allenatore Esploratore',
    strength: Math.min(5, Math.max(1, raw.strength ?? 2)),
    dexterity: Math.min(5, Math.max(1, raw.dexterity ?? 2)),
    vitality,
    insight,
    throwSkill: skills.throw ?? 0,
    money: Math.max(0, raw.money ?? 2000),
    badges,
    socialAttributes,
    skills,
    extraSkills: raw.extraSkills ?? [],
    currentHp:
      typeof raw.currentHp === 'number'
        ? Math.min(maxHp, Math.max(0, raw.currentHp))
        : maxHp,
    currentWill:
      typeof raw.currentWill === 'number'
        ? Math.min(maxWill, Math.max(0, raw.currentWill))
        : maxWill,
    statuses: raw.statuses ?? [],
    milestones: raw.milestones ?? DEFAULT_TRAINER_MILESTONES.map((m) => ({ ...m })),
    badgeList,
    inventory:
      raw.inventory !== undefined
        ? { ...raw.inventory }
        : {
            'poke-ball': 5,
            pozione: 2,
            antidoto: 1,
            antiparalisi: 1,
            'cibo-pokemon': 2,
          },
    megaCharges:
      typeof raw.megaCharges === 'number'
        ? Math.min(10, Math.max(0, raw.megaCharges))
        : 10,
  };
}

export interface TrainerDerivedStats {
  maxHp: number;
  maxWill: number;
  defense: number;
  spDefense: number;
  evasionPool: number;
  baseInitiative: number;
  pain: PainPenalizationInfo;
  attributeBudget: number;
  attributeSpent: number;
  socialBudget: number;
  socialSpent: number;
  skillBudget: number;
  skillSpent: number;
  skillLimit: number;
}

export function calculateTrainerDerivedStats(
  rawTrainer: Trainer,
  defenseMode: DefenseRuleMode = 'videogame',
): TrainerDerivedStats {
  const trainer = normalizeTrainer(rawTrainer);
  const rankCfg = RANK_CONFIGS[trainer.rank];
  const ageCfg = TRAINER_AGE_CONFIGS[trainer.ageGroup];

  const maxHp = 4 + trainer.vitality + rankCfg.flatStatBonus;
  const maxWill = 3 + trainer.insight + rankCfg.flatStatBonus;
  const defense = trainer.vitality + rankCfg.flatStatBonus;
  const spDefense =
    (defenseMode === 'videogame' ? trainer.insight : trainer.vitality) +
    rankCfg.flatStatBonus;

  const isParalyzed = (trainer.statuses ?? []).some((s) => s.id === 'paralysis');
  const effDex = isParalyzed
    ? Math.max(0, trainer.dexterity - 2)
    : trainer.dexterity;

  const evasionPool =
    effDex + (trainer.skills?.evasion ?? 0) + rankCfg.skillRollBonusDice;
  const baseInitiative =
    effDex + (trainer.skills?.alert ?? 0) + rankCfg.flatStatBonus;

  const attributeBudget = ageCfg.attributeBonus + rankCfg.attributePoints;
  const attributeSpent =
    trainer.strength -
    1 +
    (trainer.dexterity - 1) +
    (trainer.vitality - 1) +
    (trainer.insight - 1);

  const socialBudget = ageCfg.socialBonus + rankCfg.socialPoints;
  const socialSpent = SOCIAL_KEYS.reduce(
    (sum, k) => sum + ((trainer.socialAttributes?.[k] ?? 1) - 1),
    0,
  );

  const standardSkillSpent = Object.values(trainer.skills ?? {}).reduce(
    (sum, v) => sum + (v ?? 0),
    0,
  );
  const extraSkillSpent = (trainer.extraSkills ?? []).reduce(
    (sum, s) => sum + Math.max(0, s.value),
    0,
  );

  return {
    maxHp,
    maxWill,
    defense,
    spDefense,
    evasionPool,
    baseInitiative,
    pain: getPainPenalization(trainer.currentHp ?? maxHp, maxHp),
    attributeBudget,
    attributeSpent,
    socialBudget,
    socialSpent,
    skillBudget: rankCfg.skillPoints,
    skillSpent: standardSkillSpent + extraSkillSpent,
    skillLimit: rankCfg.skillLimit,
  };
}

export interface SkillCheckResult {
  actorName: string;
  actorKind: 'trainer' | 'pokemon';
  attributeLabel: string;
  attributeValue: number;
  skillLabel: string;
  skillValue: number;
  rankBonusDice: number;
  extraDice: number;
  dicePool: number;
  requiredSuccesses: number;
  painPenalty: number;
  confusionPenalty: number;
  bonusWillSuccess: number;
  diceRoll: DiceRollResult;
  netSuccesses: number;
  succeeded: boolean;
  isCriticalSuccess: boolean;
  isCriticalFailure: boolean;
  formulaText: string;
  summaryText: string;
}

export interface TrainerSkillCheckInput {
  trainer: Trainer;
  attribute:
    | 'strength'
    | 'dexterity'
    | 'vitality'
    | 'insight'
    | SocialAttributeKey
    | 'will';
  skill?: TrainerSkillKey | 'none';
  extraSkillId?: string;
  extraDice?: number;
  requiredSuccesses?: number;
  spendWillForSuccess?: boolean;
  ignorePainWithWill?: boolean;
  contextLabel?: string;
}

export function rollTrainerSkillCheck(
  input: TrainerSkillCheckInput,
  rng: () => number = Math.random,
): SkillCheckResult {
  const trainer = normalizeTrainer(input.trainer);
  const rankCfg = RANK_CONFIGS[trainer.rank];
  const derived = calculateTrainerDerivedStats(trainer);

  let attrValue = 1;
  if (input.attribute === 'will') {
    attrValue = derived.maxWill;
  } else if (
    input.attribute === 'strength' ||
    input.attribute === 'dexterity' ||
    input.attribute === 'vitality' ||
    input.attribute === 'insight'
  ) {
    attrValue = trainer[input.attribute];
  } else {
    attrValue = trainer.socialAttributes?.[input.attribute] ?? 1;
  }

  let skillLabel = 'Nessuna';
  let skillValue = 0;
  if (input.extraSkillId) {
    const found = (trainer.extraSkills ?? []).find(
      (s) => s.id === input.extraSkillId,
    );
    if (found) {
      skillLabel = found.name;
      skillValue = found.value;
    }
  } else if (input.skill && input.skill !== 'none') {
    skillLabel = TRAINER_SKILL_LABELS_IT[input.skill];
    skillValue = trainer.skills?.[input.skill] ?? 0;
  }

  const extraDice = input.extraDice ?? 0;
  const dicePool = Math.max(
    0,
    attrValue + skillValue + rankCfg.skillRollBonusDice + extraDice,
  );
  const requiredSuccesses = Math.max(1, Math.min(10, input.requiredSuccesses ?? 1));
  const painPenalty =
    input.ignorePainWithWill ||
    input.attribute === 'vitality' ||
    input.attribute === 'will'
      ? 0
      : derived.pain.penalty;
  const confusionPenalty = (trainer.statuses ?? []).some(
    (s) => s.id === 'confusion',
  )
    ? rankCfg.tier <= 3
      ? 1
      : rankCfg.tier <= 6
        ? 2
        : 3
    : 0;

  const diceRoll = rollDicePool(dicePool, rng);
  const bonusWillSuccess = input.spendWillForSuccess ? 1 : 0;
  const netSuccesses = Math.max(
    0,
    diceRoll.successes - painPenalty - confusionPenalty + bonusWillSuccess,
  );
  const succeeded = netSuccesses >= requiredSuccesses;
  const isCriticalSuccess = succeeded && netSuccesses >= requiredSuccesses + 3;
  const isCriticalFailure = !succeeded && netSuccesses <= requiredSuccesses - 3;

  const attrLabel = TRAINER_ATTR_LABELS_IT[input.attribute];
  const parts = [`${attrValue} ${attrLabel}`];
  if (skillLabel !== 'Nessuna') parts.push(`${skillValue} ${skillLabel}`);
  if (rankCfg.skillRollBonusDice > 0) parts.push(`+${rankCfg.skillRollBonusDice} Rango`);
  if (extraDice !== 0) parts.push(`${extraDice > 0 ? '+' : ''}${extraDice} Mod`);

  const formulaText = `${parts.join(' + ')} = ${dicePool} d6 (Difficoltà: ${requiredSuccesses})`;
  const outcomeTag = isCriticalSuccess
    ? 'Successo Critico!'
    : succeeded
      ? 'Riuscito!'
      : isCriticalFailure
        ? 'Fallimento Critico!'
        : 'Fallito';
  const prefix = input.contextLabel ? `[${input.contextLabel}] ` : '';
  const summaryText = `${prefix}${trainer.name} — ${formulaText} → ${netSuccesses} succ. → ${outcomeTag}`;

  return {
    actorName: trainer.name,
    actorKind: 'trainer',
    attributeLabel: attrLabel,
    attributeValue: attrValue,
    skillLabel,
    skillValue,
    rankBonusDice: rankCfg.skillRollBonusDice,
    extraDice,
    dicePool,
    requiredSuccesses,
    painPenalty,
    confusionPenalty,
    bonusWillSuccess,
    diceRoll,
    netSuccesses,
    succeeded,
    isCriticalSuccess,
    isCriticalFailure,
    formulaText,
    summaryText,
  };
}

export interface PokemonSkillCheckInput {
  pokemon: PokemonInstance;
  species: PokemonSpecies;
  defenseMode: DefenseRuleMode;
  attribute: AttributeOrTraitKey;
  skill?: PokemonSkillKey | 'none';
  extraDice?: number;
  requiredSuccesses?: number;
  spendWillForSuccess?: boolean;
  ignorePainWithWill?: boolean;
  contextLabel?: string;
}

const POKEMON_ATTR_LABELS_IT: Record<AttributeOrTraitKey, string> = {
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

const POKEMON_SKILL_LABELS_IT: Record<PokemonSkillKey, string> = {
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

export function rollPokemonSkillCheck(
  input: PokemonSkillCheckInput,
  rng: () => number = Math.random,
): SkillCheckResult {
  const { pokemon, species, defenseMode } = input;
  const rankCfg = RANK_CONFIGS[pokemon.rank];
  const derived = calculateDerivedStats(pokemon, species, defenseMode);

  let attrValue = 1;
  if (input.attribute === 'will') {
    attrValue = derived.maxWill;
  } else if (
    input.attribute === 'strength' ||
    input.attribute === 'dexterity' ||
    input.attribute === 'vitality' ||
    input.attribute === 'special' ||
    input.attribute === 'insight'
  ) {
    attrValue = pokemon.attributes[input.attribute];
  } else {
    attrValue = pokemon.socialAttributes[input.attribute];
  }

  const skillLabel =
    input.skill && input.skill !== 'none'
      ? POKEMON_SKILL_LABELS_IT[input.skill]
      : 'Nessuna';
  const skillValue =
    input.skill && input.skill !== 'none' ? (pokemon.skills[input.skill] ?? 0) : 0;

  const extraDice = input.extraDice ?? 0;
  const dicePool = Math.max(
    0,
    attrValue + skillValue + rankCfg.skillRollBonusDice + extraDice,
  );
  const requiredSuccesses = Math.max(1, Math.min(10, input.requiredSuccesses ?? 1));
  const painPenalty =
    input.ignorePainWithWill ||
    input.attribute === 'vitality' ||
    input.attribute === 'will'
      ? 0
      : derived.pain.penalty;
  const confusionPenalty = pokemon.statuses.some((s) => s.id === 'confusion')
    ? rankCfg.tier <= 3
      ? 1
      : rankCfg.tier <= 6
        ? 2
        : 3
    : 0;

  const diceRoll = rollDicePool(dicePool, rng);
  const bonusWillSuccess = input.spendWillForSuccess ? 1 : 0;
  const netSuccesses = Math.max(
    0,
    diceRoll.successes - painPenalty - confusionPenalty + bonusWillSuccess,
  );
  const succeeded = netSuccesses >= requiredSuccesses;
  const isCriticalSuccess = succeeded && netSuccesses >= requiredSuccesses + 3;
  const isCriticalFailure = !succeeded && netSuccesses <= requiredSuccesses - 3;

  const attrLabel = POKEMON_ATTR_LABELS_IT[input.attribute];
  const parts = [`${attrValue} ${attrLabel}`];
  if (skillLabel !== 'Nessuna') parts.push(`${skillValue} ${skillLabel}`);
  if (rankCfg.skillRollBonusDice > 0) parts.push(`+${rankCfg.skillRollBonusDice} Rango`);
  if (extraDice !== 0) parts.push(`${extraDice > 0 ? '+' : ''}${extraDice} Mod`);

  const formulaText = `${parts.join(' + ')} = ${dicePool} d6 (Difficoltà: ${requiredSuccesses})`;
  const outcomeTag = isCriticalSuccess
    ? 'Successo Critico!'
    : succeeded
      ? 'Riuscito!'
      : isCriticalFailure
        ? 'Fallimento Critico!'
        : 'Fallito';
  const prefix = input.contextLabel ? `[${input.contextLabel}] ` : '';
  const summaryText = `${prefix}${pokemon.nickname} — ${formulaText} → ${netSuccesses} succ. → ${outcomeTag}`;

  return {
    actorName: pokemon.nickname,
    actorKind: 'pokemon',
    attributeLabel: attrLabel,
    attributeValue: attrValue,
    skillLabel,
    skillValue,
    rankBonusDice: rankCfg.skillRollBonusDice,
    extraDice,
    dicePool,
    requiredSuccesses,
    painPenalty,
    confusionPenalty,
    bonusWillSuccess,
    diceRoll,
    netSuccesses,
    succeeded,
    isCriticalSuccess,
    isCriticalFailure,
    formulaText,
    summaryText,
  };
}

// ---------------------------------------------------------------------------
// Blocco 4 (alpha-1.1.S): Tiro Contrapposto (Sfidante A vs Sfidante B)
// ---------------------------------------------------------------------------

export interface OpposedContenderRoll {
  name: string;
  labelIt: string;
  dicePool: number;
  diceRoll: DiceRollResult;
  bonusSuccesses: number;
  penaltySuccesses: number;
  netSuccesses: number;
}

export interface OpposedSkillCheckResult {
  contenderA: OpposedContenderRoll;
  contenderB: OpposedContenderRoll;
  winner: 'A' | 'B' | 'tie';
  winnerName: string | null;
  netMargin: number;
  contextLabel?: string;
  summaryText: string;
}

function buildOpposedSummary(
  contenderA: OpposedContenderRoll,
  contenderB: OpposedContenderRoll,
  contextLabel?: string,
): OpposedSkillCheckResult {
  const diff = contenderA.netSuccesses - contenderB.netSuccesses;
  const winner: 'A' | 'B' | 'tie' = diff > 0 ? 'A' : diff < 0 ? 'B' : 'tie';
  const winnerName =
    winner === 'A'
      ? contenderA.name
      : winner === 'B'
        ? contenderB.name
        : null;
  const netMargin = Math.abs(diff);
  const prefix = contextLabel?.trim() ? `[${contextLabel.trim()}] ` : '';
  const descA = `${contenderA.name} (${contenderA.dicePool} d6 → ${contenderA.netSuccesses} succ.)`;
  const descB = `${contenderB.name} (${contenderB.dicePool} d6 → ${contenderB.netSuccesses} succ.)`;
  const outcomeIt =
    winner === 'tie'
      ? `Pareggio (${contenderA.netSuccesses} a ${contenderB.netSuccesses}, margine 0)`
      : `Vince ${winnerName} (+${netMargin} ${netMargin === 1 ? 'successo netto' : 'successi netti'})!`;

  return {
    contenderA,
    contenderB,
    winner,
    winnerName,
    netMargin,
    ...(contextLabel?.trim() ? { contextLabel: contextLabel.trim() } : {}),
    summaryText: `⚔️ ${prefix}Tiro Contrapposto: ${descA} vs ${descB} → ${outcomeIt}`,
  };
}

export function compareSkillCheckResults(
  sideA: SkillCheckResult,
  sideB: SkillCheckResult,
  contextLabel?: string,
): OpposedSkillCheckResult {
  const toContender = (r: SkillCheckResult): OpposedContenderRoll => ({
    name: r.actorName,
    labelIt:
      r.skillLabel !== 'Nessuna'
        ? `${r.attributeLabel} + ${r.skillLabel}`
        : r.attributeLabel,
    dicePool: r.dicePool,
    diceRoll: r.diceRoll,
    bonusSuccesses: r.bonusWillSuccess,
    penaltySuccesses: r.painPenalty + r.confusionPenalty,
    netSuccesses: r.netSuccesses,
  });

  return buildOpposedSummary(
    toContender(sideA),
    toContender(sideB),
    contextLabel,
  );
}

export interface OpposedContenderInput {
  name: string;
  labelIt?: string;
  dicePool: number;
  bonusSuccesses?: number;
  penaltySuccesses?: number;
}

export function resolveOpposedSkillCheck(
  input: {
    sideA: OpposedContenderInput;
    sideB: OpposedContenderInput;
    contextLabel?: string;
  },
  rng: () => number = Math.random,
): OpposedSkillCheckResult {
  const rollSide = (side: OpposedContenderInput): OpposedContenderRoll => {
    const safePool = Math.max(0, Math.min(30, Math.floor(side.dicePool)));
    const bonus = Math.max(0, Math.floor(side.bonusSuccesses ?? 0));
    const penalty = Math.max(0, Math.floor(side.penaltySuccesses ?? 0));
    const diceRoll = rollDicePool(safePool, rng);
    const netSuccesses = Math.max(0, diceRoll.successes + bonus - penalty);
    return {
      name: side.name.trim() || 'Sfidante',
      labelIt: side.labelIt?.trim() || `${safePool} d6`,
      dicePool: safePool,
      diceRoll,
      bonusSuccesses: bonus,
      penaltySuccesses: penalty,
      netSuccesses,
    };
  };

  const contenderA = rollSide(input.sideA);
  const contenderB = rollSide(input.sideB);
  return buildOpposedSummary(contenderA, contenderB, input.contextLabel);
}

