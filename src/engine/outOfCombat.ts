import { rollDicePool, type DiceRollResult } from './dice';
import { adjustInventory, getInventoryCount } from './items';
import { getLearnableMovesForRank } from './leveling';
import { RANK_CONFIGS, calculateDerivedStats } from './ranks';
import { MAX_MEGA_KEYSTONE_CHARGES } from './transformations';
import { calculateTrainerDerivedStats, normalizeTrainer } from './trainer';
import type {
  DefenseRuleMode,
  ItemData,
  PhysicalAttributeKey,
  PokemonInstance,
  PokemonSkillKey,
  PokemonSpecies,
  Trainer,
} from '../types';

// ---------------------------------------------------------------------------
// Sessione di Allenamento (Corebook 3.0 ITA p. 113)
// ---------------------------------------------------------------------------

export interface TrainingSessionResult {
  dicePool: number;
  roll: DiceRollResult;
  succeeded: boolean;
  tpGained: number;
  happinessDelta: number;
  loyaltyDelta: number;
  updatedPokemon: PokemonInstance;
  summaryText: string;
}

export function runTrainingSession(
  pokemon: PokemonInstance,
  attribute: PhysicalAttributeKey,
  skill: PokemonSkillKey,
  difficulty = 2,
  rng: () => number = Math.random,
): TrainingSessionResult {
  const rankCfg = RANK_CONFIGS[pokemon.rank];
  const dicePool = Math.max(
    1,
    (pokemon.attributes[attribute] ?? 1) +
      (pokemon.skills[skill] ?? 0) +
      rankCfg.skillRollBonusDice,
  );
  const roll = rollDicePool(dicePool, rng);
  const succeeded = roll.successes >= difficulty;
  const critical = roll.successes >= difficulty + 2;
  const tpGained = critical ? 3 : succeeded ? 2 : 1;
  const happinessDelta = succeeded ? 1 : 0;
  const loyaltyDelta = critical ? 1 : 0;

  const updatedPokemon: PokemonInstance = {
    ...pokemon,
    trainingPoints: pokemon.trainingPoints + tpGained,
    happiness: Math.min(5, pokemon.happiness + happinessDelta),
    loyalty: Math.min(5, pokemon.loyalty + loyaltyDelta),
  };

  return {
    dicePool,
    roll,
    succeeded,
    tpGained,
    happinessDelta,
    loyaltyDelta,
    updatedPokemon,
    summaryText: `🏋️ Allenamento di ${pokemon.nickname} (${dicePool} d6 vs diff. ${difficulty} → ${roll.successes} succ.): +${tpGained} PA${
      happinessDelta > 0 ? ', +1 Felicità' : ''
    }${loyaltyDelta > 0 ? ', +1 Lealtà' : ''}!`,
  };
}

// ---------------------------------------------------------------------------
// Riposo / Accampamento (Corebook 3.0 ITA pp. 110-112)
// ---------------------------------------------------------------------------

export interface CampRestResult {
  updatedTrainer: Trainer;
  updatedTeam: PokemonInstance[];
  foodConsumed: number;
  summaryText: string;
}

