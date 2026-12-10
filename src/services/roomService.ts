import {
  deleteField,
  getDoc,
  onSnapshot,
  runTransaction,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { applyNonStackingStatChange } from '../engine';
import type {
  ArenaState,
  CombatLogEntry,
  DefenseRuleMode,
  PokemonInstance,
  RankId,
  StatModifiers,
  WeatherId,
} from '../types';
import { db, getRoomDocRef } from './firebase';
import {
  applyPokemonPatchInRoomDoc,
  createEmptyLiveBattle,
  generatePatchId,
  generateRoomCode,
  isValidRoomCode,
  makeCombatantRef,
  normalizeRoomCode,
  stripUndefined,
  type RoomDocument,
  type RoomPlayerEntry,
  type RoomRole,
} from './roomHelpers';

export interface RoomSnapshotEvent {
  exists: boolean;
  data: RoomDocument | null;
  fromCache: boolean;
  hasPendingWrites: boolean;
}

export function formatFirestoreError(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err) {
    const code = String((err as { code?: unknown }).code);
    switch (code) {
      case 'permission-denied':
        return 'Permessi Firestore insufficienti: verifica le regole di sicurezza per la collezione "rooms".';
      case 'unavailable':
        return 'Connessione a Firebase non disponibile al momento. Puoi continuare in locale e riprovare.';
      case 'not-found':
        return 'Stanza non trovata o non più esistente.';
      case 'deadline-exceeded':
        return 'Timeout nella connessione al server Firebase. Verifica la rete.';
      case 'already-exists':
        return 'Codice stanza già occupato. Riprova.';
      default:
        break;
    }
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return 'Errore imprevisto durante la sincronizzazione con Firebase.';
}

export async function createLiveRoom(params: {
  hostId: string;
  trainerName: string;
  trainerRank: RankId;
  team: PokemonInstance[];
  wildRoster: PokemonInstance[];
  defenseMode: DefenseRuleMode;
  weather: WeatherId;
  arena: ArenaState;
}): Promise<{ roomCode: string; roomDoc: RoomDocument }> {
  const now = Date.now();
  const patchId = generatePatchId();
  const cleanName = params.trainerName.trim() || 'Master';

  let chosenCode: string | null = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    const candidate = generateRoomCode();
    const ref = getRoomDocRef(candidate);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      chosenCode = candidate;
      break;
    }
  }
  if (!chosenCode) {
    throw new Error('Impossibile generare un codice stanza univoco. Riprova.');
  }

  const hostEntry: RoomPlayerEntry = {
    playerId: params.hostId,
    trainerName: cleanName,
    trainerRank: params.trainerRank,
    role: 'master',
    team: params.team,
    joinedAt: now,
    updatedAt: now,
    lastPatchId: patchId,
  };

  const localTeamMatch = params.team.find(
    (p) => p.instanceId === params.arena.attackerId,
  );
  const attackerFallback = localTeamMatch ?? params.team[0] ?? null;

  const wildDefMatch = params.wildRoster.find(
    (w) => w.instanceId === params.arena.defenderId,
  );
  const teamDefMatch = params.team.find(
    (p) => p.instanceId === params.arena.defenderId,
  );
  const defenderRef = wildDefMatch
    ? makeCombatantRef('wild', wildDefMatch.instanceId)
    : teamDefMatch
      ? makeCombatantRef(params.hostId, teamDefMatch.instanceId)
      : params.wildRoster[0]
        ? makeCombatantRef('wild', params.wildRoster[0].instanceId)
        : null;

  const roomDoc: RoomDocument = {
    roomCode: chosenCode,
    hostId: params.hostId,
    createdAt: now,
    updatedAt: now,
    defenseMode: params.defenseMode,
    weather: params.weather,
    arena: {
      ...params.arena,
      attackerId: attackerFallback
        ? makeCombatantRef(params.hostId, attackerFallback.instanceId)
        : null,
      defenderId: defenderRef,
    },
    wildRoster: params.wildRoster,
    players: {
      [params.hostId]: hostEntry,
    },
    liveBattle: createEmptyLiveBattle(now),
  };

  await setDoc(getRoomDocRef(chosenCode), stripUndefined(roomDoc));
  return { roomCode: chosenCode, roomDoc };
}

