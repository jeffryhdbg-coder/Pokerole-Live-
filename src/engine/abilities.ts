import type { TerrainId, WeatherId } from '../types';

/**
 * Maps Italian ability slugs (from public/data/abilities.json & pokedex.json)
 * and common English synonyms to the canonical IDs checked by the combat/ranks engine.
 * Preserves full backwards compatibility with English IDs used in tests and older saves.
 */
export const ABILITY_ID_ALIASES: Record<string, string> = {
  // 46 combat.ts abilities whose dataset slugs are in Italian
  adattabilita: 'adaptability',
  insettocchi: 'compound-eyes',
  pellearsa: 'dry-skin',
  spargispora: 'effect-spore',
  filtro: 'filter',
  corpodifuoco: 'flame-body',
  fuocardore: 'flash-fire',
  morbidone: 'fluffy',
  foltopelo: 'fur-coat',
  macroforza: 'huge-power',
  tuttafretta: 'hustle',
  geloscaglie: 'ice-scales',
  intrapasso: 'infiltrator',
  spineferrate: 'iron-barbs',
  ferropugno: 'iron-fist',
  levitazione: 'levitate',
  pelledura: 'marvel-scale',
  rompiforma: 'mold-breaker',
  elettrorapid: 'motor-drive',
  multisquame: 'multiscale',
  velenopunte: 'poison-point',
  velenopunto: 'poison-point',
  scudoprisma: 'prism-armor',
  forzapura: 'pure-power',
  cartavetro: 'rough-skin',
  remasabbia: 'sand-rush',
  mangiaerba: 'sap-sipper',
  leggiadro: 'serene-grace',
  affilama: 'sharpness',
  forzabruta: 'sheer-force',
  spalaneve: 'slush-rush',
  cecchino: 'sniper',
  solidroccia: 'solid-rock',
  antisuono: 'soundproof',
  acquascolo: 'storm-drain',
  ferromascella: 'strong-jaw',
  vigore: 'sturdy',
  supersorte: 'super-luck',
  nuotovelox: 'swift-swim',
  tecnico: 'technician',
  grassospesso: 'thick-fat',
  lentifume: 'tinted-lens',
  unghiedure: 'tough-claws',
  piroturbina: 'turboblaze',
  imprudenza: 'unaware',
  assorbivolt: 'volt-absorb',
  assorbacqua: 'water-absorb',

  // Italian synonyms for the 13 abilities already using English IDs in abilities.json
  aiutofuoco: 'blaze',
  clorofilla: 'chlorophyll',
  dentistretti: 'guts',
  sguardofermo: 'keen-eye',
  parafulmine: 'lightning-rod',
  erbaiuto: 'overgrow',
  copripioggia: 'rain-dish',
  fugafacile: 'run-away',
  solarpotere: 'solar-power',
  statico: 'static',
  intricopiedi: 'tangled-feet',
  acquaiuto: 'torrent',

  // English synonyms for Entry / Weather / Terrain abilities (canonical = Italian dataset ID)
  drizzle: 'piovischio',
  drought: 'siccita',
  'sand-stream': 'sabbiafiume',
  'snow-warning': 'scendineve',
  intimidate: 'prepotenza',
  'electric-surge': 'elettrogenesi',
  'grassy-surge': 'erbogenesi',
  'misty-surge': 'nebbiogenesi',
  'psychic-surge': 'psicogenesi',
  pressure: 'pressione',
  frisk: 'indagine',
  'orichalcum-pulse': 'ritmo-doricalco',
  'hadron-engine': 'motore-adronico',
};

/**
 * Normalizes an ability slug (Italian or English) to its canonical engine ID.
 */
export function normalizeAbilityId(abilityId?: string): string {
  if (!abilityId) return '';
  const cleaned = abilityId.trim().toLowerCase();
  return ABILITY_ID_ALIASES[cleaned] ?? cleaned;
}

/**
 * Checks whether a Pokémon's ability matches any of the target IDs (IT or EN).
 */
export function hasAbility(
  abilityId: string | undefined,
  ...targets: string[]
): boolean {
  const norm = normalizeAbilityId(abilityId);
  if (!norm) return false;
  return targets.some((t) => norm === normalizeAbilityId(t));
}

export type EntryAbilityActionKind =
  | 'weather'
  | 'terrain'
  | 'intimidate'
  | 'download'
  | 'pressure'
  | 'frisk';

export interface EntryAbilityPrompt {
  canonicalId: string;
  nameIt: string;
  buttonLabelIt: string;
  descriptionIt: string;
  kind: EntryAbilityActionKind;
  weather?: WeatherId;
  terrain?: TerrainId;
}

