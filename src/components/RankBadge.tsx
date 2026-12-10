import { RANK_CONFIGS } from '../engine';
import type { RankId } from '../types';

interface RankBadgeProps {
  rank: RankId;
  showTier?: boolean;
}

export function RankBadge({ rank, showTier = false }: RankBadgeProps) {
  const cfg = RANK_CONFIGS[rank];

  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-[#303a4f] bg-[#1b212d] px-2.5 py-1 text-xs font-semibold text-slate-100">
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-3.5 w-3.5 shrink-0"
      >
        <circle cx="12" cy="12" r="10" fill="#10141c" stroke="#475569" strokeWidth="1.5" />
        <path d="M2.5 12a9.5 9.5 0 0 1 19 0h-19Z" fill={cfg.color} />
        <rect x="2" y="11" width="20" height="2" fill="#0d1015" />
        <circle cx="12" cy="12" r="3.2" fill="#0d1015" />
        <circle cx="12" cy="12" r="1.8" fill="#f1f5f9" />
      </svg>
      <span>{cfg.nameIt}</span>
      {showTier && (
        <span className="font-mono-num text-[11px] text-slate-400">
          R{cfg.tier}
        </span>
      )}
    </span>
  );
}