export async function joinLiveRoom(params: {
  roomCode: string;
  playerId: string;
  trainerName: string;
  trainerRank: RankId;
  team: PokemonInstance[];
}): Promise<{ roomCode: string; role: RoomRole; roomDoc: RoomDocument }> {
  const code = normalizeRoomCode(params.roomCode);
  if (!isValidRoomCode(code)) {
    throw new Error(
      'Codice stanza non valido. Inserisci un codice come PIKA-4821.',
    );
  }

  const ref = getRoomDocRef(code);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new Error('Stanza non trovata. Controlla il codice inserito.');
  }

  const existingDoc = snap.data() as RoomDocument;
  const existingEntry = existingDoc.players?.[params.playerId];
  const role: RoomRole =
    existingDoc.hostId === params.playerId || existingEntry?.role === 'master'
      ? 'master'
      : 'player';

  const now = Date.now();
  const cleanName = params.trainerName.trim() || 'Allenatore';
  const entry: RoomPlayerEntry = {
    playerId: params.playerId,
    trainerName: cleanName,
    trainerRank: params.trainerRank,
    role,
    team: params.team,
    joinedAt: existingEntry?.joinedAt ?? now,
    updatedAt: now,
    lastPatchId: generatePatchId(),
  };

  // Partial update of players.{playerId} prevents overwriting other participants
  await updateDoc(
    ref,
    stripUndefined({
      [`players.${params.playerId}`]: entry,
      updatedAt: now,
    }),
  );

  const mergedDoc: RoomDocument = {
    ...existingDoc,
    updatedAt: now,
    players: {
      ...(existingDoc.players ?? {}),
      [params.playerId]: entry,
    },
  };

  return { roomCode: code, role, roomDoc: mergedDoc };
}

export async function leaveLiveRoom(
  roomCode: string,
  playerId: string,
): Promise<void> {
  const ref = getRoomDocRef(normalizeRoomCode(roomCode));
  await updateDoc(ref, {
    [`players.${playerId}`]: deleteField(),
    updatedAt: Date.now(),
  });
}

export function subscribeToRoom(
  roomCode: string,
  onData: (event: RoomSnapshotEvent) => void,
  onError: (err: unknown) => void,
): () => void {
  const ref = getRoomDocRef(normalizeRoomCode(roomCode));
  return onSnapshot(
    ref,
    { includeMetadataChanges: true },
    (snap) => {
      onData({
        exists: snap.exists(),
        data: snap.exists() ? (snap.data() as RoomDocument) : null,
        fromCache: snap.metadata.fromCache,
        hasPendingWrites: snap.metadata.hasPendingWrites,
      });
    },
    onError,
  );
}

export async function syncPlayerEntry(
  roomCode: string,
  entry: RoomPlayerEntry,
): Promise<void> {
  const ref = getRoomDocRef(normalizeRoomCode(roomCode));
  await updateDoc(
    ref,
    stripUndefined({
      [`players.${entry.playerId}`]: entry,
      updatedAt: Date.now(),
    }),
  );
}

export async function updateRoomFields(
  roomCode: string,
  fields: Record<string, unknown>,
): Promise<void> {
  const ref = getRoomDocRef(normalizeRoomCode(roomCode));
  await updateDoc(
    ref,
    stripUndefined({
      ...fields,
      updatedAt: Date.now(),
    }),
  );
}

export async function patchRoomPokemonTransaction(
  roomCode: string,
  refId: string,
  updater: (p: PokemonInstance) => PokemonInstance,
  nextPatchId: string,
): Promise<void> {
  const ref = getRoomDocRef(normalizeRoomCode(roomCode));
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const roomDoc = snap.data() as RoomDocument;
    const now = Date.now();
    const res = applyPokemonPatchInRoomDoc(
      roomDoc,
      refId,
      updater,
      nextPatchId,
      now,
    );
    if (!res) return;

    if (res.target === 'player') {
      tx.update(
        ref,
        stripUndefined({
          [`players.${res.playerId}`]: res.updatedEntry,
          updatedAt: now,
        }),
      );
    } else {
      tx.update(
        ref,
        stripUndefined({
          wildRoster: res.updatedWildRoster,
          updatedAt: now,
        }),
      );
    }
  });
}

