import type {
  AccuracyRollResult,
  CaptureAttemptResult,
  DamageRollResult,
  InitiativeRollResult,
  ReactionResult,
} from '../engine';
import type {
  ArenaState,
  DefenseRuleMode,
  NpcTrainer,
  PokeBallId,
  PokemonInstance,
  RankId,
  WeatherId,
} from '../types';

export type RoomRole = 'master' | 'player';

export type RoomConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'error';

export interface RoomPlayerEntry {
  playerId: string;
  trainerName: string;
  trainerRank: RankId;
  role: RoomRole;
  team: PokemonInstance[];
  money?: number;
  inventory?: Record<string, number>;
  joinedAt: number;
  updatedAt: number;
  lastPatchId: string;
}

export interface InitiativeEntry {
  refId: string;
  name: string;
  ownerName: string;
  initiative: number;
  isWild: boolean;
}

export interface RoomThrowRollResult {
  pool: number;
  dice: number[];
  successes: number;
  throwerName: string;
}

export interface RoomLiveBattleState {
  selectedMoveId: string;
  ballId: PokeBallId;
  holdBackHalf?: boolean;
  shieldActive?: boolean;
  extraDice?: number;
  sceneIgnoredPain?: Record<string, number>;
  attackerInit: InitiativeRollResult | null;
  defenderInit: InitiativeRollResult | null;
  accuracyResult: AccuracyRollResult | null;
  reactionResult: ReactionResult | null;
  damageResult: DamageRollResult | null;
  damageApplied: boolean;
  effectsApplied: boolean;
  throwRollResult: RoomThrowRollResult | null;
  captureResult: CaptureAttemptResult | null;
  lastActorName: string | null;
  updatedAt: number;
}

export interface RoomDocument {
  roomCode: string;
  hostId: string;
  createdAt: number;
  updatedAt: number;
  defenseMode: DefenseRuleMode;
  weather: WeatherId;
  arena: ArenaState;
  wildRoster: PokemonInstance[];
  players: Record<string, RoomPlayerEntry>;
  liveBattle: RoomLiveBattleState;
  initiativeOrder?: InitiativeEntry[];
  activeTurnIndex?: number;
  hideEnemyDetails?: boolean;
  npcRoster?: NpcTrainer[];
}

export interface RoomCombatant {
  refId: string;
  ownerId: string | 'wild';
  ownerName: string;
  ownerRole?: RoomRole;
  isLocalOwner: boolean;
  pokemon: PokemonInstance;
}

const ROOM_PREFIXES = [
  'PIKA',
  'CHAR',
  'BULB',
  'SQUI',
  'EEVE',
  'GENG',
  'MEWT',
  'LUCA',
  'GARC',
  'UMBR',
  'RAYQ',
  'SNOR',
  'GYAR',
  'DRAG',
  'GARD',
  'ALAK',
] as const;

export function generatePlayerId(): string {
  const partA = Date.now().toString(36);
  const partB = Math.random().toString(36).slice(2, 8);
  return `plr_${partA}${partB}`.replace(/[^a-z0-9_]/g, '');
}

export function generatePatchId(): string {
  const partA = Date.now().toString(36);
  const partB = Math.random().toString(36).slice(2, 8);
  return `patch_${partA}_${partB}`;
}

export function generateRoomCode(rng: () => number = Math.random): string {
  const prefixIdx = Math.min(
    ROOM_PREFIXES.length - 1,
    Math.max(0, Math.floor(rng() * ROOM_PREFIXES.length)),
  );
  const num = Math.min(9999, Math.max(1000, Math.floor(1000 + rng() * 9000)));
  return `${ROOM_PREFIXES[prefixIdx]}-${num}`;
}

export function normalizeRoomCode(input: string): string {
  return input
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '');
}

export function isValidRoomCode(code: string): boolean {
  const normalized = normalizeRoomCode(code);
  return (
    normalized.length >= 4 &&
    normalized.length <= 16 &&
    /^[A-Z0-9]+(-[A-Z0-9]+)?$/.test(normalized)
  );
}

/**
 * Recursively remove object keys with `undefined` values before writing to Firestore.
 * Firestore throws on `undefined` anywhere inside documents or arrays.
 */
export function stripUndefined<T>(value: T): T {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefined(item)) as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (v !== undefined) {
      out[k] = stripUndefined(v);
    }
  }
  return out as T;
}

export function makeCombatantRef(
  ownerId: string | 'wild',
  instanceId: string,
): string {
  return `${ownerId}:${instanceId}`;
}

export function parseCombatantRef(
  refId: string | null,
): { ownerId: string | 'wild'; instanceId: string } | null {
  if (!refId) return null;
  const sep = refId.indexOf(':');
  if (sep <= 0 || sep >= refId.length - 1) return null;
  const ownerId = refId.slice(0, sep);
  const instanceId = refId.slice(sep + 1);
  return {
    ownerId: ownerId === 'wild' ? 'wild' : ownerId,
    instanceId,
  };
}

export function createEmptyLiveBattle(now: number = Date.now()): RoomLiveBattleState {
  return {
    selectedMoveId: '',
    ballId: 'poke-ball',
    holdBackHalf: false,
    shieldActive: false,
    extraDice: 0,
    sceneIgnoredPain: {},
    attackerInit: null,
    defenderInit: null,
    accuracyResult: null,
    reactionResult: null,
    damageResult: null,
    damageApplied: false,
    effectsApplied: false,
    throwRollResult: null,
    captureResult: null,
    lastActorName: null,
    updatedAt: now,
  };
}

