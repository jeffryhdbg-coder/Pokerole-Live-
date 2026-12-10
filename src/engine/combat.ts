import {
  rollChanceDice,
  rollDicePool,
  type ChanceRollResult,
  type DiceRollResult,
} from './dice';
import {
  RANK_CONFIGS,
  calculateDerivedStats,
  getEffectivePhysicalAttribute,
  getPainPenalization,
} from './ranks';
import type {
  ActiveStatus,
  AttributeOrTraitKey,
  DefenseRuleMode,
  DetailedStatModifiers,
  MoveData,
  MoveStatChange,
  PhysicalAttributeKey,
  PokemonInstance,
  PokemonSpecies,
  PokemonType,
  SkillKey,
  SocialAttributeKey,
  StatModifiers,
  StatusAilmentId,
  TypeChart,
  WeatherId,
} from '../types';

export interface NonStackingStatChangeResult {
  next: DetailedStatModifiers;
  buff: number;
  debuff: number;
  netValue: number;
  changed: boolean;
}

/**
 * Corebook 3.0 ITA pp. 78-79:
 * Buffs and debuffs from Moves/Items do NOT stack with themselves — only the highest
 * positive modifier (up to +3) and highest negative modifier (up to -3) are tracked,
 * and simultaneous buff + debuff partially cancel each other out.
 */
export function applyNonStackingStatChange(
  current: DetailedStatModifiers | undefined,
  stat: keyof StatModifiers,
  delta: number,
  fallbackNet = 0,
): NonStackingStatChangeResult {
  const existing = current?.[stat];
  const buff = existing ? existing.buff : Math.max(0, fallbackNet);
  const debuff = existing ? existing.debuff : Math.max(0, -fallbackNet);

  let nextBuff = buff;
  let nextDebuff = debuff;

  if (delta > 0) {
    nextBuff = Math.max(buff, Math.min(3, delta));
  } else if (delta < 0) {
    nextDebuff = Math.max(debuff, Math.min(3, -delta));
  }

  const netValue = nextBuff - nextDebuff;
  const changed = nextBuff !== buff || nextDebuff !== debuff;

  return {
    next: {
      ...(current ?? {}),
      [stat]: { buff: nextBuff, debuff: nextDebuff },
    },
    buff: nextBuff,
    debuff: nextDebuff,
    netValue,
    changed,
  };
}

export interface TypeEffectivenessResult {
  modifier: -2 | -1 | 0 | 1 | 2;
  immune: boolean;
  labelIt: string;
}

export function getTypeEffectiveness(
  moveType: PokemonType,
  defenderTypes: PokemonType[],
  typeChart: TypeChart,
  defenderAbilityId?: string,
): TypeEffectivenessResult {
  if (defenderAbilityId === 'lightning-rod' && moveType === 'Electric') {
    return {
      modifier: 0,
      immune: true,
      labelIt: 'Immune (Parafulmine)',
    };
  }

  let total = 0;
  for (const defType of defenderTypes) {
    const entry = typeChart[defType];
    if (!entry) continue;
    if (entry.immunities.includes(moveType)) {
      return {
        modifier: 0,
        immune: true,
        labelIt: 'Immune (0 danni)',
      };
    }
    if (entry.weaknesses.includes(moveType)) {
      total += 1;
    }
    if (entry.resistances.includes(moveType)) {
      total -= 1;
    }
  }

  const clamped = Math.max(-2, Math.min(2, total)) as -2 | -1 | 0 | 1 | 2;
  const labelMap: Record<-2 | -1 | 0 | 1 | 2, string> = {
    2: 'Estremamente Efficace (+2)',
    1: 'Super Efficace (+1)',
    0: 'Neutrale',
    [-1]: 'Non Molto Efficace (-1)',
    [-2]: 'Quasi Inefficace (-2)',
  };

  return {
    modifier: clamped,
    immune: false,
    labelIt: labelMap[clamped],
  };
}