const ENTRY_ABILITY_PROMPTS: Record<string, EntryAbilityPrompt> = {
  piovischio: {
    canonicalId: 'piovischio',
    nameIt: 'Piovischio',
    buttonLabelIt: 'Attiva Pioggia',
    descriptionIt: 'Imposta il Meteo su Pioggia.',
    kind: 'weather',
    weather: 'rain',
  },
  siccita: {
    canonicalId: 'siccita',
    nameIt: 'Siccità',
    buttonLabelIt: 'Attiva Sole Cocente',
    descriptionIt: 'Imposta il Meteo su Sole Cocente.',
    kind: 'weather',
    weather: 'sunny',
  },
  'ritmo-doricalco': {
    canonicalId: 'ritmo-doricalco',
    nameIt: "Ritmo d'Oricalco",
    buttonLabelIt: 'Attiva Sole Cocente',
    descriptionIt: 'Imposta il Meteo su Sole Cocente.',
    kind: 'weather',
    weather: 'sunny',
  },
  sabbiafiume: {
    canonicalId: 'sabbiafiume',
    nameIt: 'Sabbiafiume',
    buttonLabelIt: 'Attiva Tempesta di Sabbia',
    descriptionIt: 'Imposta il Meteo su Tempesta di Sabbia.',
    kind: 'weather',
    weather: 'sandstorm',
  },
  scendineve: {
    canonicalId: 'scendineve',
    nameIt: 'Scendineve',
    buttonLabelIt: 'Attiva Grandine / Neve',
    descriptionIt: 'Imposta il Meteo su Grandine / Neve.',
    kind: 'weather',
    weather: 'hail',
  },
  elettrogenesi: {
    canonicalId: 'elettrogenesi',
    nameIt: 'Elettrogenesi',
    buttonLabelIt: 'Attiva Campo Elettrico',
    descriptionIt: 'Imposta il Campo su Campo Elettrico.',
    kind: 'terrain',
    terrain: 'electric',
  },
  'motore-adronico': {
    canonicalId: 'motore-adronico',
    nameIt: 'Motore Adronico',
    buttonLabelIt: 'Attiva Campo Elettrico',
    descriptionIt: 'Imposta il Campo su Campo Elettrico.',
    kind: 'terrain',
    terrain: 'electric',
  },
  erbogenesi: {
    canonicalId: 'erbogenesi',
    nameIt: 'Erbogenesi',
    buttonLabelIt: 'Attiva Campo Erboso',
    descriptionIt: 'Imposta il Campo su Campo Erboso.',
    kind: 'terrain',
    terrain: 'grassy',
  },
  nebbiogenesi: {
    canonicalId: 'nebbiogenesi',
    nameIt: 'Nebbiogenesi',
    buttonLabelIt: 'Attiva Campo Nebbioso',
    descriptionIt: 'Imposta il Campo su Campo Nebbioso.',
    kind: 'terrain',
    terrain: 'misty',
  },
  psicogenesi: {
    canonicalId: 'psicogenesi',
    nameIt: 'Psicogenesi',
    buttonLabelIt: 'Attiva Campo Psichico',
    descriptionIt: 'Imposta il Campo su Campo Psichico.',
    kind: 'terrain',
    terrain: 'psychic',
  },
  prepotenza: {
    canonicalId: 'prepotenza',
    nameIt: 'Prepotenza',
    buttonLabelIt: 'Applica −1 Forza Nemico',
    descriptionIt: "Riduce di 1 la Forza dell'avversario in campo.",
    kind: 'intimidate',
  },
  download: {
    canonicalId: 'download',
    nameIt: 'Download',
    buttonLabelIt: 'Applica +1 For/Spe',
    descriptionIt:
      "Aumenta di +1 Forza o Speciale in base alla difesa minore dell'avversario.",
    kind: 'download',
  },
  pressione: {
    canonicalId: 'pressione',
    nameIt: 'Pressione',
    buttonLabelIt: 'Dimezza PV Nemico',
    descriptionIt:
      "Fa spendere metà (arr. per eccesso) dei PV rimanenti all'avversario.",
    kind: 'pressure',
  },
  indagine: {
    canonicalId: 'indagine',
    nameIt: 'Indagine',
    buttonLabelIt: 'Rivela Strumento Nemico',
    descriptionIt: "Rivela lo Strumento Tenuto dall'avversario nel Combat Log.",
    kind: 'frisk',
  },
};

/**
 * Returns the 1-click Master prompt configuration if the Pokémon has a supported
 * Entry / Weather / Terrain ability, or null otherwise.
 */
export function getEntryAbilityPrompt(
  abilityId?: string,
): EntryAbilityPrompt | null {
  const norm = normalizeAbilityId(abilityId);
  if (!norm) return null;
  return ENTRY_ABILITY_PROMPTS[norm] ?? null;
}
