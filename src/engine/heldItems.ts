import type { HeldItemEffect, ItemData } from '../types';

export const HELD_ITEM_EFFECTS: Record<string, HeldItemEffect> = {
  'acqua-magica': { boostType: 'Water', bonusDamageDice: 1 },
  carbonella: { boostType: 'Fire', bonusDamageDice: 1 },
  miracolseme: { boostType: 'Grass', bonusDamageDice: 1 },
  calamita: { boostType: 'Electric', bonusDamageDice: 1 },
  cinturanera: { boostType: 'Fight', bonusDamageDice: 1 },
  'cucchiaio-torto': { boostType: 'Psychic', bonusDamageDice: 1 },
  beccaffilato: { boostType: 'Flying', bonusDamageDice: 1 },
  'dente-di-drago': { boostType: 'Dragon', bonusDamageDice: 1 },
  eviolite: { eviolite: true },
  avanzi: { leftovers: true },
  focalnastro: { focusSash: true },
  assorbisfera: { lifeOrb: true, bonusDamageDice: 2 },
  bendascelta: { bonusStrength: 2 },
  occhialiscelta: { bonusSpecial: 2 },
  stolascelta: { bonusInitiative: 3 },
  'corpetto-assalto': { bonusSpDefense: 2 },
  bitorzolelmo: { rockyHelmet: true },
  'scarponi-robust': { heavyDutyBoots: true },
  fiammosfera: { flameOrb: true },
  tossicsfera: { toxicOrb: true },
  ferropalla: { bonusDexterity: -1, removeGroundImmunity: true },
  facilsaglio: { removeImmunities: true },
};

export function getHeldItemEffect(
  heldItemId?: string,
  itemsMap?: Record<string, ItemData>,
): HeldItemEffect | undefined {
  if (!heldItemId) return undefined;
  return itemsMap?.[heldItemId]?.heldEffect ?? HELD_ITEM_EFFECTS[heldItemId];
}
