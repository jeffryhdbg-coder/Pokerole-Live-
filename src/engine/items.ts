import { STATUS_LABELS_IT } from './combat';
import { calculateDerivedStats } from './ranks';
import type {
  DefenseRuleMode,
  ItemCategory,
  ItemData,
  PokemonInstance,
  PokemonSpecies,
  Trainer,
} from '../types';

export const DEFAULT_TRAINER_INVENTORY: Record<string, number> = {
  'poke-ball': 5,
  pozione: 2,
  antidoto: 1,
  antiparalisi: 1,
  'cibo-pokemon': 2,
};

export const ITEM_CATEGORY_LABELS_IT: Record<ItemCategory, string> = {
  pokeball: 'Poké Ball',
  healing: 'Cure PS',
  status: 'Cure Stato',
  berry: 'Bacche',
  drink: 'Bevande',
  care: 'Cura & Cibo',
  evolution: 'Evolutivi',
  held: 'Strumenti Tenuti',
  vitamin: 'Vitamine',
  tm: 'MT / DT',
};

/** Corebook 3.0 ITA p. 125: Pokémarket pays 50% of base price (or 500 ₽ for rare unsellable items if Master allows). */
export function getSellPrice(item: ItemData): number {
  if (item.price === null) return 0;
  return Math.floor(item.price / 2);
}

export function getInventoryCount(
  trainer: Trainer,
  itemId: string,
): number {
  return Math.max(0, trainer.inventory?.[itemId] ?? 0);
}

export function adjustInventory(
  trainer: Trainer,
  itemId: string,
  delta: number,
): Trainer {
  const prev = trainer.inventory ?? {};
  const nextQty = Math.max(0, (prev[itemId] ?? 0) + delta);
  const nextInv: Record<string, number> = { ...prev };
  if (nextQty <= 0) {
    delete nextInv[itemId];
  } else {
    nextInv[itemId] = nextQty;
  }
  return {
    ...trainer,
    inventory: nextInv,
  };
}

export interface TradeResult {
  ok: boolean;
  updatedTrainer: Trainer;
  totalPrice: number;
  messageIt: string;
}

export function buyItem(
  trainer: Trainer,
  item: ItemData,
  quantity = 1,
): TradeResult {
  const qty = Math.max(1, Math.floor(quantity));
  if (item.price === null) {
    return {
      ok: false,
      updatedTrainer: trainer,
      totalPrice: 0,
      messageIt: `${item.nameIt} non è in vendita nei Pokémarket.`,
    };
  }
  const totalPrice = item.price * qty;
  if (trainer.money < totalPrice) {
    return {
      ok: false,
      updatedTrainer: trainer,
      totalPrice,
      messageIt: `Pokédollari insufficienti: servono ₽${totalPrice} (hai ₽${trainer.money}).`,
    };
  }
  const withItem = adjustInventory(trainer, item.id, qty);
  return {
    ok: true,
    updatedTrainer: {
      ...withItem,
      money: trainer.money - totalPrice,
    },
    totalPrice,
    messageIt: `Acquistato ${qty}× ${item.nameIt} per ₽${totalPrice}.`,
  };
}

export function sellItem(
  trainer: Trainer,
  item: ItemData,
  quantity = 1,
): TradeResult {
  const qty = Math.max(1, Math.floor(quantity));
  const owned = getInventoryCount(trainer, item.id);
  if (owned < qty) {
    return {
      ok: false,
      updatedTrainer: trainer,
      totalPrice: 0,
      messageIt: `Non hai abbastanza ${item.nameIt} nello Zaino.`,
    };
  }
  const unitSell = getSellPrice(item);
  if (unitSell <= 0) {
    return {
      ok: false,
      updatedTrainer: trainer,
      totalPrice: 0,
      messageIt: `${item.nameIt} è un oggetto speciale: vendilo tramite il Master.`,
    };
  }
  const totalPrice = unitSell * qty;
  const withoutItem = adjustInventory(trainer, item.id, -qty);
  return {
    ok: true,
    updatedTrainer: {
      ...withoutItem,
      money: trainer.money + totalPrice,
    },
    totalPrice,
    messageIt: `Venduto ${qty}× ${item.nameIt} per ₽${totalPrice} (50%).`,
  };
}

