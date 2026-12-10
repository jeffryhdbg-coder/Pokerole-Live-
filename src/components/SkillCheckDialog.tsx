import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Dices, Sparkles, X, Zap } from 'lucide-react';
import {
  TRAINER_ATTR_LABELS_IT,
  TRAINER_SKILL_GROUPS,
  calculateTrainerDerivedStats,
  normalizeTrainer,
  rollPokemonSkillCheck,
  rollTrainerSkillCheck,
  type SkillCheckResult,
} from '../engine';
import type { GameData } from '../hooks/useGameData';
import { useGameStore } from '../store/useGameStore';
import { useRoomStore } from '../store/useRoomStore';
import type {
  AttributeOrTraitKey,
  PokemonSkillKey,
  SocialAttributeKey,
  TrainerSkillKey,
} from '../types';
import { DiceTray } from './DiceTray';

interface SkillCheckDialogProps {
  open: boolean;
  onClose: () => void;
  data: GameData | null;
}

type TrainerAttrKey =
  | 'strength'
  | 'dexterity'
  | 'vitality'
  | 'insight'
  | SocialAttributeKey
  | 'will';

const TRAINER_ATTR_LIST: TrainerAttrKey[] = [
  'strength',
  'dexterity',
  'vitality',
  'insight',
  'tough',
  'cool',
  'beauty',
  'cute',
  'clever',
  'will',
];

const POKEMON_ATTR_LIST: Array<{ key: AttributeOrTraitKey; label: string }> = [
  { key: 'strength', label: 'Forza' },
  { key: 'dexterity', label: 'Destrezza' },
  { key: 'vitality', label: 'Vitalità' },
  { key: 'special', label: 'Speciale' },
  { key: 'insight', label: 'Percezione' },
  { key: 'tough', label: 'Grinta' },
  { key: 'cool', label: 'Classe' },
  { key: 'beauty', label: 'Bellezza' },
  { key: 'cute', label: 'Grazia' },
  { key: 'clever', label: 'Acume' },
  { key: 'will', label: 'Volontà' },
];

const POKEMON_SKILL_LIST: Array<{ key: PokemonSkillKey; label: string }> = [
  { key: 'alert', label: 'Allerta' },
  { key: 'athletic', label: 'Atletica' },
  { key: 'nature', label: 'Natura' },
  { key: 'stealth', label: 'Furtività' },
  { key: 'charm', label: 'Fascino' },
  { key: 'etiquette', label: 'Etichetta' },
  { key: 'intimidate', label: 'Intimidire' },
  { key: 'perform', label: 'Esibire' },
  { key: 'brawl', label: 'Rissa' },
  { key: 'channel', label: 'Incanalare' },
  { key: 'clash', label: 'Contrasto' },
  { key: 'evasion', label: 'Evasione' },
];

const TRAINER_PRESETS: Array<{
  label: string;
  attr: TrainerAttrKey;
  skill: TrainerSkillKey;
}> = [
  { label: 'Esplorazione (Per + Allerta)', attr: 'insight', skill: 'alert' },
  { label: 'Furtività (Des + Furtività)', attr: 'dexterity', skill: 'stealth' },
  { label: 'Sopravvivenza (Per + Natura)', attr: 'insight', skill: 'nature' },
  { label: 'Primo Soccorso (Acume + Medicina)', attr: 'clever', skill: 'medicine' },
  { label: 'Ricerca (Acume + Scienza)', attr: 'clever', skill: 'science' },
  { label: 'Artigianato / Ball (Des + Artig.)', attr: 'dexterity', skill: 'crafts' },
  { label: 'Persuasione (Grazia + Empatia)', attr: 'cute', skill: 'empathy' },
  { label: 'Intimidire (Grinta + Intimidire)', attr: 'tough', skill: 'intimidate' },
];