export function runCampRest(
  trainerInput: Trainer,
  team: PokemonInstance[],
  speciesMap: Record<string, PokemonSpecies>,
  defenseMode: DefenseRuleMode,
  consumeFood = true,
): CampRestResult {
  let trainer = normalizeTrainer(trainerInput);
  const trDerived = calculateTrainerDerivedStats(trainer, defenseMode);

  let foodConsumed = 0;
  const availableFood = getInventoryCount(trainer, 'cibo-pokemon');
  if (consumeFood && availableFood > 0 && team.length > 0) {
    foodConsumed = Math.min(availableFood, team.length);
    trainer = adjustInventory(trainer, 'cibo-pokemon', -foodConsumed);
  }

  const updatedTrainer: Trainer = {
    ...trainer,
    currentHp: trDerived.maxHp,
    currentWill: trDerived.maxWill,
    statuses: [],
    megaCharges: MAX_MEGA_KEYSTONE_CHARGES,
  };

  const updatedTeam = team.map((p, idx) => {
    const sp = speciesMap[p.speciesId];
    if (!sp) return p;
    const d = calculateDerivedStats(p, sp, defenseMode);
    const wasFed = !consumeFood || idx < foodConsumed;
    return {
      ...p,
      currentHp: d.maxHp,
      currentWill: d.maxWill,
      statuses: [],
      lethalDamage: Math.max(0, (p.lethalDamage ?? 0) - 2),
      happiness: wasFed ? Math.min(5, p.happiness + 1) : p.happiness,
    };
  });

  return {
    updatedTrainer,
    updatedTeam,
    foodConsumed,
    summaryText: `⛺ Riposo / Accampamento completato: PS, PV e Cariche Mega (10/10) ripristinati${
      consumeFood
        ? ` (${foodConsumed}/${team.length} razioni Cibo Pokémon consumate).`
        : ' (senza consumo razioni).'
    }`,
  };
}

// ---------------------------------------------------------------------------
// Pensione Pokémon (Corebook 3.0 ITA p. 117)
// ---------------------------------------------------------------------------

export interface DaycareStayResult {
  days: number;
  dailyRolls: number[];
  tpGained: number;
  happinessDelta: number;
  loyaltyDelta: number;
  updatedPokemon: PokemonInstance;
  summaryText: string;
}

export function runDaycareStay(
  pokemon: PokemonInstance,
  days: number,
  rng: () => number = Math.random,
): DaycareStayResult {
  const safeDays = Math.max(1, Math.min(30, Math.floor(days)));
  const dailyRolls: number[] = [];
  let tpGained = 0;
  for (let i = 0; i < safeDays; i++) {
    const d6 = Math.floor(rng() * 6) + 1;
    dailyRolls.push(d6);
    tpGained += d6;
  }
  const happinessDelta = 1;
  const loyaltyDelta = safeDays >= 5 ? -1 : 0;

  const updatedPokemon: PokemonInstance = {
    ...pokemon,
    trainingPoints: pokemon.trainingPoints + tpGained,
    happiness: Math.min(5, pokemon.happiness + happinessDelta),
    loyalty: Math.max(0, pokemon.loyalty + loyaltyDelta),
  };

  return {
    days: safeDays,
    dailyRolls,
    tpGained,
    happinessDelta,
    loyaltyDelta,
    updatedPokemon,
    summaryText: `🏡 Pensione (${safeDays} ${safeDays === 1 ? 'giorno' : 'giorni'}): ${pokemon.nickname} guadagna +${tpGained} PA (${dailyRolls.join('+')}), +1 Felicità${
      loyaltyDelta < 0 ? ', −1 Lealtà (assenza prolungata)' : ''
    }.`,
  };
}

// ---------------------------------------------------------------------------
// Mosse Avanzate: Ricorda Mossa (PA), Insegnamosse (Tutor), MT/DT dallo Zaino
// ---------------------------------------------------------------------------

export function getMaxKnownMoves(pokemon: PokemonInstance): number {
  return Math.max(4, pokemon.attributes.insight + 3);
}

