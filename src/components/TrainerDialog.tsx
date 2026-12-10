import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Award,
  Check,
  Heart,
  Minus,
  Plus,
  RotateCcw,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  POKEROLE_NATURES_IT,
  RANK_CONFIGS,
  RANK_ORDER,
  STATUS_LABELS_IT,
  TRAINER_AGE_CONFIGS,
  TRAINER_SKILL_GROUPS,
  calculateTrainerDerivedStats,
  normalizeTrainer,
} from '../engine';
import { useGameStore } from '../store/useGameStore';
import { useRoomStore } from '../store/useRoomStore';
import type {
  RankId,
  SocialAttributeKey,
  StatusAilmentId,
  TrainerAgeGroup,
} from '../types';
import { DotTrack } from './DotTrack';
import { RankBadge } from './RankBadge';

interface TrainerDialogProps {
  open: boolean;
  onClose: () => void;
}

type TrainerTab = 'profile' | 'skills' | 'milestones';

const AGE_LIST: TrainerAgeGroup[] = ['child', 'teen', 'adult', 'senior'];

const SOCIAL_ATTRS: Array<{ key: SocialAttributeKey; label: string }> = [
  { key: 'tough', label: 'Grinta' },
  { key: 'cool', label: 'Classe' },
  { key: 'beauty', label: 'Bellezza' },
  { key: 'cute', label: 'Grazia' },
  { key: 'clever', label: 'Acume' },
];

const TRAINER_STATUS_OPTIONS: StatusAilmentId[] = [
  'burn1',
  'paralysis',
  'poison',
  'sleep',
  'confusion',
  'frozen',
];

