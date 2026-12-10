export type PokemonType =
  | 'Normal'
  | 'Bug'
  | 'Dark'
  | 'Dragon'
  | 'Electric'
  | 'Fairy'
  | 'Fight'
  | 'Fire'
  | 'Flying'
  | 'Ghost'
  | 'Grass'
  | 'Ground'
  | 'Ice'
  | 'Poison'
  | 'Psychic'
  | 'Rock'
  | 'Steel'
  | 'Water';

export type RankId =
  | 'starter'
  | 'rookie'
  | 'standard'
  | 'advanced'
  | 'expert'
  | 'ace'
  | 'master'
  | 'champion';

export type DefenseRuleMode = 'videogame' | 'tabletop';

export type PhysicalAttributeKey =
  | 'strength'
  | 'dexterity'
  | 'vitality'
  | 'special'
  | 'insight';

export type SocialAttributeKey =
  | 'tough'
  | 'cool'
  | 'beauty'
  | 'cute'
  | 'clever';

export type AttributeOrTraitKey = PhysicalAttributeKey | SocialAttributeKey | 'will';

export type PokemonSkillKey =
  | 'brawl'
  | 'channel'
  | 'clash'
  | 'evasion'
  | 'alert'
  | 'athletic'
  | 'nature'
  | 'stealth'
  | 'charm'
  | 'etiquette'
  | 'intimidate'
  | 'perform';

export type SkillKey =
  | PokemonSkillKey
  | 'throw'
  | 'medicine'
  | 'science'
  | 'lore'
  | 'crafts'
  | 'empathy';

export type StatusAilmentId =
  | 'burn1'
  | 'burn2'
  | 'burn3'
  | 'paralysis'
  | 'poison'
  | 'badlyPoisoned'
  | 'sleep'
  | 'confusion'
  | 'frozen';

export interface ActiveStatus {
  id: StatusAilmentId;
  roundsElapsed: number;
  treatmentSuccesses: number;
}

export type PokeBallId =
  | 'poke-ball'
  | 'great-ball'
  | 'ultra-ball'
  | 'dusk-ball'
  | 'fast-ball'
  | 'heavy-ball'
  | 'quick-ball'
  | 'luxury-ball'
  | 'master-ball';

export interface StatModifiers {
  strength?: number;
  dexterity?: number;
  special?: number;
  defense?: number;
  spDefense?: number;
  accuracy?: number;
}

export interface StatModifierChannels {
  buff: number;
  debuff: number;
}

export type DetailedStatModifiers = Partial<
  Record<keyof StatModifiers, StatModifierChannels>
>;

export type WildArchetype = 'balanced' | 'physical' | 'special' | 'fast' | 'tank';

export type WeatherId = 'none' | 'sunny' | 'rain' | 'sandstorm' | 'hail';
