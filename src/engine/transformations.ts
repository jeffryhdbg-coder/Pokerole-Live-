import { rollChanceDice, type ChanceRollResult } from './dice';
import { calculateDerivedStats } from './ranks';
import type {
  ActiveTransformation,
  DefenseRuleMode,
  MoveCategory,
  PokemonInstance,
  PokemonSpecies,
  PokemonType,
  RankId,
  Trainer,
  TransformationKind,
} from '../types';

export const TRANSFORMATION_LABELS_IT: Record<TransformationKind, string> = {
  none: 'Nessuna Trasformazione',
  mega: 'Megaevoluzione',
  dynamax: 'Dynamax',
  gigamax: 'Gigamax',
  terastallize: 'Teracristallizzazione',
};

export const MAX_MEGA_KEYSTONE_CHARGES = 10;
export const DYNAMAX_DURATION_ROUNDS = 3;
export const DYNAMAX_DAMAGE_BONUS_DICE = 2;
export const Z_MOVE_DAMAGE_BONUS_DICE = 3;
export const MEGA_ATTACK_BONUS = 2;
export const MEGA_DEFENSE_BONUS = 1;

export function createEmptyTransformation(): ActiveTransformation {
  return { kind: 'none', zMoveUsed: false, synchroUsed: false };
}

// ---------------------------------------------------------------------------
// Morfosintonia (Corebook 3.0 ITA pp. 614-615)
// ---------------------------------------------------------------------------

export interface MorphosynchroInfo {
  level: 0 | 1 | 2 | 3 | 4;
  titleIt: string;
  bondTotal: number;
  benefitsIt: string[];
}

export function getMorphosynchroInfo(pokemon: PokemonInstance): MorphosynchroInfo {
  const h = Math.max(0, Math.min(5, pokemon.happiness));
  const l = Math.max(0, Math.min(5, pokemon.loyalty));
  const bondTotal = h + l;

  if (h >= 5 && l >= 5) {
    return {
      level: 4,
      titleIt: 'Livello 4 — Sintonia Totale (Legame Massimo)',
      bondTotal,
      benefitsIt: [
        'Ritira tutti i dadi di un tiro e tieni il migliore',
        '5 Dadi Opportunità per liberarsi da un Problema di Stato',
        'Resiste a un colpo KO con 1 PS (1 volta per lotta)',
        '+PA bonus pari al Rango Allenatore',
      ],
    };
  }
  if (h >= 4 && l >= 4) {
    return {
      level: 3,
      titleIt: 'Livello 3 — Legame Profondo',
      bondTotal,
      benefitsIt: [
        'Ritira tutti i dadi di un tiro e tieni il migliore',
        '5 Dadi Opportunità per liberarsi da un Problema di Stato',
        'Contrasto riuscito applica l’intero danno accumulato',
      ],
    };
  }
  if (h >= 3 && l >= 3) {
    return {
      level: 2,
      titleIt: 'Livello 2 — Fiducia Reciproca',
      bondTotal,
      benefitsIt: [
        '5 Dadi Opportunità per liberarsi da un Problema di Stato',
        'Contrasto riuscito applica l’intero danno accumulato',
      ],
    };
  }
  if (h >= 2 && l >= 2) {
    return {
      level: 1,
      titleIt: 'Livello 1 — Voglio essere il migliore',
      bondTotal,
      benefitsIt: [
        'Ritira tutti i dadi di un tiro e tieni il migliore',
        '+PA bonus a fine battaglia pari al Rango Allenatore',
      ],
    };
  }
  return {
    level: 0,
    titleIt: 'Livello 0 — Nessuna Morfosintonia',
    bondTotal,
    benefitsIt: ['Raggiungi Felicità ≥ 2 e Lealtà ≥ 2 per sbloccare il Livello 1.'],
  };
}