export async function applyRoomMoveStatChangeTransaction(
  roomCode: string,
  side: 'attacker' | 'defender',
  key: keyof StatModifiers,
  delta: number,
): Promise<{
  changed: boolean;
  netValue: number;
  buff: number;
  debuff: number;
}> {
  const ref = getRoomDocRef(normalizeRoomCode(roomCode));
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) {
      return { changed: false, netValue: 0, buff: 0, debuff: 0 };
    }
    const roomDoc = snap.data() as RoomDocument;
    const modKey =
      side === 'attacker' ? 'attackerModifiers' : 'defenderModifiers';
    const chanKey =
      side === 'attacker'
        ? 'attackerModifierChannels'
        : 'defenderModifierChannels';
    const fallbackNet = roomDoc.arena[modKey]?.[key] ?? 0;
    const result = applyNonStackingStatChange(
      roomDoc.arena[chanKey],
      key,
      delta,
      fallbackNet,
    );

    tx.update(
      ref,
      stripUndefined({
        [`arena.${modKey}.${key}`]: result.netValue,
        [`arena.${chanKey}`]: result.next,
        updatedAt: Date.now(),
      }),
    );

    return {
      changed: result.changed,
      netValue: result.netValue,
      buff: result.buff,
      debuff: result.debuff,
    };
  });
}

export async function appendRoomCombatLogTransaction(
  roomCode: string,
  kind: CombatLogEntry['kind'],
  text: string,
): Promise<void> {
  const ref = getRoomDocRef(normalizeRoomCode(roomCode));
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const roomDoc = snap.data() as RoomDocument;
    const entry: CombatLogEntry = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toLocaleTimeString('it-IT', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
      round: roomDoc.arena?.round ?? 1,
      kind,
      text,
    };
    const nextLog = [entry, ...(roomDoc.arena?.combatLog ?? [])].slice(0, 40);
    tx.update(
      ref,
      stripUndefined({
        'arena.combatLog': nextLog,
        updatedAt: Date.now(),
      }),
    );
  });
}

export async function mutateRoomWildRosterTransaction(
  roomCode: string,
  mutator: (
    prevWild: PokemonInstance[],
    prevArena: ArenaState,
  ) => { nextWild: PokemonInstance[]; arenaPatch?: Record<string, unknown> },
): Promise<void> {
  const ref = getRoomDocRef(normalizeRoomCode(roomCode));
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const roomDoc = snap.data() as RoomDocument;
    const { nextWild, arenaPatch } = mutator(
      roomDoc.wildRoster ?? [],
      roomDoc.arena,
    );
    const updatePayload: Record<string, unknown> = {
      wildRoster: nextWild,
      updatedAt: Date.now(),
      ...(arenaPatch ?? {}),
    };
    tx.update(ref, stripUndefined(updatePayload));
  });
}

export async function sendWildToRoomArenaTransaction(
  roomCode: string,
  pokemon: PokemonInstance,
  actorName: string,
): Promise<void> {
  const ref = getRoomDocRef(normalizeRoomCode(roomCode));
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const roomDoc = snap.data() as RoomDocument;
    const existing = roomDoc.wildRoster ?? [];
    const exists = existing.some((w) => w.instanceId === pokemon.instanceId);
    const nextWild = exists
      ? existing.map((w) => (w.instanceId === pokemon.instanceId ? pokemon : w))
      : [pokemon, ...existing.slice(0, 14)];

    const now = Date.now();
    const freshBattle = {
      ...createEmptyLiveBattle(now),
      lastActorName: actorName,
    };

    tx.update(
      ref,
      stripUndefined({
        wildRoster: nextWild,
        'arena.defenderId': makeCombatantRef('wild', pokemon.instanceId),
        'arena.defenderModifiers': {},
        'arena.defenderModifierChannels': {},
        'arena.defenderActionNumber': 1,
        'arena.round': 1,
        liveBattle: freshBattle,
        updatedAt: now,
      }),
    );
  });
}
