import { rollDicePool } from './dice';
import { adjustInventory, getInventoryCount } from './items';
import { generateWildPokemon, parseEvolutionInfo } from './leveling';
import type {
  DefenseRuleMode,
  MoveData,
  PokemonInstance,
  PokemonSpecies,
  PokemonType,
  RankId,
  Trainer,
} from '../types';

// ---------------------------------------------------------------------------
// 8 Habitat Ufficiali (Corebook 3.0 ITA p. 610)
// ---------------------------------------------------------------------------

export type HabitatId =
  | 'urban'
  | 'plains'
  | 'forest'
  | 'water'
  | 'mountain'
  | 'desert'
  | 'volcano'
  | 'arctic';

export interface HabitatConfig {
  id: HabitatId;
  nameIt: string;
  descriptionIt: string;
  types: PokemonType[];
}

export const HABITAT_CONFIGS: Record<HabitatId, HabitatConfig> = {
  urban: {
    id: 'urban',
    nameIt: 'Città / Centri Urbani',
    descriptionIt: 'Vicoli, parchi cittadini, centrali elettriche e fabbriche.',
    types: ['Normal', 'Electric', 'Steel', 'Poison', 'Psychic', 'Ghost', 'Fairy'],
  },
  plains: {
    id: 'plains',
    nameIt: 'Pianure / Praterie',
    descriptionIt: 'Distese erbose aperte, percorsi battuti e fattorie.',
    types: ['Normal', 'Grass', 'Flying', 'Electric', 'Fight', 'Fairy'],
  },
  forest: {
    id: 'forest',
    nameIt: 'Foreste / Giungle',
    descriptionIt: 'Boschi fitti, alberi secolari e sottobosco umido.',
    types: ['Grass', 'Bug', 'Poison', 'Flying', 'Dark', 'Fairy'],
  },
  water: {
    id: 'water',
    nameIt: 'Laghi / Fiumi / Mare',
    descriptionIt: 'Coste, fondali, paludi e corsi d’acqua.',
    types: ['Water', 'Ice', 'Dragon', 'Electric', 'Poison'],
  },
  mountain: {
    id: 'mountain',
    nameIt: 'Grotte / Montagne',
    descriptionIt: 'Caverne buie, pareti rocciose e vette alpine.',
    types: ['Rock', 'Ground', 'Steel', 'Fight', 'Dark', 'Flying', 'Dragon'],
  },
  desert: {
    id: 'desert',
    nameIt: 'Deserti / Dune',
    descriptionIt: 'Distese aride, oasi e canyon sabbiosi.',
    types: ['Ground', 'Rock', 'Fire', 'Dark', 'Bug'],
  },
  volcano: {
    id: 'volcano',
    nameIt: 'Vulcani / Zone Laviche',
    descriptionIt: 'Crateri attivi, sorgenti termali e colate magmatiche.',
    types: ['Fire', 'Rock', 'Ground', 'Dragon', 'Steel'],
  },
  arctic: {
    id: 'arctic',
    nameIt: 'Regioni Artiche / Ghiacciai',
    descriptionIt: 'Tundre innevate, ghiacciai perenni e picchi gelidi.',
    types: ['Ice', 'Water', 'Steel', 'Psychic', 'Ghost'],
  },
};

export function pickSpeciesForHabitat(
  habitatId: HabitatId,
  pokedex: PokemonSpecies[],
  rng: () => number = Math.random,
): PokemonSpecies {
  const cfg = HABITAT_CONFIGS[habitatId];
  const matching = pokedex.filter((sp) =>
    sp.types.some((t) => cfg.types.includes(t)),
  );
  const pool = matching.length > 0 ? matching : pokedex;
  const idx = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
  return pool[idx];
}

export function generateHabitatEncounter(
  habitatId: HabitatId,
  rank: RankId,
  pokedex: PokemonSpecies[],
  movesMap: Record<string, MoveData>,
  defenseMode: DefenseRuleMode = 'videogame',
  rng: () => number = Math.random,
): { habitat: HabitatConfig; species: PokemonSpecies; pokemon: PokemonInstance } {
  const habitat = HABITAT_CONFIGS[habitatId];
  const species = pickSpeciesForHabitat(habitatId, pokedex, rng);
  const pokemon = generateWildPokemon(species, rank, movesMap, {
    defenseMode,
    nickname: `${species.name} (${habitat.nameIt.split(' ')[0]})`,
  });
  return { habitat, species, pokemon };
}

// ---------------------------------------------------------------------------
// Generatore Orde (2–5 Pokémon)
// ---------------------------------------------------------------------------