export function rollMorphosynchroStatusCure(
  pokemon: PokemonInstance,
  rng: () => number = Math.random,
): {
  roll: ChanceRollResult;
  cured: boolean;
  updatedPokemon: PokemonInstance;
  summaryText: string;
} {
  const roll = rollChanceDice(5, rng);
  const cured = roll.triggered && pokemon.statuses.length > 0;
  const updatedPokemon: PokemonInstance = cured
    ? { ...pokemon, statuses: [] }
    : pokemon;
  return {
    roll,
    cured,
    updatedPokemon,
    summaryText: cured
      ? `Morfosintonia (5 Dadi Opp.): ${pokemon.nickname} si libera da tutti i Problemi di Stato!`
      : `Morfosintonia (5 Dadi Opp.): nessun 6 ottenuto (${roll.dice.join(', ')}).`,
  };
}

// ---------------------------------------------------------------------------
// Megaevoluzione (Corebook 3.0 ITA p. 622)
// ---------------------------------------------------------------------------

export function activateMegaEvolution(
  trainer: Trainer,
  current?: ActiveTransformation,
): {
  ok: boolean;
  updatedTrainer: Trainer;
  transform: ActiveTransformation;
  messageIt: string;
} {
  const charges = trainer.megaCharges ?? MAX_MEGA_KEYSTONE_CHARGES;
  if (charges <= 0) {
    return {
      ok: false,
      updatedTrainer: trainer,
      transform: current ?? createEmptyTransformation(),
      messageIt: 'Pietrachiave scarica (0/10 cariche Mega). Riposa per ricaricarla.',
    };
  }
  const nextCharges = charges - 1;
  return {
    ok: true,
    updatedTrainer: { ...trainer, megaCharges: nextCharges },
    transform: {
      ...(current ?? createEmptyTransformation()),
      kind: 'mega',
      roundsRemaining: undefined,
    },
    messageIt: `Megaevoluzione attivata! (−1 carica Mega, restano ${nextCharges}/10). +2 For/Spe, +1 Dif/Dif.Sp.`,
  };
}

export function maintainMegaEvolution(
  trainer: Trainer,
  current?: ActiveTransformation,
): {
  maintained: boolean;
  updatedTrainer: Trainer;
  transform: ActiveTransformation;
  messageIt: string;
} {
  if (current?.kind !== 'mega') {
    return {
      maintained: false,
      updatedTrainer: trainer,
      transform: current ?? createEmptyTransformation(),
      messageIt: 'Nessuna Megaevoluzione attiva.',
    };
  }
  const charges = trainer.megaCharges ?? MAX_MEGA_KEYSTONE_CHARGES;
  if (charges <= 0) {
    return {
      maintained: false,
      updatedTrainer: trainer,
      transform: { ...current, kind: 'none' },
      messageIt: 'Cariche Mega esaurite: la Megaevoluzione termina!',
    };
  }
  const nextCharges = charges - 1;
  return {
    maintained: true,
    updatedTrainer: { ...trainer, megaCharges: nextCharges },
    transform: current,
    messageIt: `Megaevoluzione mantenuta (−1 carica, restano ${nextCharges}/10).`,
  };
}

// ---------------------------------------------------------------------------
// Dynamax & Gigamax (Corebook 3.0 ITA pp. 616-617)
// ---------------------------------------------------------------------------

export function activateDynamax(
  pokemon: PokemonInstance,
  species: PokemonSpecies,
  defenseMode: DefenseRuleMode,
  isGigamax = false,
  current?: ActiveTransformation,
): {
  updatedPokemon: PokemonInstance;
  transform: ActiveTransformation;
  hpBonus: number;
  messageIt: string;
} {
  const derived = calculateDerivedStats(pokemon, species, defenseMode);
  const hpBonus = derived.maxHp;
  const kind: TransformationKind = isGigamax ? 'gigamax' : 'dynamax';
  return {
    updatedPokemon: {
      ...pokemon,
      currentHp: pokemon.currentHp + hpBonus,
    },
    transform: {
      ...(current ?? createEmptyTransformation()),
      kind,
      roundsRemaining: DYNAMAX_DURATION_ROUNDS,
      dynamaxHpBonus: hpBonus,
    },
    hpBonus,
    messageIt: `${pokemon.nickname} attiva ${isGigamax ? 'Gigamax' : 'Dynamax'}! (+${hpBonus} PS bonus, durata 3 Round, +2 dadi alle Mosse Max).`,
  };
}