export function buildRoomCombatants(
  roomDoc: RoomDocument,
  localPlayerId: string,
): RoomCombatant[] {
  const result: RoomCombatant[] = [];
  const players = Object.values(roomDoc.players ?? {});

  players.sort((a, b) => {
    if (a.playerId === localPlayerId && b.playerId !== localPlayerId) return -1;
    if (b.playerId === localPlayerId && a.playerId !== localPlayerId) return 1;
    if (a.role === 'master' && b.role !== 'master') return -1;
    if (b.role === 'master' && a.role !== 'master') return 1;
    return a.trainerName.localeCompare(b.trainerName, 'it');
  });

  for (const entry of players) {
    const isLocal = entry.playerId === localPlayerId;
    for (const pkmn of entry.team ?? []) {
      result.push({
        refId: makeCombatantRef(entry.playerId, pkmn.instanceId),
        ownerId: entry.playerId,
        ownerName: entry.trainerName,
        ownerRole: entry.role,
        isLocalOwner: isLocal,
        pokemon: pkmn,
      });
    }
  }

  for (const wild of roomDoc.wildRoster ?? []) {
    result.push({
      refId: makeCombatantRef('wild', wild.instanceId),
      ownerId: 'wild',
      ownerName: 'Selvatico',
      isLocalOwner: false,
      pokemon: wild,
    });
  }

  return result;
}

export function resolveRoomCombatant(
  combatants: RoomCombatant[],
  refId: string | null,
): RoomCombatant | null {
  if (!refId) return null;
  const exact = combatants.find((c) => c.refId === refId);
  if (exact) return exact;
  return combatants.find((c) => c.pokemon.instanceId === refId) ?? null;
}

export function applyPokemonPatchInRoomDoc(
  roomDoc: RoomDocument,
  refId: string,
  updater: (p: PokemonInstance) => PokemonInstance,
  nextPatchId: string,
  now: number = Date.now(),
):
  | {
      target: 'player';
      playerId: string;
      updatedEntry: RoomPlayerEntry;
      updatedPokemon: PokemonInstance;
    }
  | {
      target: 'wild';
      updatedWildRoster: PokemonInstance[];
      updatedPokemon: PokemonInstance;
    }
  | null {
  const parsed = parseCombatantRef(refId);
  if (parsed && parsed.ownerId !== 'wild') {
    const entry = roomDoc.players?.[parsed.ownerId];
    if (!entry) return null;
    let updatedPokemon: PokemonInstance | null = null;
    const nextTeam = entry.team.map((p) => {
      if (p.instanceId !== parsed.instanceId) return p;
      updatedPokemon = updater(p);
      return updatedPokemon;
    });
    if (!updatedPokemon) return null;
    return {
      target: 'player',
      playerId: entry.playerId,
      updatedPokemon,
      updatedEntry: {
        ...entry,
        team: nextTeam,
        updatedAt: now,
        lastPatchId: nextPatchId,
      },
    };
  }

  if (parsed && parsed.ownerId === 'wild') {
    let updatedPokemon: PokemonInstance | null = null;
    const nextWild = (roomDoc.wildRoster ?? []).map((w) => {
      if (w.instanceId !== parsed.instanceId) return w;
      updatedPokemon = updater(w);
      return updatedPokemon;
    });
    if (!updatedPokemon) return null;
    return {
      target: 'wild',
      updatedWildRoster: nextWild,
      updatedPokemon,
    };
  }

  // Fallback bare instanceId lookup if needed
  for (const entry of Object.values(roomDoc.players ?? {})) {
    const match = entry.team.find((p) => p.instanceId === refId);
    if (match) {
      let updatedPokemon: PokemonInstance | null = null;
      const nextTeam = entry.team.map((p) => {
        if (p.instanceId !== refId) return p;
        updatedPokemon = updater(p);
        return updatedPokemon;
      });
      if (!updatedPokemon) return null;
      return {
        target: 'player',
        playerId: entry.playerId,
        updatedPokemon,
        updatedEntry: {
          ...entry,
          team: nextTeam,
          updatedAt: now,
          lastPatchId: nextPatchId,
        },
      };
    }
  }

  const wildMatch = (roomDoc.wildRoster ?? []).find((w) => w.instanceId === refId);
  if (wildMatch) {
    let updatedPokemon: PokemonInstance | null = null;
    const nextWild = roomDoc.wildRoster.map((w) => {
      if (w.instanceId !== refId) return w;
      updatedPokemon = updater(w);
      return updatedPokemon;
    });
    if (!updatedPokemon) return null;
    return {
      target: 'wild',
      updatedWildRoster: nextWild,
      updatedPokemon,
    };
  }

  return null;
}

/** Arena vuota: nessun combattente attivo, log vuoto, modificatori azzerati. */
export function createEmptyArenaState(): ArenaState {
  return {
    attackerId: null,
    defenderId: null,
    round: 1,
    attackerActionNumber: 1,
    defenderActionNumber: 1,
    attackerModifiers: {},
    defenderModifiers: {},
    attackerModifierChannels: {},
    defenderModifierChannels: {},
    combatLog: [],
  };
}