export interface UseItemResult {
  ok: boolean;
  updatedTrainer: Trainer;
  updatedPokemon: PokemonInstance;
  messageIt: string;
}

export function applyItemToPokemon(
  trainer: Trainer,
  pokemon: PokemonInstance,
  species: PokemonSpecies,
  item: ItemData,
  defenseMode: DefenseRuleMode,
  options: { inBattle?: boolean; consumeFromBag?: boolean } = {},
): UseItemResult {
  const consume = options.consumeFromBag ?? true;
  if (consume && getInventoryCount(trainer, item.id) <= 0) {
    return {
      ok: false,
      updatedTrainer: trainer,
      updatedPokemon: pokemon,
      messageIt: `Nessun ${item.nameIt} disponibile nello Zaino.`,
    };
  }
  if (options.inBattle && item.inBattleUsable === false) {
    return {
      ok: false,
      updatedTrainer: trainer,
      updatedPokemon: pokemon,
      messageIt: `${item.nameIt} non ha effetto immediato durante la lotta.`,
    };
  }

  const derived = calculateDerivedStats(pokemon, species, defenseMode);
  const isFainted = pokemon.currentHp <= 0;

  if (isFainted && !item.revive) {
    return {
      ok: false,
      updatedTrainer: trainer,
      updatedPokemon: pokemon,
      messageIt: `${pokemon.nickname} è svenuto (0 PS): serve un Revitalizzante.`,
    };
  }
  if (!isFainted && item.revive) {
    return {
      ok: false,
      updatedTrainer: trainer,
      updatedPokemon: pokemon,
      messageIt: `${pokemon.nickname} non è svenuto.`,
    };
  }

  let nextHp = pokemon.currentHp;
  let nextStatuses = [...pokemon.statuses];
  let nextHappiness = pokemon.happiness;
  const effects: string[] = [];

  if (item.healFull) {
    nextHp = derived.maxHp;
    effects.push(`PS al massimo (${derived.maxHp})`);
  } else if (item.healHp && item.healHp > 0) {
    const before = nextHp;
    nextHp = Math.min(derived.maxHp, nextHp + item.healHp);
    const healed = nextHp - before;
    if (healed > 0) {
      effects.push(`+${healed} PS (${nextHp}/${derived.maxHp})`);
    }
  }

  if (item.curesStatuses === 'all' && nextStatuses.length > 0) {
    nextStatuses = [];
    effects.push('tutti gli stati curati');
  } else if (Array.isArray(item.curesStatuses)) {
    const cured: string[] = [];
    nextStatuses = nextStatuses.filter((st) => {
      if (item.curesStatuses && Array.isArray(item.curesStatuses) && item.curesStatuses.includes(st.id)) {
        cured.push(STATUS_LABELS_IT[st.id]);
        return false;
      }
      return true;
    });
    if (cured.length > 0) {
      effects.push(`curato ${cured.join(', ')}`);
    }
  }

  if (item.happinessDelta && item.happinessDelta !== 0) {
    const before = nextHappiness;
    nextHappiness = Math.min(5, Math.max(0, nextHappiness + item.happinessDelta));
    if (nextHappiness !== before) {
      effects.push(`Felicità ${before} → ${nextHappiness}`);
    }
  }

  if (effects.length === 0) {
    return {
      ok: false,
      updatedTrainer: trainer,
      updatedPokemon: pokemon,
      messageIt: `${item.nameIt} non avrebbe alcun effetto su ${pokemon.nickname}.`,
    };
  }

  const updatedTrainer = consume ? adjustInventory(trainer, item.id, -1) : trainer;
  const updatedPokemon: PokemonInstance = {
    ...pokemon,
    currentHp: nextHp,
    statuses: nextStatuses,
    happiness: nextHappiness,
  };

  return {
    ok: true,
    updatedTrainer,
    updatedPokemon,
    messageIt: `Usato ${item.nameIt} su ${pokemon.nickname}: ${effects.join(' • ')}.`,
  };
}

export { HELD_ITEM_EFFECTS, getHeldItemEffect } from './heldItems';