export function SkillCheckDialog({
  open,
  onClose,
  data,
}: SkillCheckDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  const rawTrainer = useGameStore((s) => s.trainer);
  const team = useGameStore((s) => s.team);
  const defenseMode = useGameStore((s) => s.defenseMode);
  const updateTrainer = useGameStore((s) => s.updateTrainer);
  const updatePokemon = useGameStore((s) => s.updatePokemon);
  const appendCombatLog = useGameStore((s) => s.appendCombatLog);

  const roomStatus = useRoomStore((s) => s.status);
  const roomCode = useRoomStore((s) => s.roomCode);
  const roomDoc = useRoomStore((s) => s.roomDoc);
  const appendRoomLog = useRoomStore((s) => s.appendRoomLog);

  const isLive = Boolean(
    roomCode &&
      roomDoc &&
      (roomStatus === 'connected' || roomStatus === 'reconnecting'),
  );
  const activeDefenseMode =
    isLive && roomDoc ? roomDoc.defenseMode : defenseMode;

  const trainer = useMemo(() => normalizeTrainer(rawTrainer), [rawTrainer]);
  const trainerDerived = useMemo(
    () => calculateTrainerDerivedStats(trainer, activeDefenseMode),
    [trainer, activeDefenseMode],
  );

  const [actorKind, setActorKind] = useState<'trainer' | 'pokemon'>('trainer');
  const [selectedPokemonId, setSelectedPokemonId] = useState<string>(
    team[0]?.instanceId ?? '',
  );
  const [trainerAttr, setTrainerAttr] = useState<TrainerAttrKey>('insight');
  const [trainerSkill, setTrainerSkill] = useState<string>('alert');
  const [pokemonAttr, setPokemonAttr] = useState<AttributeOrTraitKey>('vitality');
  const [pokemonSkill, setPokemonSkill] = useState<PokemonSkillKey | 'none'>(
    'athletic',
  );
  const [extraDice, setExtraDice] = useState<number>(0);
  const [difficulty, setDifficulty] = useState<number>(1);
  const [contextLabel, setContextLabel] = useState<string>('');
  const [spendWill, setSpendWill] = useState<boolean>(false);
  const [ignorePain, setIgnorePain] = useState<boolean>(false);
  const [history, setHistory] = useState<SkillCheckResult[]>([]);

  const selectedPokemon = useMemo(
    () => team.find((p) => p.instanceId === selectedPokemonId) ?? team[0] ?? null,
    [team, selectedPokemonId],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleRoll = () => {
    let result: SkillCheckResult | null = null;
    const willCost = (spendWill ? 1 : 0) + (ignorePain ? 1 : 0);

    if (actorKind === 'trainer') {
      const isExtra = trainerSkill.startsWith('extra:');
      const extraSkillId = isExtra ? trainerSkill.slice(6) : undefined;
      const stdSkill = !isExtra
        ? (trainerSkill as TrainerSkillKey | 'none')
        : 'none';
      const curWill = trainer.currentWill ?? trainerDerived.maxWill;
      const canPayWill = willCost === 0 || curWill >= willCost;

      result = rollTrainerSkillCheck({
        trainer,
        attribute: trainerAttr,
        skill: stdSkill,
        extraSkillId,
        extraDice,
        requiredSuccesses: difficulty,
        spendWillForSuccess: spendWill && canPayWill,
        ignorePainWithWill: ignorePain && canPayWill,
        contextLabel: contextLabel.trim() || undefined,
      });

      if (willCost > 0 && canPayWill) {
        updateTrainer({ currentWill: Math.max(0, curWill - willCost) });
      }
    } else if (selectedPokemon && data) {
      const sp = data.speciesMap[selectedPokemon.speciesId];
      if (!sp) return;
      const canPayWill = willCost === 0 || selectedPokemon.currentWill >= willCost;

      result = rollPokemonSkillCheck({
        pokemon: selectedPokemon,
        species: sp,
        defenseMode: activeDefenseMode,
        attribute: pokemonAttr,
        skill: pokemonSkill,
        extraDice,
        requiredSuccesses: difficulty,
        spendWillForSuccess: spendWill && canPayWill,
        ignorePainWithWill: ignorePain && canPayWill,
        contextLabel: contextLabel.trim() || undefined,
      });

      if (willCost > 0 && canPayWill) {
        updatePokemon(selectedPokemon.instanceId, (p) => ({
          ...p,
          currentWill: Math.max(0, p.currentWill - willCost),
        }));
      }
    }

    if (!result) return;
    setHistory((prev) => [result!, ...prev.slice(0, 9)]);
    setSpendWill(false);
    setIgnorePain(false);

    if (isLive) {
      void appendRoomLog('check', result.summaryText);
    } else {
      appendCombatLog('check', result.summaryText);
    }
  };

  const latest = history[0] ?? null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      className="max-h-[92dvh] w-[min(96vw,44rem)] overflow-y-auto"
    >
      <div className="flex items-center justify-between border-b border-[#283142] bg-[#1c222e] px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Dices className="h-5 w-5 text-amber-400" aria-hidden="true" />
          <h2 id={titleId} className="text-lg font-bold text-slate-100">
            Prove Fuori Combattimento
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Chiudi prove fuori combattimento"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#303a4f] bg-[#151922] text-slate-300 hover:bg-[#262f40] hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="space-y-4 p-5">
        {/* Actor switcher */}
        <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#283142] bg-[#10141c] p-1">
          <button
            type="button"
            onClick={() => setActorKind('trainer')}
            className={`min-h-9 rounded-lg text-xs font-bold transition-colors ${
              actorKind === 'trainer'
                ? 'bg-[#e5484d] text-white'
                : 'text-slate-300 hover:bg-[#1c222e]'
            }`}
          >
            Allenatore ({trainer.name})
          </button>
          <button
            type="button"
            disabled={team.length === 0}
            onClick={() => setActorKind('pokemon')}
            className={`min-h-9 rounded-lg text-xs font-bold transition-colors disabled:opacity-40 ${
              actorKind === 'pokemon'
                ? 'bg-[#e5484d] text-white'
                : 'text-slate-300 hover:bg-[#1c222e]'
            }`}
          >
            Pokémon ({team.length})
          </button>
        </div>

        {/* Presets for Trainer */}
        {actorKind === 'trainer' && (
          <div className="flex flex-wrap gap-1.5">
            {TRAINER_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setTrainerAttr(preset.attr);
                  setTrainerSkill(preset.skill);
                  setContextLabel(preset.label.split(' (')[0]);
                }}
                className="rounded-md border border-[#303a4f] bg-[#151922] px-2 py-1 text-[11px] font-medium text-slate-300 hover:border-amber-400/50 hover:text-amber-200"
              >
                {preset.label}
              </button>
            ))}
          </div>
        )}

        {/* Selectors */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {actorKind === 'pokemon' && (
            <div className="sm:col-span-2">
              <label
                htmlFor="check-pkmn"
                className="mb-1 block text-xs font-medium text-slate-300"
              >
                Pokémon che effettua la prova
              </label>
              <select
                id="check-pkmn"
                value={selectedPokemon?.instanceId ?? ''}
                onChange={(e) => setSelectedPokemonId(e.target.value)}
                className="w-full rounded-lg border border-[#303a4f] bg-[#10141c] px-3 py-2 text-sm text-slate-100"
              >
                {team.map((p) => (
                  <option key={p.instanceId} value={p.instanceId}>
                    {p.nickname} (PV {p.currentWill})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label
              htmlFor="check-attr"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              Attributo / Tratto
            </label>
            {actorKind === 'trainer' ? (
              <select
                id="check-attr"
                value={trainerAttr}
                onChange={(e) =>
                  setTrainerAttr(e.target.value as TrainerAttrKey)
                }
                className="w-full rounded-lg border border-[#303a4f] bg-[#10141c] px-3 py-2 text-sm text-slate-100"
              >
                {TRAINER_ATTR_LIST.map((k) => {
                  const val =
                    k === 'will'
                      ? trainerDerived.maxWill
                      : k === 'strength' ||
                          k === 'dexterity' ||
                          k === 'vitality' ||
                          k === 'insight'
                        ? trainer[k]
                        : (trainer.socialAttributes?.[k] ?? 1);
                  return (
                    <option key={k} value={k}>
                      {TRAINER_ATTR_LABELS_IT[k]} ({val})
                    </option>
                  );
                })}
              </select>
            ) : (
              <select
                id="check-attr"
                value={pokemonAttr}
                onChange={(e) =>
                  setPokemonAttr(e.target.value as AttributeOrTraitKey)
                }
                className="w-full rounded-lg border border-[#303a4f] bg-[#10141c] px-3 py-2 text-sm text-slate-100"
              >
                {POKEMON_ATTR_LIST.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.label}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label
              htmlFor="check-skill"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              Abilità
            </label>
            {actorKind === 'trainer' ? (
              <select
                id="check-skill"
                value={trainerSkill}
                onChange={(e) => setTrainerSkill(e.target.value)}
                className="w-full rounded-lg border border-[#303a4f] bg-[#10141c] px-3 py-2 text-sm text-slate-100"
              >
                <option value="none">— Nessuna Abilità (0) —</option>
                {TRAINER_SKILL_GROUPS.map((g) => (
                  <optgroup key={g.title} label={g.title}>
                    {g.items.map((it) => (
                      <option key={it.key} value={it.key}>
                        {it.label} ({trainer.skills?.[it.key] ?? 0})
                      </option>
                    ))}
                  </optgroup>
                ))}
                {(trainer.extraSkills ?? []).length > 0 && (
                  <optgroup label="Abilità Extra">
                    {(trainer.extraSkills ?? []).map((ex) => (
                      <option key={ex.id} value={`extra:${ex.id}`}>
                        {ex.name} ({ex.value})
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            ) : (
              <select
                id="check-skill"
                value={pokemonSkill}
                onChange={(e) =>
                  setPokemonSkill(e.target.value as PokemonSkillKey | 'none')
                }
                className="w-full rounded-lg border border-[#303a4f] bg-[#10141c] px-3 py-2 text-sm text-slate-100"
              >
                <option value="none">— Nessuna Abilità (0) —</option>
                {POKEMON_SKILL_LIST.map((it) => (
                  <option key={it.key} value={it.key}>
                    {it.label} ({selectedPokemon?.skills[it.key] ?? 0})
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label
              htmlFor="check-diff"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              Difficoltà (Successi richiesti)
            </label>
            <input
              id="check-diff"
              type="number"
              min={1}
              max={10}
              value={difficulty}
              onChange={(e) =>
                setDifficulty(Math.min(10, Math.max(1, Number(e.target.value) || 1)))
              }
              className="font-mono-num w-full rounded-lg border border-[#303a4f] bg-[#10141c] px-3 py-2 text-sm text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="check-mod"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              Dadi Extra / Penalità (−5..+5)
            </label>
            <input
              id="check-mod"
              type="number"
              min={-5}
              max={5}
              value={extraDice}
              onChange={(e) =>
                setExtraDice(Math.min(5, Math.max(-5, Number(e.target.value) || 0)))
              }
              className="font-mono-num w-full rounded-lg border border-[#303a4f] bg-[#10141c] px-3 py-2 text-sm text-slate-100"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="check-context"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              Contesto / Azione (opzionale, appare nel Log)
            </label>
            <input
              id="check-context"
              type="text"
              value={contextLabel}
              onChange={(e) => setContextLabel(e.target.value)}
              placeholder="Es. Esplorazione grotta, Allenamento resistenza, Cucina..."
              className="w-full rounded-lg border border-[#303a4f] bg-[#10141c] px-3 py-2 text-sm text-slate-100"
            />
          </div>
        </div>

        {/* Will Point options */}
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#283142] bg-[#10141c] px-3.5 py-2.5 text-xs">
          <label className="inline-flex items-center gap-1.5 text-slate-200">
            <input
              type="checkbox"
              checked={spendWill}
              onChange={(e) => setSpendWill(e.target.checked)}
              className="h-4 w-4 rounded accent-sky-400"
            />
            <Zap className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
            <span>Spendi 1 PV (+1 successo automatico)</span>
          </label>
          <label className="inline-flex items-center gap-1.5 text-slate-200">
            <input
              type="checkbox"
              checked={ignorePain}
              onChange={(e) => setIgnorePain(e.target.checked)}
              className="h-4 w-4 rounded accent-amber-400"
            />
            <span>Spendi 1 PV (ignora Dolore)</span>
          </label>
        </div>

        <button
          type="button"
          onClick={handleRoll}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#e5484d] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#f2555a]"
        >
          <Dices className="h-4 w-4" aria-hidden="true" />
          <span>
            Tira Prova{isLive ? ' (invia al Log Live)' : ''}
          </span>
        </button>

        {latest && (
          <div
            className={`space-y-2 rounded-xl border p-4 ${
              latest.succeeded
                ? 'border-emerald-500/45 bg-emerald-500/10'
                : 'border-red-500/45 bg-red-500/10'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-100">
                {latest.actorName} — {latest.attributeLabel}
                {latest.skillLabel !== 'Nessuna' ? ` + ${latest.skillLabel}` : ''}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-bold ${
                  latest.succeeded
                    ? 'bg-emerald-500/25 text-emerald-200'
                    : 'bg-red-500/25 text-red-200'
                }`}
              >
                {latest.isCriticalSuccess && (
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                )}
                {latest.netSuccesses} / {latest.requiredSuccesses} succ.
              </span>
            </div>
            <DiceTray dice={latest.diceRoll.dice} label="Risultato d6" />
            <p className="text-xs text-slate-200">{latest.summaryText}</p>
          </div>
        )}

        {history.length > 1 && (
          <div className="space-y-1.5 border-t border-[#283142] pt-3">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Prove recenti
            </h3>
            <ul className="space-y-1 text-xs text-slate-300">
              {history.slice(1, 5).map((h, idx) => (
                <li
                  key={idx}
                  className="rounded-lg border border-[#202736] bg-[#10141c] px-2.5 py-1.5"
                >
                  {h.summaryText}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </dialog>
  );
}