export function TrainerDialog({ open, onClose }: TrainerDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const rawTrainer = useGameStore((s) => s.trainer);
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

  const trainer = useMemo(() => normalizeTrainer(rawTrainer), [rawTrainer]);
  const derived = useMemo(
    () => calculateTrainerDerivedStats(trainer, activeDefenseMode),
    [trainer, activeDefenseMode],
  );

  const [tab, setTab] = useState<TrainerTab>('profile');
  const [newExtraSkillName, setNewExtraSkillName] = useState('');
  const [newBadgeName, setNewBadgeName] = useState('');
  const [newBadgeGym, setNewBadgeGym] = useState('');
  const [newMilestoneLabel, setNewMilestoneLabel] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const toggleTrainerStatus = (statusId: StatusAilmentId) => {
    const existing = trainer.statuses ?? [];
    const has = existing.some((s) => s.id === statusId);
    const next = has
      ? existing.filter((s) => s.id !== statusId)
      : [...existing, { id: statusId, roundsElapsed: 0, treatmentSuccesses: 0 }];
    updateTrainer({ statuses: next });
  };

  const handleAddExtraSkill = () => {
    const trimmed = newExtraSkillName.trim();
    if (!trimmed) return;
    const next = [
      ...(trainer.extraSkills ?? []),
      { id: `ex-${Date.now()}`, name: trimmed, value: 1 },
    ];
    updateTrainer({ extraSkills: next });
    setNewExtraSkillName('');
  };

  const handleAddBadge = () => {
    const trimmed = newBadgeName.trim();
    if (!trimmed) return;
    const nextList = [
      ...(trainer.badgeList ?? []),
      {
        id: `badge-${Date.now()}`,
        name: trimmed,
        gym: newBadgeGym.trim() || undefined,
      },
    ];
    updateTrainer({
      badgeList: nextList,
      badges: Math.max(trainer.badges, nextList.length),
    });
    setNewBadgeName('');
    setNewBadgeGym('');
  };

  const handleRemoveBadge = (badgeId: string) => {
    const nextList = (trainer.badgeList ?? []).filter((b) => b.id !== badgeId);
    updateTrainer({ badgeList: nextList, badges: nextList.length });
  };

  const handleAddMilestone = () => {
    const trimmed = newMilestoneLabel.trim();
    if (!trimmed) return;
    updateTrainer({
      milestones: [
        ...(trainer.milestones ?? []),
        { id: `ms-${Date.now()}`, label: trimmed, completed: false },
      ],
    });
    setNewMilestoneLabel('');
  };

  const completedMilestones = (trainer.milestones ?? []).filter(
    (m) => m.completed,
  ).length;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      className="max-h-[92dvh] w-[min(96vw,48rem)] overflow-y-auto"
    >
      <div className="sticky top-0 z-10 border-b border-[#283142] bg-[#1c222e]">
        <div className="flex items-center justify-between px-5 py-3.5">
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

        <div
          role="tablist"
          aria-label="Sezioni Scheda Allenatore"
          className="grid grid-cols-3 gap-1 border-t border-[#283142] bg-[#151922] p-1.5"
        >
          {(
            [
              { id: 'profile', label: 'Profilo & Attr.' },
              {
                id: 'skills',
                label: `Abilità (${derived.skillSpent}/${derived.skillBudget})`,
              },
              {
                id: 'milestones',
                label: `Medaglie & Traguardi`,
              },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`min-h-9 rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors ${
                tab === t.id
                  ? 'bg-[#e5484d] text-white'
                  : 'text-slate-300 hover:bg-[#1c222e] hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-5 p-5">
        {tab === 'profile' && (
          <>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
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
                  Idea / Concetto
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
                      {RANK_CONFIGS[r].nameIt} (Limite Abilità{' '}
                      {RANK_CONFIGS[r].skillLimit})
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
                    updateTrainer({
                      ageGroup: e.target.value as TrainerAgeGroup,
                    })
                  }
                  className="w-full rounded-lg border border-[#303a4f] bg-[#10141c] px-3 py-2 text-sm text-slate-100"
                >
                  {AGE_LIST.map((ageId) => (
                    <option key={ageId} value={ageId}>
                      {TRAINER_AGE_CONFIGS[ageId].labelIt}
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

            {/* Vitals & Statuses */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[#283142] bg-[#10141c] p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-semibold text-slate-300">
                    <Heart className="h-3.5 w-3.5 text-[#e5484d]" aria-hidden="true" />
                    PS Allenatore (4 + Vit)
                  </span>
                  <span className="font-mono-num text-sm font-bold text-slate-100">
                    {trainer.currentHp ?? derived.maxHp}/{derived.maxHp}
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      updateTrainer({
                        currentHp: Math.max(
                          0,
                          (trainer.currentHp ?? derived.maxHp) - 1,
                        ),
                      })
                    }
                    aria-label="Riduci PS Allenatore"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#303a4f] bg-[#1c222e] text-slate-200 hover:bg-[#262f40]"
                  >
                    <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateTrainer({
                        currentHp: Math.min(
                          derived.maxHp,
                          (trainer.currentHp ?? derived.maxHp) + 1,
                        ),
                      })
                    }
                    aria-label="Aumenta PS Allenatore"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#303a4f] bg-[#1c222e] text-slate-200 hover:bg-[#262f40]"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateTrainer({
                        currentHp: derived.maxHp,
                        currentWill: derived.maxWill,
                        statuses: [],
                      })
                    }
                    className="ml-auto inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    Riposo
                  </button>
                </div>
                <p className="mt-1.5 text-[11px] text-slate-400">
                  {derived.pain.labelIt} • Dif {derived.defense} / Dif.Sp{' '}
                  {derived.spDefense} • Iniz {derived.baseInitiative} • Evas{' '}
                  {derived.evasionPool}d6
                </p>
              </div>

              <div className="rounded-xl border border-[#283142] bg-[#10141c] p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-semibold text-slate-300">
                    <Zap className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                    Volontà (PV = 3 + Per)
                  </span>
                  <span className="font-mono-num text-sm font-bold text-slate-100">
                    {trainer.currentWill ?? derived.maxWill}/{derived.maxWill}
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      updateTrainer({
                        currentWill: Math.max(
                          0,
                          (trainer.currentWill ?? derived.maxWill) - 1,
                        ),
                      })
                    }
                    aria-label="Riduci PV Allenatore"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#303a4f] bg-[#1c222e] text-slate-200 hover:bg-[#262f40]"
                  >
                    <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateTrainer({
                        currentWill: Math.min(
                          derived.maxWill,
                          (trainer.currentWill ?? derived.maxWill) + 1,
                        ),
                      })
                    }
                    aria-label="Aumenta PV Allenatore"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#303a4f] bg-[#1c222e] text-slate-200 hover:bg-[#262f40]"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {TRAINER_STATUS_OPTIONS.map((stId) => {
                    const active = (trainer.statuses ?? []).some(
                      (s) => s.id === stId,
                    );
                    return (
                      <button
                        key={stId}
                        type="button"
                        onClick={() => toggleTrainerStatus(stId)}
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                          active
                            ? 'border border-amber-400 bg-amber-500/25 text-amber-100'
                            : 'border border-[#283142] bg-[#151922] text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {STATUS_LABELS_IT[stId]}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Physical & Social Attributes */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2 rounded-xl border border-[#283142] bg-[#10141c] p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold uppercase tracking-wider text-slate-300">
                    Attributi Fisici (1–5)
                  </span>
                  <span
                    className={`font-mono-num font-semibold ${
                      derived.attributeSpent > derived.attributeBudget
                        ? 'text-amber-300'
                        : 'text-emerald-300'
                    }`}
                  >
                    Spesi {derived.attributeSpent}/{derived.attributeBudget}
                  </span>
                </div>
                {(
                  [
                    { key: 'strength', label: 'Forza' },
                    { key: 'dexterity', label: 'Destrezza' },
                    { key: 'vitality', label: 'Vitalità' },
                    { key: 'insight', label: 'Percezione' },
                  ] as const
                ).map(({ key, label }) => (
                  <DotTrack
                    key={key}
                    label={label}
                    value={trainer[key]}
                    min={1}
                    max={5}
                    onDecrement={() =>
                      updateTrainer({ [key]: Math.max(1, trainer[key] - 1) })
                    }
                    onIncrement={() =>
                      updateTrainer({ [key]: Math.min(5, trainer[key] + 1) })
                    }
                  />
                ))}
              </div>

              <div className="space-y-2 rounded-xl border border-[#283142] bg-[#10141c] p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold uppercase tracking-wider text-slate-300">
                    Attributi Sociali (1–5)
                  </span>
                  <span
                    className={`font-mono-num font-semibold ${
                      derived.socialSpent > derived.socialBudget
                        ? 'text-amber-300'
                        : 'text-emerald-300'
                    }`}
                  >
                    Spesi {derived.socialSpent}/{derived.socialBudget}
                  </span>
                </div>
                {SOCIAL_ATTRS.map(({ key, label }) => {
                  const cur = trainer.socialAttributes?.[key] ?? 1;
                  const baseSoc = trainer.socialAttributes ?? {
                    tough: 1,
                    cool: 1,
                    beauty: 1,
                    cute: 1,
                    clever: 1,
                  };
                  return (
                    <DotTrack
                      key={key}
                      label={label}
                      value={cur}
                      min={1}
                      max={5}
                      onDecrement={() =>
                        updateTrainer({
                          socialAttributes: {
                            ...baseSoc,
                            [key]: Math.max(1, cur - 1),
                          },
                        })
                      }
                      onIncrement={() =>
                        updateTrainer({
                          socialAttributes: {
                            ...baseSoc,
                            [key]: Math.min(5, cur + 1),
                          },
                        })
                      }
                    />
                  );
                })}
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
          </>
        )}

        {tab === 'skills' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#283142] bg-[#10141c] px-3.5 py-2.5 text-xs">
              <span className="text-slate-300">
                Limite per Rango{' '}
                <strong>{RANK_CONFIGS[trainer.rank].nameIt}</strong>:{' '}
                <strong className="font-mono-num">{derived.skillLimit}</strong>{' '}
                punti per Abilità
              </span>
              <span
                className={`font-mono-num font-bold ${
                  derived.skillSpent > derived.skillBudget
                    ? 'text-amber-300'
                    : 'text-emerald-300'
                }`}
              >
                Punti Abilità: {derived.skillSpent} / {derived.skillBudget}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {TRAINER_SKILL_GROUPS.map((group) => (
                <div
                  key={group.title}
                  className="space-y-2 rounded-xl border border-[#283142] bg-[#10141c] p-3.5"
                >
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    {group.title}
                  </h3>
                  {group.items.map((item) => {
                    const cur = trainer.skills?.[item.key] ?? 0;
                    return (
                      <DotTrack
                        key={item.key}
                        label={item.label}
                        value={cur}
                        min={0}
                        max={derived.skillLimit}
                        onDecrement={() => {
                          const next = Math.max(0, cur - 1);
                          updateTrainer({
                            skills: {
                              ...(trainer.skills ?? {}),
                              [item.key]: next,
                            },
                            ...(item.key === 'throw' ? { throwSkill: next } : {}),
                          });
                        }}
                        onIncrement={() => {
                          const next = Math.min(derived.skillLimit, cur + 1);
                          updateTrainer({
                            skills: {
                              ...(trainer.skills ?? {}),
                              [item.key]: next,
                            },
                            ...(item.key === 'throw' ? { throwSkill: next } : {}),
                          });
                        }}
                      />
                    );
                  })}
                </div>
              ))}
            </div>

            {/* Extra Skills */}
            <div className="space-y-2.5 rounded-xl border border-[#283142] bg-[#10141c] p-3.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Abilità Extra (pag. 26)
              </h3>
              {(trainer.extraSkills ?? []).length === 0 ? (
                <p className="text-xs text-slate-500">
                  Nessuna abilità extra aggiunta (es. Cucina, Guida, Musica,
                  Fotografia).
                </p>
              ) : (
                <div className="space-y-2">
                  {(trainer.extraSkills ?? []).map((ex) => (
                    <div key={ex.id} className="flex items-center gap-2">
                      <div className="flex-1">
                        <DotTrack
                          label={ex.name}
                          value={ex.value}
                          min={0}
                          max={derived.skillLimit}
                          onDecrement={() =>
                            updateTrainer({
                              extraSkills: (trainer.extraSkills ?? []).map((s) =>
                                s.id === ex.id
                                  ? { ...s, value: Math.max(0, s.value - 1) }
                                  : s,
                              ),
                            })
                          }
                          onIncrement={() =>
                            updateTrainer({
                              extraSkills: (trainer.extraSkills ?? []).map((s) =>
                                s.id === ex.id
                                  ? {
                                      ...s,
                                      value: Math.min(
                                        derived.skillLimit,
                                        s.value + 1,
                                      ),
                                    }
                                  : s,
                              ),
                            })
                          }
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          updateTrainer({
                            extraSkills: (trainer.extraSkills ?? []).filter(
                              (s) => s.id !== ex.id,
                            ),
                          })
                        }
                        aria-label={`Rimuovi abilità ${ex.name}`}
                        className="rounded-md border border-[#303a4f] bg-[#1c222e] p-1.5 text-slate-400 hover:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={newExtraSkillName}
                  onChange={(e) => setNewExtraSkillName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddExtraSkill();
                    }
                  }}
                  placeholder="Nuova abilità extra (es. Cucina)..."
                  className="flex-1 rounded-lg border border-[#303a4f] bg-[#151922] px-3 py-1.5 text-xs text-slate-100"
                />
                <button
                  type="button"
                  onClick={handleAddExtraSkill}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#262f40] px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-[#303a4f]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Aggiungi
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'milestones' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="trainer-money"
                  className="mb-1 block text-xs font-medium text-slate-300"
                >
                  Pokédollari (₽)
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
              <div>
                <label
                  htmlFor="trainer-badges"
                  className="mb-1 block text-xs font-medium text-slate-300"
                >
                  Totale Medaglie
                </label>
                <input
                  id="trainer-badges"
                  type="number"
                  min={0}
                  max={18}
                  value={trainer.badges}
                  onChange={(e) =>
                    updateTrainer({
                      badges: Math.min(
                        18,
                        Math.max(0, Number(e.target.value) || 0),
                      ),
                    })
                  }
                  className="font-mono-num w-full rounded-lg border border-[#303a4f] bg-[#10141c] px-3 py-2 text-sm text-slate-100"
                />
              </div>
            </div>

            {/* Astuccio Medaglie */}
            <div className="space-y-2.5 rounded-xl border border-[#283142] bg-[#10141c] p-3.5">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                  <Award className="h-4 w-4" aria-hidden="true" />
                  Astuccio delle Medaglie ({(trainer.badgeList ?? []).length})
                </h3>
              </div>

              {(trainer.badgeList ?? []).length === 0 ? (
                <p className="text-xs text-slate-500">
                  Nessuna medaglia nominata nell&apos;astuccio.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {(trainer.badgeList ?? []).map((b) => (
                    <span
                      key={b.id}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-100"
                    >
                      <Award className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                      <span>
                        {b.name}
                        {b.gym ? ` (${b.gym})` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveBadge(b.id)}
                        aria-label={`Rimuovi ${b.name}`}
                        className="ml-0.5 text-amber-200/70 hover:text-red-300"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-5">
                <input
                  type="text"
                  value={newBadgeName}
                  onChange={(e) => setNewBadgeName(e.target.value)}
                  placeholder="Nome Medaglia (es. Sasso)..."
                  className="rounded-lg border border-[#303a4f] bg-[#151922] px-3 py-1.5 text-xs text-slate-100 sm:col-span-2"
                />
                <input
                  type="text"
                  value={newBadgeGym}
                  onChange={(e) => setNewBadgeGym(e.target.value)}
                  placeholder="Palestra / Città (opz.)"
                  className="rounded-lg border border-[#303a4f] bg-[#151922] px-3 py-1.5 text-xs text-slate-100 sm:col-span-2"
                />
                <button
                  type="button"
                  onClick={handleAddBadge}
                  className="inline-flex items-center justify-center gap-1 rounded-lg bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/30"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Aggiungi
                </button>
              </div>
            </div>

            {/* Traguardi */}
            <div className="space-y-2.5 rounded-xl border border-[#283142] bg-[#10141c] p-3.5">
              <div className="flex items-center justify-between text-xs">
                <h3 className="font-bold uppercase tracking-wider text-slate-300">
                  Traguardi Lega (pag. 30–31)
                </h3>
                <span className="font-mono-num text-emerald-300">
                  {completedMilestones}/{(trainer.milestones ?? []).length}{' '}
                  completati
                </span>
              </div>

              <ul className="space-y-1.5">
                {(trainer.milestones ?? []).map((ms) => (
                  <li
                    key={ms.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#202736] bg-[#151922] px-3 py-2 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        updateTrainer({
                          milestones: (trainer.milestones ?? []).map((m) =>
                            m.id === ms.id
                              ? { ...m, completed: !m.completed }
                              : m,
                          ),
                        })
                      }
                      className="flex flex-1 items-center gap-2 text-left"
                    >
                      <span
                        className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          ms.completed
                            ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                            : 'border-[#303a4f] bg-[#10141c]'
                        }`}
                      >
                        {ms.completed && <Check className="h-3 w-3" aria-hidden="true" />}
                      </span>
                      <span
                        className={
                          ms.completed
                            ? 'text-slate-400 line-through'
                            : 'text-slate-100'
                        }
                      >
                        {ms.label}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateTrainer({
                          milestones: (trainer.milestones ?? []).filter(
                            (m) => m.id !== ms.id,
                          ),
                        })
                      }
                      aria-label={`Rimuovi traguardo ${ms.label}`}
                      className="text-slate-500 hover:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>

              <div className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={newMilestoneLabel}
                  onChange={(e) => setNewMilestoneLabel(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddMilestone();
                    }
                  }}
                  placeholder="Nuovo traguardo personalizzato..."
                  className="flex-1 rounded-lg border border-[#303a4f] bg-[#151922] px-3 py-1.5 text-xs text-slate-100"
                />
                <button
                  type="button"
                  onClick={handleAddMilestone}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#262f40] px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-[#303a4f]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Aggiungi
                </button>
              </div>
            </div>
          </div>
        )}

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
