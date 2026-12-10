import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { POKEROLE_NATURES_IT, RANK_CONFIGS, RANK_ORDER } from '../engine';
import { useGameStore } from '../store/useGameStore';
import { useRoomStore } from '../store/useRoomStore';
import type { RankId, TrainerAgeGroup } from '../types';
import { RankBadge } from './RankBadge';

interface TrainerDialogProps {
  open: boolean;
  onClose: () => void;
}

const AGE_OPTIONS: Array<{ id: TrainerAgeGroup; label: string }> = [
  { id: 'child', label: 'Bambino (+0 Attr / +0 Soc)' },
  { id: 'teen', label: 'Adolescente (+2 Attr / +2 Soc)' },
  { id: 'adult', label: 'Adulto (+4 Attr / +4 Soc)' },
  { id: 'senior', label: 'Anziano (+3 Attr / +6 Soc)' },
];

export function TrainerDialog({ open, onClose }: TrainerDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const trainer = useGameStore((s) => s.trainer);
  const updateTrainer = useGameStore((s) => s.updateTrainer);
  const defenseMode = useGameStore((s) => s.defenseMode);
  const setDefenseMode = useGameStore((s) => s.setDefenseMode);

  const roomStatus = useRoomStore((s) => s.status);
  const roomDoc = useRoomStore((s) => s.roomDoc);
  const setRoomDefenseMode = useRoomStore((s) => s.setRoomDefenseMode);
  const isRoomLive = Boolean(
    roomDoc && (roomStatus === 'connected' || roomStatus === 'reconnecting'),
  );
  const activeDefenseMode =
    isRoomLive && roomDoc ? roomDoc.defenseMode : defenseMode;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const totalHp = 4 + trainer.vitality;
  const totalWill = 3 + trainer.insight;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      className="max-h-[90dvh] overflow-y-auto"
    >
      <div className="flex items-center justify-between border-b border-[#283142] bg-[#1c222e] px-5 py-4">
        <div className="flex items-center gap-3">
          <h2 id={titleId} className="text-lg font-bold text-slate-100">
            Scheda Allenatore
          </h2>
          <RankBadge rank={trainer.rank} />
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Chiudi scheda Allenatore"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#303a4f] bg-[#151922] text-slate-300 hover:bg-[#262f40] hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="space-y-5 p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="trainer-name"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              Nome Allenatore
            </label>
            <input
              id="trainer-name"
              type="text"
              value={trainer.name}
              onChange={(e) => updateTrainer({ name: e.target.value })}
              className="w-full rounded-lg border border-[#303a4f] bg-[#10141c] px-3 py-2 text-sm text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="trainer-concept"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              Concetto / Ruolo
            </label>
            <input
              id="trainer-concept"
              type="text"
              value={trainer.concept}
              onChange={(e) => updateTrainer({ concept: e.target.value })}
              className="w-full rounded-lg border border-[#303a4f] bg-[#10141c] px-3 py-2 text-sm text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="trainer-rank"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              Rango Allenatore
            </label>
            <select
              id="trainer-rank"
              value={trainer.rank}
              onChange={(e) =>
                updateTrainer({ rank: e.target.value as RankId })
              }
              className="w-full rounded-lg border border-[#303a4f] bg-[#10141c] px-3 py-2 text-sm text-slate-100"
            >
              {RANK_ORDER.map((r) => (
                <option key={r} value={r}>
                  {RANK_CONFIGS[r].nameIt} (Limite Abilità {RANK_CONFIGS[r].skillLimit})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="trainer-age"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              Fascia d&apos;Età
            </label>
            <select
              id="trainer-age"
              value={trainer.ageGroup}
              onChange={(e) =>
                updateTrainer({ ageGroup: e.target.value as TrainerAgeGroup })
              }
              className="w-full rounded-lg border border-[#303a4f] bg-[#10141c] px-3 py-2 text-sm text-slate-100"
            >
              {AGE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="trainer-nature"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              Natura
            </label>
            <select
              id="trainer-nature"
              value={trainer.nature}
              onChange={(e) => updateTrainer({ nature: e.target.value })}
              className="w-full rounded-lg border border-[#303a4f] bg-[#10141c] px-3 py-2 text-sm text-slate-100"
            >
              {POKEROLE_NATURES_IT.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div>
            <label
              htmlFor="trainer-str"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              Forza (1-5)
            </label>
            <input
              id="trainer-str"
              type="number"
              min={1}
              max={5}
              value={trainer.strength}
              onChange={(e) =>
                updateTrainer({
                  strength: Math.min(5, Math.max(1, Number(e.target.value) || 1)),
                })
              }
              className="font-mono-num w-full rounded-lg border border-[#303a4f] bg-[#10141c] px-3 py-2 text-sm text-slate-100"
            />
          </div>
          <div>
            <label
              htmlFor="trainer-dex"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              Destrezza (1-5)
            </label>
            <input
              id="trainer-dex"
              type="number"
              min={1}
              max={5}
              value={trainer.dexterity}
              onChange={(e) =>
                updateTrainer({
                  dexterity: Math.min(5, Math.max(1, Number(e.target.value) || 1)),
                })
              }
              className="font-mono-num w-full rounded-lg border border-[#303a4f] bg-[#10141c] px-3 py-2 text-sm text-slate-100"
            />
          </div>
          <div>
            <label
              htmlFor="trainer-vit"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              Vitalità (1-5)
            </label>
            <input
              id="trainer-vit"
              type="number"
              min={1}
              max={5}
              value={trainer.vitality}
              onChange={(e) =>
                updateTrainer({
                  vitality: Math.min(5, Math.max(1, Number(e.target.value) || 1)),
                })
              }
              className="font-mono-num w-full rounded-lg border border-[#303a4f] bg-[#10141c] px-3 py-2 text-sm text-slate-100"
            />
          </div>
          <div>
            <label
              htmlFor="trainer-ins"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              Percezione (1-5)
            </label>
            <input
              id="trainer-ins"
              type="number"
              min={1}
              max={5}
              value={trainer.insight}
              onChange={(e) =>
                updateTrainer({
                  insight: Math.min(5, Math.max(1, Number(e.target.value) || 1)),
                })
              }
              className="font-mono-num w-full rounded-lg border border-[#303a4f] bg-[#10141c] px-3 py-2 text-sm text-slate-100"
            />
          </div>
          <div>
            <label
              htmlFor="trainer-throw"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              Abilità Lancio
            </label>
            <input
              id="trainer-throw"
              type="number"
              min={0}
              max={5}
              value={trainer.throwSkill}
              onChange={(e) =>
                updateTrainer({
                  throwSkill: Math.min(5, Math.max(0, Number(e.target.value) || 0)),
                })
              }
              className="font-mono-num w-full rounded-lg border border-[#303a4f] bg-[#10141c] px-3 py-2 text-sm text-slate-100"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-[#283142] bg-[#10141c] px-3 py-2">
            <div className="text-xs text-slate-400">PS Totali (4 + Vit)</div>
            <div className="font-mono-num text-base font-bold text-slate-100">
              {totalHp}
            </div>
          </div>
          <div className="rounded-lg border border-[#283142] bg-[#10141c] px-3 py-2">
            <div className="text-xs text-slate-400">PV Totali (3 + Per)</div>
            <div className="font-mono-num text-base font-bold text-slate-100">
              {totalWill}
            </div>
          </div>
          <div>
            <label
              htmlFor="trainer-badges"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              Medaglie
            </label>
            <input
              id="trainer-badges"
              type="number"
              min={0}
              max={18}
              value={trainer.badges}
              onChange={(e) =>
                updateTrainer({
                  badges: Math.min(18, Math.max(0, Number(e.target.value) || 0)),
                })
              }
              className="font-mono-num w-full rounded-lg border border-[#303a4f] bg-[#10141c] px-3 py-2 text-sm text-slate-100"
            />
          </div>
          <div>
            <label
              htmlFor="trainer-money"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              Pokédollari
            </label>
            <input
              id="trainer-money"
              type="number"
              min={0}
              step={100}
              value={trainer.money}
              onChange={(e) =>
                updateTrainer({
                  money: Math.max(0, Number(e.target.value) || 0),
                })
              }
              className="font-mono-num w-full rounded-lg border border-[#303a4f] bg-[#10141c] px-3 py-2 text-sm text-slate-100"
            />
          </div>
        </div>

        <div className="rounded-xl border border-[#283142] bg-[#10141c] p-3">
          <label
            htmlFor="trainer-defense-mode"
            className="mb-1 block text-xs font-medium text-slate-300"
          >
            Regola Calcolo Difese (Corebook pag. 27)
          </label>
          <select
            id="trainer-defense-mode"
            value={activeDefenseMode}
            onChange={(e) => {
              const mode = e.target.value as 'videogame' | 'tabletop';
              setDefenseMode(mode);
              if (isRoomLive) {
                void setRoomDefenseMode(mode);
              }
            }}
            className="w-full rounded-lg border border-[#303a4f] bg-[#151922] px-3 py-2 text-sm text-slate-100"
          >
            <option value="videogame">
              Opzione Videogioco (Difesa = Vitalità, Dif. Sp. = Percezione)
            </option>
            <option value="tabletop">
              Opzione da Tavolo (Difesa &amp; Dif. Sp. = Vitalità)
            </option>
          </select>
        </div>

        <p className="text-xs text-slate-400">
          L&apos;abilità <strong>Lancio</strong> e la Destrezza/Forza dell&apos;Allenatore sono usate in Arena per il tiro di precisione nel lancio della Poké Ball (pag. 104 del manuale).
        </p>

        <div className="flex justify-end border-t border-[#283142] pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#e5484d] px-4 py-2 text-sm font-semibold text-white hover:bg-[#f2555a]"
          >
            Salva e Chiudi
          </button>
        </div>
      </div>
    </dialog>
  );
}
