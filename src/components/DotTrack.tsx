import { Minus, Plus } from 'lucide-react';

interface DotTrackProps {
  label: string;
  value: number;
  min: number;
  max: number;
  canIncrement?: boolean;
  canDecrement?: boolean;
  onIncrement?: () => void;
  onDecrement?: () => void;
  readOnly?: boolean;
  helperText?: string;
}

export function DotTrack({
  label,
  value,
  min,
  max,
  canIncrement = true,
  canDecrement = true,
  onIncrement,
  onDecrement,
  readOnly = false,
  helperText,
}: DotTrackProps) {
  const slots = Array.from({ length: max }, (_, idx) => idx + 1);

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-[#283142] bg-[#10141c] px-3 py-2">
      <div className="min-w-0">
        <div className="flex items-baseline gap-2">
          <span className="text-sm font-medium text-slate-100">{label}</span>
          {helperText && (
            <span className="text-[11px] text-slate-400">{helperText}</span>
          )}
        </div>
        <div
          className="mt-1 flex flex-wrap items-center gap-1"
          aria-label={`${label}: ${value} su ${max} (base ${min})`}
        >
          {slots.map((slot) => {
            const isBase = slot <= min;
            const isAllocated = slot > min && slot <= value;
            return (
              <span
                key={slot}
                aria-hidden="true"
                className={`h-2.5 w-2.5 rounded-full border ${
                  isBase
                    ? 'border-[#e5484d] bg-[#e5484d]'
                    : isAllocated
                      ? 'border-[#f0b429] bg-[#f0b429]'
                      : 'border-[#39465e] bg-transparent'
                }`}
              />
            );
          })}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {!readOnly && (
          <button
            type="button"
            onClick={onDecrement}
            disabled={!canDecrement || value <= min}
            aria-label={`Diminuisci ${label}`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#303a4f] bg-[#1c222e] text-slate-200 transition-colors hover:bg-[#262f40] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
        <span className="font-mono-num min-w-[2.5rem] text-center text-sm font-semibold text-slate-100">
          {value}/{max}
        </span>
        {!readOnly && (
          <button
            type="button"
            onClick={onIncrement}
            disabled={!canIncrement || value >= max}
            aria-label={`Aumenta ${label}`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#303a4f] bg-[#1c222e] text-slate-200 transition-colors hover:bg-[#262f40] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