export function generateHordeEncounter(
  species: PokemonSpecies,
  rank: RankId,
  count: number,
  movesMap: Record<string, MoveData>,
  defenseMode: DefenseRuleMode = 'videogame',
): PokemonInstance[] {
  const safeCount = Math.max(2, Math.min(5, Math.floor(count)));
  const horde: PokemonInstance[] = [];
  for (let i = 1; i <= safeCount; i++) {
    const member = generateWildPokemon(species, rank, movesMap, {
      defenseMode,
      nickname: `${species.name} #${i}`,
    });
    horde.push({
      ...member,
      instanceId: `horde-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
    });
  }
  return horde;
}

// ---------------------------------------------------------------------------
// Tiri Segreti del Master
// ---------------------------------------------------------------------------

export interface SecretRollEntry {
  id: string;
  timestamp: string;
  label: string;
  dicePool: number;
  dice: number[];
  successes: number;
  revealed: boolean;
}

export function createSecretMasterRoll(
  label: string,
  dicePool: number,
  rng: () => number = Math.random,
): SecretRollEntry {
  const safePool = Math.max(1, Math.min(20, Math.floor(dicePool)));
  const roll = rollDicePool(safePool, rng);
  return {
    id: `sec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toLocaleTimeString('it-IT', {
      hour: '2-digit',
      minute: '2-digit',
    }),
    label: label.trim() || 'Tiro Segreto Master',
    dicePool: safePool,
    dice: roll.dice,
    successes: roll.successes,
    revealed: false,
  };
}

// ---------------------------------------------------------------------------
// Scambio Oggetti & Pokémon tra Partecipanti (con Trigger Evoluzione da Scambio)
// ---------------------------------------------------------------------------

export function executeItemTrade(
  fromTrainer: Trainer,
  toTrainer: Trainer,
  itemId: string,
  quantity = 1,
): {
  ok: boolean;
  errorIt?: string;
  updatedFrom: Trainer;
  updatedTo: Trainer;
} {
  const safeQty = Math.max(1, Math.floor(quantity));
  const owned = getInventoryCount(fromTrainer, itemId);
  if (owned < safeQty) {
    return {
      ok: false,
      errorIt: `Quantità insufficiente nello Zaino (posseduti: ${owned}).`,
      updatedFrom: fromTrainer,
      updatedTo: toTrainer,
    };
  }
  return {
    ok: true,
    updatedFrom: adjustInventory(fromTrainer, itemId, -safeQty),
    updatedTo: adjustInventory(toTrainer, itemId, safeQty),
  };
}

export interface PokemonTradeResult {
  ok: boolean;
  errorIt?: string;
  updatedTeamA: PokemonInstance[];
  updatedTeamB: PokemonInstance[];
  tradeEvolutionTriggers: Array<{
    recipient: 'A' | 'B';
    pokemon: PokemonInstance;
    speciesName: string;
  }>;
}

export function executePokemonSwap(
  teamA: PokemonInstance[],
  pokemonAId: string,
  teamB: PokemonInstance[],
  pokemonBId: string,
  speciesMap: Record<string, PokemonSpecies>,
): PokemonTradeResult {
  const idxA = teamA.findIndex((p) => p.instanceId === pokemonAId);
  const idxB = teamB.findIndex((p) => p.instanceId === pokemonBId);
  if (idxA < 0 || idxB < 0) {
    return {
      ok: false,
      errorIt: 'Seleziona un Pokémon valido per entrambi i partecipanti.',
      updatedTeamA: teamA,
      updatedTeamB: teamB,
      tradeEvolutionTriggers: [],
    };
  }

  const pkmnA = teamA[idxA];
  const pkmnB = teamB[idxB];
  const updatedTeamA = [...teamA];
  const updatedTeamB = [...teamB];
  updatedTeamA[idxA] = pkmnB;
  updatedTeamB[idxB] = pkmnA;

  const tradeEvolutionTriggers: PokemonTradeResult['tradeEvolutionTriggers'] = [];
  const spB = speciesMap[pkmnB.speciesId];
  if (spB && parseEvolutionInfo(spB).requiresTrade) {
    tradeEvolutionTriggers.push({
      recipient: 'A',
      pokemon: pkmnB,
      speciesName: spB.name,
    });
  }
  const spA = speciesMap[pkmnA.speciesId];
  if (spA && parseEvolutionInfo(spA).requiresTrade) {
    tradeEvolutionTriggers.push({
      recipient: 'B',
      pokemon: pkmnA,
      speciesName: spA.name,
    });
  }

  return {
    ok: true,
    updatedTeamA,
    updatedTeamB,
    tradeEvolutionTriggers,
  };
}