const ATTRIBUTE_LABELS_IT: Record<AttributeOrTraitKey, string> = {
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

const SKILL_LABELS_IT: Record<SkillKey, string> = {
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
  throw: 'Lancio',
  medicine: 'Medicina',
  science: 'Scienza',
  lore: 'Storia',
  crafts: 'Artigianato',
  empathy: 'Empatia',
};

const PHYSICAL_KEYS: readonly string[] = [
  'strength',
  'dexterity',
  'vitality',
  'special',
  'insight',
];

const SOCIAL_KEYS: readonly string[] = [
  'tough',
  'cool',
  'beauty',
  'cute',
  'clever',
];

function getConfusionRemovedSuccesses(rank: PokemonInstance['rank']): number {
  const tier = RANK_CONFIGS[rank].tier;
  if (tier <= 3) return 1;
  if (tier <= 6) return 2;
  return 3;
}

function getConfusionPenaltyIfActive(pokemon: PokemonInstance): number {
  const confused = pokemon.statuses.some((s) => s.id === 'confusion');
  return confused ? getConfusionRemovedSuccesses(pokemon.rank) : 0;
}

function isPinchAbilityActive(
  pokemon: PokemonInstance,
  species: PokemonSpecies,
  moveType: PokemonType,
): boolean {
  const rankCfg = RANK_CONFIGS[pokemon.rank];
  const maxHp =
    species.baseHp +
    pokemon.attributes.vitality +
    (pokemon.isAlpha ? 2 : 0) +
    rankCfg.flatStatBonus;

  if (pokemon.currentHp > Math.floor(maxHp / 2)) return false;

  return (
    (pokemon.abilityId === 'overgrow' && moveType === 'Grass') ||
    (pokemon.abilityId === 'blaze' && moveType === 'Fire') ||
    (pokemon.abilityId === 'torrent' && moveType === 'Water')
  );
}

function isTypeImmuneToPainByAbility(
  pokemon: PokemonInstance,
  moveType: PokemonType,
): boolean {
  return (
    (pokemon.abilityId === 'overgrow' && moveType === 'Grass') ||
    (pokemon.abilityId === 'blaze' && moveType === 'Fire') ||
    (pokemon.abilityId === 'torrent' && moveType === 'Water')
  );
}

function getAttributeScore(
  pokemon: PokemonInstance,
  species: PokemonSpecies,
  attr: AttributeOrTraitKey,
  defenseMode: DefenseRuleMode,
  modifiers?: StatModifiers,
  weather?: WeatherId,
): number {
  if (attr === 'will') {
    return calculateDerivedStats(pokemon, species, defenseMode, modifiers)
      .maxWill;
  }
  if (PHYSICAL_KEYS.includes(attr)) {
    let val = getEffectivePhysicalAttribute(
      pokemon,
      attr as PhysicalAttributeKey,
      modifiers,
    );
    if (weather === 'sunny') {
      if (attr === 'dexterity' && pokemon.abilityId === 'chlorophyll') {
        val = Math.min(10, val + 2);
      }
      if (attr === 'special' && pokemon.abilityId === 'solar-power') {
        val = Math.min(10, val + 2);
      }
    }
    return val;
  }
  return pokemon.socialAttributes[attr as SocialAttributeKey];
}

export interface AccuracyInput {
  attacker: PokemonInstance;
  attackerSpecies: PokemonSpecies;
  move: MoveData;
  defender?: PokemonInstance;
  actionNumber: number;
  defenseMode: DefenseRuleMode;
  attackerModifiers?: StatModifiers;
  ignorePainWithWill?: boolean;
  ignoredPainSuccesses?: number;
  extraDice?: number;
  preferredAttribute?: AttributeOrTraitKey;
  preferredSkill?: SkillKey;
  weather?: WeatherId;
}

export interface AccuracyBreakdown {
  attributeKey: AttributeOrTraitKey;
  attributeValue: number;
  skillKey: SkillKey;
  skillValue: number;
  masterSkillBonus: number;
  extraDice: number;
  dicePool: number;
  requiredSuccesses: number;
  removedSuccesses: number;
  lowAccuracyPenalty: number;
  tangledFeetPenalty: number;
  painPenalty: number;
  confusionPenalty: number;
  accuracyDebuffPenalty: number;
  critThreshold: number;
  formulaText: string;
}

export interface AccuracyRollResult {
  breakdown: AccuracyBreakdown;
  diceRoll: DiceRollResult;
  netSuccesses: number;
  hit: boolean;
  isCriticalHit: boolean;
  isCriticalFailure: boolean;
  summaryText: string;
}

export function calculateAccuracyPool(input: AccuracyInput): AccuracyBreakdown {
  const {
    attacker,
    attackerSpecies,
    move,
    defender,
    actionNumber,
    defenseMode,
    attackerModifiers,
    ignorePainWithWill,
    ignoredPainSuccesses = 0,
    extraDice = 0,
    preferredAttribute,
    preferredSkill,
    weather,
  } = input;

  const attrCandidates = move.accuracyAttributes;
  let chosenAttr = attrCandidates[0];
  if (preferredAttribute && attrCandidates.includes(preferredAttribute)) {
    chosenAttr = preferredAttribute;
  } else {
    let bestScore = -1;
    for (const candidate of attrCandidates) {
      const score = getAttributeScore(
        attacker,
        attackerSpecies,
        candidate,
        defenseMode,
        attackerModifiers,
        weather,
      );
      if (score > bestScore) {
        bestScore = score;
        chosenAttr = candidate;
      }
    }
  }

  const attributeValue = getAttributeScore(
    attacker,
    attackerSpecies,
    chosenAttr,
    defenseMode,
    attackerModifiers,
    weather,
  );

  const skillCandidates = move.accuracySkills;
  let chosenSkill = skillCandidates[0];
  if (preferredSkill && skillCandidates.includes(preferredSkill)) {
    chosenSkill = preferredSkill;
  } else {
    let bestSkillScore = -1;
    for (const candidate of skillCandidates) {
      const score =
        attacker.skills[candidate as keyof typeof attacker.skills] ?? 0;
      if (score > bestSkillScore) {
        bestSkillScore = score;
        chosenSkill = candidate;
      }
    }
  }

  const skillValue =
    attacker.skills[chosenSkill as keyof typeof attacker.skills] ?? 0;

  const rankCfg = RANK_CONFIGS[attacker.rank];
  const masterSkillBonus = rankCfg.skillRollBonusDice;
  const accuracyPositiveBuff =
    (attackerModifiers?.accuracy ?? 0) > 0 ? attackerModifiers!.accuracy! : 0;
  const totalExtra = extraDice + accuracyPositiveBuff;

  const dicePool = Math.max(
    0,
    attributeValue + skillValue + masterSkillBonus + totalExtra,
  );
  const requiredSuccesses = Math.min(5, Math.max(1, actionNumber));

  const derived = calculateDerivedStats(
    attacker,
    attackerSpecies,
    defenseMode,
    attackerModifiers,
  );

  const lowAccuracyPenalty = move.lowAccuracy ?? 0;
  const tangledFeetPenalty =
    defender &&
    defender.abilityId === 'tangled-feet' &&
    defender.statuses.some((s) => s.id === 'confusion')
      ? 2
      : 0;

  const painIgnored =
    Boolean(ignorePainWithWill) ||
    chosenAttr === 'vitality' ||
    chosenAttr === 'will' ||
    isTypeImmuneToPainByAbility(attacker, move.type);

  const painPenalty = painIgnored
    ? 0
    : Math.max(0, derived.pain.penalty - Math.max(0, ignoredPainSuccesses));
  const confusionPenalty = getConfusionPenaltyIfActive(attacker);
  const accuracyDebuffPenalty =
    attacker.abilityId === 'keen-eye'
      ? 0
      : Math.max(0, -(attackerModifiers?.accuracy ?? 0));

  const removedSuccesses =
    lowAccuracyPenalty +
    tangledFeetPenalty +
    painPenalty +
    confusionPenalty +
    accuracyDebuffPenalty;

  const critThreshold = requiredSuccesses + (move.highCritical ? 2 : 3);

  const parts: string[] = [
    `${attributeValue} ${ATTRIBUTE_LABELS_IT[chosenAttr]}`,
    `${skillValue} ${SKILL_LABELS_IT[chosenSkill]}`,
  ];
  if (masterSkillBonus > 0) parts.push(`+${masterSkillBonus} Rango`);
  if (totalExtra !== 0) {
    parts.push(`${totalExtra > 0 ? '+' : ''}${totalExtra} Mod`);
  }

  let formulaText = `${parts.join(' + ')} = ${dicePool} d6 (Richiesti: ${requiredSuccesses})`;
  if (removedSuccesses > 0) {
    formulaText += ` [−${removedSuccesses} succ. penalità]`;
  }

  return {
    attributeKey: chosenAttr,
    attributeValue,
    skillKey: chosenSkill,
    skillValue,
    masterSkillBonus,
    extraDice: totalExtra,
    dicePool,
    requiredSuccesses,
    removedSuccesses,
    lowAccuracyPenalty,
    tangledFeetPenalty,
    painPenalty,
    confusionPenalty,
    accuracyDebuffPenalty,
    critThreshold,
    formulaText,
  };
}

export function rollAccuracy(
  input: AccuracyInput,
  rng: () => number = Math.random,
): AccuracyRollResult {
  const breakdown = calculateAccuracyPool(input);
  const diceRoll = rollDicePool(breakdown.dicePool, rng);
  const netSuccesses = Math.max(
    0,
    diceRoll.successes - breakdown.removedSuccesses,
  );
  const hit = netSuccesses >= breakdown.requiredSuccesses;
  const isCriticalHit = hit && netSuccesses >= breakdown.critThreshold;
  const isCriticalFailure =
    netSuccesses <= breakdown.requiredSuccesses - 3;

  const outcomeTag = isCriticalHit
    ? 'CRITICO!'
    : hit
      ? 'Colpisce!'
      : isCriticalFailure
        ? 'Fallimento Critico!'
        : 'Mancato';

  const summaryText = `${breakdown.formulaText} → ${diceRoll.successes} succ.${
    breakdown.removedSuccesses > 0
      ? ` − ${breakdown.removedSuccesses} = ${netSuccesses} netti`
      : ''
  } → ${outcomeTag}`;

  return {
    breakdown,
    diceRoll,
    netSuccesses,
    hit,
    isCriticalHit,
    isCriticalFailure,
    summaryText,
  };
}

export interface ReactionResult {
  allowed: boolean;
  blockedReason?: string;
  reactionType: 'evasion' | 'clash';
  dicePool: number;
  diceRoll: DiceRollResult;
  removedSuccesses: number;
  netSuccesses: number;
  neededSuccesses: number;
  succeeded: boolean;
  clashDamageToDefender: number;
  clashDamageToAttacker: number;
  summaryText: string;
}

export function resolveReaction(
  reactionType: 'evasion' | 'clash',
  defender: PokemonInstance,
  defenderSpecies: PokemonSpecies,
  attackerSpecies: PokemonSpecies,
  attackerNetSuccesses: number,
  incomingMove: MoveData,
  defenseMode: DefenseRuleMode,
  typeChart: TypeChart,
  options?: {
    clashMove?: MoveData;
    defenderModifiers?: StatModifiers;
    ignorePainWithWill?: boolean;
    ignoredPainSuccesses?: number;
  },
  rng: () => number = Math.random,
): ReactionResult {
  const usesSocial = SOCIAL_KEYS.includes(incomingMove.accuracyAttributes[0]);

  if (reactionType === 'evasion') {
    if (incomingMove.neverMiss) {
      return {
        allowed: false,
        blockedReason:
          'Questa mossa è Inevitabile (Non Sbaglia Mai): non può essere Schivata.',
        reactionType,
        dicePool: 0,
        diceRoll: { dice: [], successes: 0, diceCount: 0 },
        removedSuccesses: 0,
        netSuccesses: 0,
        neededSuccesses: attackerNetSuccesses,
        succeeded: false,
        clashDamageToDefender: 0,
        clashDamageToAttacker: 0,
        summaryText: 'Schivata non consentita (Mossa Inevitabile).',
      };
    }
    if (incomingMove.target === 'battlefield' || usesSocial) {
      return {
        allowed: false,
        blockedReason: 'Le mosse Sociali o di Campo non possono essere Schivate.',
        reactionType,
        dicePool: 0,
        diceRoll: { dice: [], successes: 0, diceCount: 0 },
        removedSuccesses: 0,
        netSuccesses: 0,
        neededSuccesses: attackerNetSuccesses,
        succeeded: false,
        clashDamageToDefender: 0,
        clashDamageToAttacker: 0,
        summaryText: 'Schivata non consentita.',
      };
    }
  } else {
    if (
      incomingMove.category === 'Support' ||
      incomingMove.target === 'battlefield' ||
      usesSocial
    ) {
      return {
        allowed: false,
        blockedReason:
          'Mosse di Supporto, Sociali o di Campo non possono essere Contrastate.',
        reactionType,
        dicePool: 0,
        diceRoll: { dice: [], successes: 0, diceCount: 0 },
        removedSuccesses: 0,
        netSuccesses: 0,
        neededSuccesses: attackerNetSuccesses,
        succeeded: false,
        clashDamageToDefender: 0,
        clashDamageToAttacker: 0,
        summaryText: 'Contrasto non consentito.',
      };
    }
  }

  const derived = calculateDerivedStats(
    defender,
    defenderSpecies,
    defenseMode,
    options?.defenderModifiers,
  );
  const rankCfg = RANK_CONFIGS[defender.rank];
  const clashMove = options?.clashMove;

  let dicePool = derived.evasionPool;
  let label = `${derived.effectiveDexterity} Destrezza + ${defender.skills.evasion ?? 0} Evasione`;

  if (reactionType === 'clash') {
    const isSpecial = clashMove?.category === 'Special';
    const clashAttrKey: PhysicalAttributeKey = isSpecial
      ? 'special'
      : 'strength';
    const attrVal = getEffectivePhysicalAttribute(
      defender,
      clashAttrKey,
      options?.defenderModifiers,
    );
    const skillVal = defender.skills.clash ?? 0;
    dicePool = attrVal + skillVal + rankCfg.skillRollBonusDice;
    label = `${attrVal} ${isSpecial ? 'Speciale' : 'Forza'} + ${skillVal} Contrasto`;
  }

  if (rankCfg.skillRollBonusDice > 0) {
    label += ` +${rankCfg.skillRollBonusDice} Rango`;
  }

  const painPenalty = options?.ignorePainWithWill
    ? 0
    : Math.max(
        0,
        derived.pain.penalty - Math.max(0, options?.ignoredPainSuccesses ?? 0),
      );
  const confusionPenalty = getConfusionPenaltyIfActive(defender);
  const removedSuccesses = painPenalty + confusionPenalty;

  const diceRoll = rollDicePool(dicePool, rng);
  const netSuccesses = Math.max(0, diceRoll.successes - removedSuccesses);
  const succeeded = netSuccesses >= attackerNetSuccesses;

  let clashDamageToDefender = 0;
  let clashDamageToAttacker = 0;

  if (reactionType === 'clash' && succeeded) {
    const incomingEff = getTypeEffectiveness(
      incomingMove.type,
      defenderSpecies.types,
      typeChart,
      defender.abilityId,
    );
    clashDamageToDefender = incomingEff.immune
      ? 0
      : Math.max(0, 1 + incomingEff.modifier);

    if (clashMove) {
      const outgoingEff = getTypeEffectiveness(
        clashMove.type,
        attackerSpecies.types,
        typeChart,
      );
      clashDamageToAttacker = outgoingEff.immune
        ? 0
        : Math.max(0, 1 + outgoingEff.modifier);
    } else {
      clashDamageToAttacker = 1;
    }
  }

  const summaryText =
    reactionType === 'evasion'
      ? `Schivata (${label} = ${dicePool} d6) → ${netSuccesses} netti vs ${attackerNetSuccesses} → ${
          succeeded ? 'Schivato! (0 danni)' : 'Schivata fallita!'
        }`
      : `Contrasto (${label} = ${dicePool} d6) → ${netSuccesses} netti vs ${attackerNetSuccesses} → ${
          succeeded
            ? `Riuscito! (Difensore ${clashDamageToDefender} danni, Attaccante ${clashDamageToAttacker} danni)`
            : 'Contrasto fallito!'
        }`;

  return {
    allowed: true,
    reactionType,
    dicePool,
    diceRoll,
    removedSuccesses,
    netSuccesses,
    neededSuccesses: attackerNetSuccesses,
    succeeded,
    clashDamageToDefender,
    clashDamageToAttacker,
    summaryText,
  };
}

export interface DamageInput {
  attacker: PokemonInstance;
  attackerSpecies: PokemonSpecies;
  defender: PokemonInstance;
  defenderSpecies: PokemonSpecies;
  move: MoveData;
  defenseMode: DefenseRuleMode;
  isCriticalHit?: boolean;
  attackerModifiers?: StatModifiers;
  defenderModifiers?: StatModifiers;
  ignorePainWithWill?: boolean;
  ignoredPainSuccesses?: number;
  holdBackHalf?: boolean;
  holdBackCritical?: boolean;
  forfeitAddedEffects?: boolean;
  shieldReduction?: number;
  extraDice?: number;
  weather?: WeatherId;
}

export interface DamageBreakdown {
  isSupport: boolean;
  immune: boolean;
  attackStatLabel: string;
  attackStatValue: number;
  movePower: number;
  stab: number;
  criticalBonus: number;
  abilityBonus: number;
  extraDice: number;
  targetDefenseLabel: string;
  targetDefenseValue: number;
  rawPool: number;
  finalDicePool: number;
  damagePainPenalty: number;
  typeEffectiveness: TypeEffectivenessResult;
  formulaText: string;
}

export interface ChanceEffectRoll {
  descriptionIt: string;
  status?: StatusAilmentId | 'flinch';
  statChange?: MoveStatChange;
  roll: ChanceRollResult;
}

export interface DamageRollResult {
  breakdown: DamageBreakdown;
  diceRoll: DiceRollResult;
  rolledSuccesses: number;
  baseDamage: number;
  typeModifierApplied: number;
  finalDamage: number;
  chanceResults: ChanceEffectRoll[];
  staticAbilityRoll?: ChanceRollResult;
  formulaSummaryText: string;
}

export function calculateDamagePool(
  input: DamageInput,
  typeChart: TypeChart,
): DamageBreakdown {
  const {
    attacker,
    attackerSpecies,
    defender,
    defenderSpecies,
    move,
    defenseMode,
    isCriticalHit = false,
    attackerModifiers,
    defenderModifiers,
    ignorePainWithWill = false,
    ignoredPainSuccesses = 0,
    holdBackCritical = false,
    extraDice = 0,
    weather,
  } = input;

  const typeEffectiveness = getTypeEffectiveness(
    move.type,
    defenderSpecies.types,
    typeChart,
    defender.abilityId,
  );

  if (move.category === 'Support') {
    return {
      isSupport: true,
      immune: false,
      attackStatLabel: '-',
      attackStatValue: 0,
      movePower: 0,
      stab: 0,
      criticalBonus: 0,
      abilityBonus: 0,
      extraDice: 0,
      targetDefenseLabel: '-',
      targetDefenseValue: 0,
      rawPool: 0,
      finalDicePool: 0,
      damagePainPenalty: 0,
      typeEffectiveness,
      formulaText: 'Mossa di Supporto (nessun tiro Danni)',
    };
  }

  const defenderDerived = calculateDerivedStats(
    defender,
    defenderSpecies,
    defenseMode,
    defenderModifiers,
  );

  const isSpecial = move.category === 'Special';
  const targetDefenseLabel = isSpecial ? 'Dif. Sp.' : 'Difesa';
  const targetDefenseValue = isSpecial
    ? defenderDerived.effectiveSpDefense
    : defenderDerived.effectiveDefense;

  if (typeEffectiveness.immune) {
    return {
      isSupport: false,
      immune: true,
      attackStatLabel: isSpecial ? 'Speciale' : 'Forza',
      attackStatValue: 0,
      movePower: move.power,
      stab: 0,
      criticalBonus: 0,
      abilityBonus: 0,
      extraDice: 0,
      targetDefenseLabel,
      targetDefenseValue,
      rawPool: 0,
      finalDicePool: 0,
      damagePainPenalty: 0,
      typeEffectiveness,
      formulaText: `${typeEffectiveness.labelIt} → 0 Danni`,
    };
  }

  let attackStatLabel = isSpecial ? 'Speciale' : 'Forza';
  let attackStatValue = getEffectivePhysicalAttribute(
    attacker,
    isSpecial ? 'special' : 'strength',
    attackerModifiers,
  );

  if (!isSpecial && move.damageAttributes?.includes('dexterity')) {
    const dexVal = getEffectivePhysicalAttribute(
      attacker,
      'dexterity',
      attackerModifiers,
    );
    if (dexVal > attackStatValue) {
      attackStatValue = dexVal;
      attackStatLabel = 'Destrezza';
    }
  }

  if (
    isSpecial &&
    weather === 'sunny' &&
    attacker.abilityId === 'solar-power'
  ) {
    attackStatValue = Math.min(10, attackStatValue + 2);
  }

  const stab = attackerSpecies.types.includes(move.type) ? 1 : 0;
  const criticalBonus = isCriticalHit && !holdBackCritical ? 2 : 0;
  const pinchActive = isPinchAbilityActive(
    attacker,
    attackerSpecies,
    move.type,
  );
  const abilityBonus = pinchActive ? 2 : 0;

  const rawPool =
    attackStatValue +
    move.power +
    stab +
    criticalBonus +
    abilityBonus +
    extraDice -
    targetDefenseValue;

  const finalDicePool = Math.max(1, rawPool);

  const attackerRankCfg = RANK_CONFIGS[attacker.rank];
  const attackerMaxHp =
    attackerSpecies.baseHp +
    attacker.attributes.vitality +
    (attacker.isAlpha ? 2 : 0) +
    attackerRankCfg.flatStatBonus;

  const attackerPain = getPainPenalization(
    attacker.currentHp,
    attackerMaxHp,
  ).penalty;

  const damagePainIgnored =
    ignorePainWithWill || isTypeImmuneToPainByAbility(attacker, move.type);

  const damagePainPenalty = damagePainIgnored
    ? 0
    : Math.max(0, attackerPain - Math.max(0, ignoredPainSuccesses));

  const terms: string[] = [
    `${attackStatValue} ${attackStatLabel}`,
    `${move.power} Mossa`,
  ];
  if (stab > 0) terms.push(`${stab} STAB`);
  if (criticalBonus > 0) terms.push(`${criticalBonus} Critico`);
  if (abilityBonus > 0) terms.push(`${abilityBonus} Abilità`);
  if (extraDice !== 0) {
    terms.push(`${extraDice > 0 ? '+' : ''}${extraDice} Mod`);
  }

  const formulaText = `${terms.join(' + ')} - ${targetDefenseValue} ${targetDefenseLabel} = ${finalDicePool} d6`;

  return {
    isSupport: false,
    immune: false,
    attackStatLabel,
    attackStatValue,
    movePower: move.power,
    stab,
    criticalBonus,
    abilityBonus,
    extraDice,
    targetDefenseLabel,
    targetDefenseValue,
    rawPool,
    finalDicePool,
    damagePainPenalty,
    typeEffectiveness,
    formulaText,
  };
}

export function rollDamage(
  input: DamageInput,
  typeChart: TypeChart,
  rng: () => number = Math.random,
): DamageRollResult {
  const breakdown = calculateDamagePool(input, typeChart);

  if (breakdown.isSupport || breakdown.immune) {
    return {
      breakdown,
      diceRoll: { dice: [], successes: 0, diceCount: 0 },
      rolledSuccesses: 0,
      baseDamage: 0,
      typeModifierApplied: 0,
      finalDamage: 0,
      chanceResults: [],
      formulaSummaryText: breakdown.formulaText,
    };
  }

  const diceRoll = rollDicePool(breakdown.finalDicePool, rng);
  const rolledSuccesses = Math.max(
    0,
    diceRoll.successes - breakdown.damagePainPenalty,
  );

  // Pokérole 3.0 Corebook p. 65:
  // If 0 successes are rolled, 1 base damage is still dealt.
  // Super-Effective bonus (+1 / +2) requires at least 1 rolled success!
  // Resistances (-1 / -2) always apply and can reduce damage down to 0.
  const baseDamage = Math.max(1, rolledSuccesses);
  const typeMod = breakdown.typeEffectiveness.modifier;
  let typeModifierApplied = 0;
  if (typeMod > 0) {
    typeModifierApplied = rolledSuccesses >= 1 ? typeMod : 0;
  } else if (typeMod < 0) {
    typeModifierApplied = typeMod;
  }

  let dmg = Math.max(0, baseDamage + typeModifierApplied);
  if (input.holdBackHalf) {
    dmg = Math.floor(dmg / 2);
  }
  if (input.shieldReduction && input.shieldReduction > 0) {
    dmg = Math.max(0, dmg - input.shieldReduction);
  }

  const chanceResults: ChanceEffectRoll[] = [];
  if (!input.forfeitAddedEffects && input.move.chanceEffects) {
    for (const effect of input.move.chanceEffects) {
      chanceResults.push({
        descriptionIt: effect.descriptionIt,
        status: effect.status,
        statChange: effect.statChange,
        roll: rollChanceDice(effect.dice, rng),
      });
    }
  }

  let staticAbilityRoll: ChanceRollResult | undefined;
  if (
    input.defender.abilityId === 'static' &&
    input.move.category === 'Physical' &&
    !input.move.isRanged
  ) {
    staticAbilityRoll = rollChanceDice(3, rng);
  }

  const parts: string[] = [
    `${breakdown.formulaText} → ${diceRoll.successes} ${
      diceRoll.successes === 1 ? 'successo' : 'successi'
    }`,
  ];
  if (breakdown.damagePainPenalty > 0) {
    parts.push(`(−${breakdown.damagePainPenalty} Dolore = ${rolledSuccesses})`);
  }
  if (rolledSuccesses === 0) {
    parts.push('(min 1 danno base)');
  }
  if (typeMod > 0 && rolledSuccesses === 0) {
    parts.push('(Super Efficace non applicato con 0 successi)');
  } else if (typeModifierApplied !== 0) {
    parts.push(
      `(${typeModifierApplied > 0 ? '+' : ''}${typeModifierApplied} ${
        breakdown.typeEffectiveness.labelIt
      })`,
    );
  }
  if (input.holdBackHalf) parts.push('(Trattenuto ½)');
  if (input.shieldReduction) parts.push(`(−${input.shieldReduction} Scudo)`);

  const formulaSummaryText = `${parts.join(' ')} = ${dmg} ${
    dmg === 1 ? 'Danno' : 'Danni'
  }`;

  return {
    breakdown,
    diceRoll,
    rolledSuccesses,
    baseDamage,
    typeModifierApplied,
    finalDamage: dmg,
    chanceResults,
    staticAbilityRoll,
    formulaSummaryText,
  };
}

export function applyDamageToPokemon(
  pokemon: PokemonInstance,
  species: PokemonSpecies,
  damage: number,
  defenseMode: DefenseRuleMode,
): {
  updatedPokemon: PokemonInstance;
  actualDamage: number;
  fainted: boolean;
} {
  const safeDamage = Math.max(0, Math.floor(damage));
  const nextHp = Math.max(0, pokemon.currentHp - safeDamage);
  const actualDamage = pokemon.currentHp - nextHp;

  const updatedPokemon: PokemonInstance = {
    ...pokemon,
    currentHp: nextHp,
  };

  const derived = calculateDerivedStats(updatedPokemon, species, defenseMode);
  return {
    updatedPokemon,
    actualDamage,
    fainted: derived.pain.fainted,
  };
}

export const STATUS_LABELS_IT: Record<StatusAilmentId, string> = {
  burn1: 'Bruciatura 1°',
  burn2: 'Bruciatura 2°',
  burn3: 'Bruciatura 3°',
  paralysis: 'Paralisi',
  poison: 'Avvelenamento',
  badlyPoisoned: 'Intossicazione',
  sleep: 'Sonno',
  confusion: 'Confusione',
  frozen: 'Congelamento',
};

export function isImmuneToStatus(
  species: PokemonSpecies,
  statusId: StatusAilmentId,
): boolean {
  if (
    (statusId === 'burn1' || statusId === 'burn2' || statusId === 'burn3') &&
    species.types.includes('Fire')
  ) {
    return true;
  }
  if (statusId === 'paralysis' && species.types.includes('Electric')) {
    return true;
  }
  if (
    (statusId === 'poison' || statusId === 'badlyPoisoned') &&
    (species.types.includes('Poison') || species.types.includes('Steel'))
  ) {
    return true;
  }
  if (statusId === 'frozen' && species.types.includes('Ice')) {
    return true;
  }
  return false;
}

function getInflictionDamage(statusId: StatusAilmentId): number {
  switch (statusId) {
    case 'burn1':
      return 1;
    case 'burn2':
      return 2;
    case 'burn3':
      return 3;
    case 'poison':
    case 'badlyPoisoned':
      return 2;
    default:
      return 0;
  }
}

export interface InflictStatusResult {
  updatedPokemon: PokemonInstance;
  appliedId: StatusAilmentId | null;
  immediateDamage: number;
  blockedReason?: string;
}

export function inflictStatus(
  pokemon: PokemonInstance,
  species: PokemonSpecies,
  statusId: StatusAilmentId,
): InflictStatusResult {
  if (isImmuneToStatus(species, statusId)) {
    return {
      updatedPokemon: pokemon,
      appliedId: null,
      immediateDamage: 0,
      blockedReason: `${pokemon.nickname} è immune a ${STATUS_LABELS_IT[statusId]} per il proprio Tipo.`,
    };
  }

  let nextStatuses: ActiveStatus[] = [...pokemon.statuses];
  let targetId = statusId;

  const hasBurn1 = nextStatuses.some((s) => s.id === 'burn1');
  const hasBurn2 = nextStatuses.some((s) => s.id === 'burn2');
  const hasBurn3 = nextStatuses.some((s) => s.id === 'burn3');

  if (statusId === 'burn1' || statusId === 'burn2' || statusId === 'burn3') {
    if (hasBurn3) {
      targetId = 'burn3';
    } else if (hasBurn2) {
      targetId = 'burn3';
    } else if (hasBurn1 && statusId === 'burn1') {
      targetId = 'burn2';
    } else if (hasBurn1 && statusId === 'burn2') {
      targetId = 'burn3';
    }
    nextStatuses = nextStatuses.filter(
      (s) => s.id !== 'burn1' && s.id !== 'burn2' && s.id !== 'burn3',
    );
    nextStatuses.push({ id: targetId, roundsElapsed: 0, treatmentSuccesses: 0 });
  } else if (statusId === 'poison' || statusId === 'badlyPoisoned') {
    const hasPoison = nextStatuses.some((s) => s.id === 'poison');
    const hasBadly = nextStatuses.some((s) => s.id === 'badlyPoisoned');
    if (hasPoison || hasBadly) {
      targetId = 'badlyPoisoned';
    }
    nextStatuses = nextStatuses.filter(
      (s) => s.id !== 'poison' && s.id !== 'badlyPoisoned',
    );
    nextStatuses.push({ id: targetId, roundsElapsed: 0, treatmentSuccesses: 0 });
  } else if (!nextStatuses.some((s) => s.id === statusId)) {
    nextStatuses.push({ id: statusId, roundsElapsed: 0, treatmentSuccesses: 0 });
  }

  const immediateDamage = getInflictionDamage(targetId);
  const nextHp = Math.max(0, pokemon.currentHp - immediateDamage);

  return {
    updatedPokemon: {
      ...pokemon,
      currentHp: nextHp,
      statuses: nextStatuses,
    },
    appliedId: targetId,
    immediateDamage,
  };
}

export function processEndOfRoundStatuses(pokemon: PokemonInstance): {
  updatedPokemon: PokemonInstance;
  totalDamage: number;
  events: string[];
} {
  let totalDamage = 0;
  const events: string[] = [];

  const updatedStatuses = pokemon.statuses.map((status) => {
    let tickDamage = 0;
    switch (status.id) {
      case 'burn1':
        tickDamage = 1;
        break;
      case 'burn2':
        tickDamage = 2;
        break;
      case 'burn3':
        tickDamage = 3 + status.roundsElapsed;
        break;
      case 'poison':
        tickDamage = 2;
        break;
      case 'badlyPoisoned':
        tickDamage = 2 + status.roundsElapsed;
        break;
      default:
        tickDamage = 0;
    }

    if (tickDamage > 0) {
      totalDamage += tickDamage;
      events.push(
        `${pokemon.nickname} subisce ${tickDamage} ${
          tickDamage === 1 ? 'danno' : 'danni'
        } da ${STATUS_LABELS_IT[status.id]}.`,
      );
    }

    return {
      ...status,
      roundsElapsed: status.roundsElapsed + 1,
    };
  });

  const nextHp = Math.max(0, pokemon.currentHp - totalDamage);
  return {
    updatedPokemon: {
      ...pokemon,
      currentHp: nextHp,
      statuses: updatedStatuses,
    },
    totalDamage,
    events,
  };
}

export function rollStatusRecovery(
  pokemon: PokemonInstance,
  statusId: StatusAilmentId,
  rng: () => number = Math.random,
): {
  updatedPokemon: PokemonInstance;
  roll: DiceRollResult;
  cured: boolean;
  messageIt: string;
} {
  const rankCfg = RANK_CONFIGS[pokemon.rank];
  const existing = pokemon.statuses.find((s) => s.id === statusId);
  if (!existing) {
    return {
      updatedPokemon: pokemon,
      roll: { dice: [], successes: 0, diceCount: 0 },
      cured: false,
      messageIt: 'Stato non presente.',
    };
  }

  if (statusId === 'burn1' || statusId === 'burn2' || statusId === 'burn3') {
    const required = statusId === 'burn1' ? 4 : statusId === 'burn2' ? 6 : 8;
    const dex = getEffectivePhysicalAttribute(pokemon, 'dexterity');
    const pool = dex + (pokemon.skills.athletic ?? 0) + rankCfg.skillRollBonusDice;
    const roll = rollDicePool(pool, rng);
    const totalSuccesses = existing.treatmentSuccesses + roll.successes;
    const cured = totalSuccesses >= required;
    const updatedStatuses = cured
      ? pokemon.statuses.filter((s) => s.id !== statusId)
      : pokemon.statuses.map((s) =>
          s.id === statusId ? { ...s, treatmentSuccesses: totalSuccesses } : s,
        );

    return {
      updatedPokemon: { ...pokemon, statuses: updatedStatuses },
      roll,
      cured,
      messageIt: cured
        ? `${pokemon.nickname} ha spento ${STATUS_LABELS_IT[statusId]} (${totalSuccesses}/${required})!`
        : `Tiro Destrezza + Atletica (${pool} d6): +${roll.successes} succ. (totale ${totalSuccesses}/${required}).`,
    };
  }

  if (statusId === 'sleep') {
    const pool = pokemon.attributes.insight + rankCfg.skillRollBonusDice;
    const roll = rollDicePool(pool, rng);
    const totalSuccesses = existing.treatmentSuccesses + roll.successes;
    const cured = totalSuccesses >= 5;
    const updatedStatuses = cured
      ? pokemon.statuses.filter((s) => s.id !== 'sleep')
      : pokemon.statuses.map((s) =>
          s.id === 'sleep' ? { ...s, treatmentSuccesses: totalSuccesses } : s,
        );

    return {
      updatedPokemon: { ...pokemon, statuses: updatedStatuses },
      roll,
      cured,
      messageIt: cured
        ? `${pokemon.nickname} si è svegliato (${totalSuccesses}/5)!`
        : `Tiro Percezione (${pool} d6): +${roll.successes} succ. per svegliarsi (${totalSuccesses}/5).`,
    };
  }

  if (statusId === 'confusion') {
    const pool = pokemon.attributes.insight + rankCfg.skillRollBonusDice;
    const roll = rollDicePool(pool, rng);
    const penalty = getConfusionRemovedSuccesses(pokemon.rank);
    const net = Math.max(0, roll.successes - penalty);
    const actsNormally = net >= 2;

    return {
      updatedPokemon: pokemon,
      roll,
      cured: false,
      messageIt: actsNormally
        ? `${pokemon.nickname} supera la Confusione per questo Round (${net} netti ≥ 2)!`
        : `${pokemon.nickname} resta confuso questo Round (${net} netti < 2).`,
    };
  }

  return {
    updatedPokemon: pokemon,
    roll: { dice: [], successes: 0, diceCount: 0 },
    cured: false,
    messageIt: `${STATUS_LABELS_IT[statusId]} richiede cure o oggetti dedicati.`,
  };
}
