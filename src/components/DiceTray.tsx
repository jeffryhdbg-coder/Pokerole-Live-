import { Check, Sparkles, X } from 'lucide-react';

interface DiceTrayProps {
  dice: number[];
  mode?: 'standard' | 'chance';
  label?: string;
}

export function DiceTray({ dice, mode = 'standard', label }: DiceTrayProps) {
  if (dice.length === 0) {
    return (
      <div className="rounded-lg border border-[#283142] bg-[#10141c] px-3 py-2 text-xs text-slate-400">
        {label ? `${label}: ` : ''}Nessun dado tirato (0 d6)
      </div>
    );
  }

  const hits =
    mode === 'chance'
      ? dice.filter((d) => d === 6).length
      : dice.filter((d) => d >= 4).length;

  return (
    <div className="space-y-1.5">
      {label && (
        <div className="flex items-center justify-between text-xs text-slate-300">
          <span className="font-medium">{label}</span>
          <span className="font-mono-num text-slate-400">
            {dice.length} d6 →{' '}
            <strong className="text-slate-100">
              {mode === 'chance'
                ? hits > 0
                  ? 'Attivato (6)'
                  : 'Non attivato'
                : `${hits} ${hits === 1 ? 'successo' : 'successi'}`}
            </strong>
          </span>
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        {dice.map((face, idx) => {
          const isSuccess = mode === 'chance' ? face === 6 : face >= 4;
          return (
            <div
              key={`${idx}-${face}`}
              className={`dice-face inline-flex min-w-[2.5rem] items-center justify-center gap-1 rounded-md border px-2 py-1 font-mono-num text-sm font-bold ${
                isSuccess
                  ? mode === 'chance'
                    ? 'border-amber-500/60 bg-amber-500/15 text-amber-200'
                    : 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200'
                  : 'border-[#283142] bg-[#10141c] text-slate-400'
              }`}
              title={`Dado ${idx + 1}: ${face}`}
            >
              <span>{face}</span>
              {isSuccess ? (
                mode === 'chance' ? (
                  <Sparkles className="h-3 w-3 text-amber-300" aria-hidden="true" />
                ) : (
                  <Check className="h-3 w-3 text-emerald-300" aria-hidden="true" />
                )
              ) : (
                <X className="h-2.5 w-2.5 text-slate-600" aria-hidden="true" />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
