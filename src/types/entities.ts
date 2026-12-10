import type {
  ActiveStatus,
  DefenseRuleMode,
  DetailedStatModifiers,
  PhysicalAttributeKey,
  PokemonSkillKey,
  RankId,
  SocialAttributeKey,
  StatModifiers,
} from './rules';

export interface PokemonInstance {
  instanceId: string;
  speciesId: string;
  nickname: string;
  rank: RankId;
  abilityId: string;
  nature: string;
  isAlpha?: boolean;
  isWild?: boolean;
  attributes: Record<PhysicalAttributeKey, number>;
  socialAttributes: Record<SocialAttributeKey, number>;
  skills: Partial<Record<PokemonSkillKey, number>>;
  currentHp: number;
  currentWill: number;
  trainingPoints: number;
  happiness: number;
  loyalty: number;
  knownMoveIds: string[];
  statuses: ActiveStatus[];
  heldItem?: string;
  notes?: string;
}

export type TrainerAgeGroup = 'child' | 'teen' | 'adult' | 'senior';

export interface Trainer {
  name: string;
  ageGroup: TrainerAgeGroup;
  rank: RankId;
  nature: string;
  concept: string;
  dexterity: number;
  strength: number;
  vitality: number;
  insight: number;
  throwSkill: number;
  money: number;
  badges: number;
}

export interface CombatLogEntry {
  id: string;
  timestamp: string;
  round: number;
  kind: 'attack' | 'damage' | 'reaction' | 'status' | 'capture' | 'round' | 'info';
  text: string;
}

export interface ArenaState {
  attackerId: string | null;
  defenderId: string | null;
  round: number;
  attackerActionNumber: number;
  defenderActionNumber: number;
  attackerModifiers: StatModifiers;
  defenderModifiers: StatModifiers;
  attackerModifierChannels?: DetailedStatModifiers;
  defenderModifierChannels?: DetailedStatModifiers;
  combatLog: CombatLogEntry[];
}

export interface AppSavePayload {
  version: 1;
  exportedAt: string;
  defenseMode: DefenseRuleMode;
  trainer: Trainer;
  team: PokemonInstance[];
  wildRoster: PokemonInstance[];
}