export function rememberMoveWithTp(
  pokemon: PokemonInstance,
  species: PokemonSpecies,
  moveId: string,
  tpCost = 1,
): { ok: boolean; errorIt?: string; updatedPokemon: PokemonInstance } {
  const maxMoves = getMaxKnownMoves(pokemon);
  if (pokemon.knownMoveIds.includes(moveId)) {
    return {
      ok: false,
      errorIt: 'Il Pokémon conosce già questa mossa.',
      updatedPokemon: pokemon,
    };
  }
  if (pokemon.knownMoveIds.length >= maxMoves) {
    return {
      ok: false,
      errorIt: `Limite mosse raggiunto (${maxMoves} = Percezione + 3). Dimentica prima una mossa.`,
      updatedPokemon: pokemon,
    };
  }
  const learnable = getLearnableMovesForRank(species, pokemon.rank);
  if (!learnable.includes(moveId)) {
    return {
      ok: false,
      errorIt: 'Mossa non presente nel Learnset del Rango attuale.',
      updatedPokemon: pokemon,
    };
  }
  if (pokemon.trainingPoints < tpCost) {
    return {
      ok: false,
      errorIt: `PA insufficienti (servono ${tpCost} PA).`,
      updatedPokemon: pokemon,
    };
  }
  return {
    ok: true,
    updatedPokemon: {
      ...pokemon,
      trainingPoints: pokemon.trainingPoints - tpCost,
      knownMoveIds: [...pokemon.knownMoveIds, moveId],
    },
  };
}

export function teachMoveViaTutor(
  pokemon: PokemonInstance,
  moveId: string,
  tpCost = 3,
): { ok: boolean; errorIt?: string; updatedPokemon: PokemonInstance } {
  const maxMoves = getMaxKnownMoves(pokemon);
  if (pokemon.knownMoveIds.includes(moveId)) {
    return {
      ok: false,
      errorIt: 'Il Pokémon conosce già questa mossa.',
      updatedPokemon: pokemon,
    };
  }
  if (pokemon.knownMoveIds.length >= maxMoves) {
    return {
      ok: false,
      errorIt: `Limite mosse raggiunto (${maxMoves} = Percezione + 3). Dimentica prima una mossa.`,
      updatedPokemon: pokemon,
    };
  }
  if (pokemon.trainingPoints < tpCost) {
    return {
      ok: false,
      errorIt: `PA insufficienti per l'Insegnamosse (servono ${tpCost} PA).`,
      updatedPokemon: pokemon,
    };
  }
  return {
    ok: true,
    updatedPokemon: {
      ...pokemon,
      trainingPoints: pokemon.trainingPoints - tpCost,
      knownMoveIds: [...pokemon.knownMoveIds, moveId],
    },
  };
}

export function applyTmItemToPokemon(
  trainerInput: Trainer,
  pokemon: PokemonInstance,
  item: ItemData,
): {
  ok: boolean;
  errorIt?: string;
  updatedTrainer: Trainer;
  updatedPokemon: PokemonInstance;
  summaryIt?: string;
} {
  const trainer = normalizeTrainer(trainerInput);
  if (item.category !== 'tm' || !item.teachMoveId) {
    return {
      ok: false,
      errorIt: 'Questo oggetto non è una MT/DT valida.',
      updatedTrainer: trainer,
      updatedPokemon: pokemon,
    };
  }
  if (getInventoryCount(trainer, item.id) <= 0) {
    return {
      ok: false,
      errorIt: `Non possiedi ${item.nameIt} nello Zaino.`,
      updatedTrainer: trainer,
      updatedPokemon: pokemon,
    };
  }
  const maxMoves = getMaxKnownMoves(pokemon);
  if (pokemon.knownMoveIds.includes(item.teachMoveId)) {
    return {
      ok: false,
      errorIt: `${pokemon.nickname} conosce già questa mossa.`,
      updatedTrainer: trainer,
      updatedPokemon: pokemon,
    };
  }
  if (pokemon.knownMoveIds.length >= maxMoves) {
    return {
      ok: false,
      errorIt: `Limite mosse raggiunto (${maxMoves} = Percezione + 3). Dimentica prima una mossa.`,
      updatedTrainer: trainer,
      updatedPokemon: pokemon,
    };
  }
  return {
    ok: true,
    updatedTrainer: adjustInventory(trainer, item.id, -1),
    updatedPokemon: {
      ...pokemon,
      knownMoveIds: [...pokemon.knownMoveIds, item.teachMoveId],
    },
    summaryIt: `${pokemon.nickname} impara la mossa da ${item.nameIt}!`,
  };
}