export function tickTransformationEndOfRound(
  pokemon: PokemonInstance,
  species: PokemonSpecies,
  defenseMode: DefenseRuleMode,
  current?: ActiveTransformation,
): {
  updatedPokemon: PokemonInstance;
  transform: ActiveTransformation;
  eventIt: string | null;
} {
  if (!current || (current.kind !== 'dynamax' && current.kind !== 'gigamax')) {
    return {
      updatedPokemon: pokemon,
      transform: current ?? createEmptyTransformation(),
      eventIt: null,
    };
  }
  const nextRounds = (current.roundsRemaining ?? 1) - 1;
  if (nextRounds <= 0) {
    const derived = calculateDerivedStats(pokemon, species, defenseMode);
    const clampedHp = Math.min(derived.maxHp, Math.max(0, pokemon.currentHp));
    return {
      updatedPokemon: { ...pokemon, currentHp: clampedHp },
      transform: {
        ...current,
        kind: 'none',
        roundsRemaining: undefined,
        dynamaxHpBonus: undefined,
      },
      eventIt: `${pokemon.nickname} torna alle dimensioni normali (fine ${current.kind === 'gigamax' ? 'Gigamax' : 'Dynamax'}).`,
    };
  }
  return {
    updatedPokemon: pokemon,
    transform: { ...current, roundsRemaining: nextRounds },
    eventIt: `${pokemon.nickname}: ${current.kind === 'gigamax' ? 'Gigamax' : 'Dynamax'} ancora attivo (${nextRounds} Round rimasti).`,
  };
}

export function getDynamaxMoveNameIt(
  moveType: PokemonType,
  category: MoveCategory,
): string {
  if (category === 'Support') return 'Dynabarriera';
  const map: Record<PokemonType, string> = {
    Normal: 'Dynattacco',
    Fire: 'Dynafiammata',
    Water: 'Dynaflusso',
    Grass: 'Dynaflora',
    Electric: 'Dynasaetta',
    Ice: 'Dynagelo',
    Fight: 'Dynapugno',
    Poison: 'Dynacorrosione',
    Ground: 'Dynasisma',
    Flying: 'Dynajet',
    Psychic: 'Dynapsiche',
    Bug: 'Dynainsetto',
    Rock: 'Dynamacigno',
    Ghost: 'Dynaspettro',
    Dragon: 'Dynadragone',
    Dark: 'Dynabuio',
    Steel: 'Dynametallo',
    Fairy: 'Dynaastro',
  };
  return map[moveType] ?? `Dyna-${moveType}`;
}

// ---------------------------------------------------------------------------
// Teracristallizzazione (Corebook 3.0 ITA p. 624)
// ---------------------------------------------------------------------------

export function activateTerastallize(
  teraType: PokemonType,
  current?: ActiveTransformation,
): { transform: ActiveTransformation; messageIt: string } {
  return {
    transform: {
      ...(current ?? createEmptyTransformation()),
      kind: 'terastallize',
      teraType,
    },
    messageIt: `Teracristallizzazione attivata! Tipo difensivo cambiato in ${teraType} (STAB potenziato sul Tipo Tera).`,
  };
}

// ---------------------------------------------------------------------------
// Mosse Z (Corebook 3.0 ITA p. 626)
// ---------------------------------------------------------------------------

export function getZMoveMaxEffects(rank: RankId): number {
  switch (rank) {
    case 'starter':
    case 'rookie':
      return 1;
    case 'standard':
      return 2;
    case 'advanced':
      return 3;
    case 'expert':
      return 4;
    case 'ace':
      return 5;
    case 'master':
    case 'champion':
      return 6;
  }
}
