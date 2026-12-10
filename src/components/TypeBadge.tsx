import type { PokemonType, TypeChart } from '../types';

const FALLBACK_TYPES: Record<PokemonType, { nameIt: string; color: string }> = {
  Normal: { nameIt: 'Normale', color: '#9ca3af' },
  Bug: { nameIt: 'Coleottero', color: '#84cc16' },
  Dark: { nameIt: 'Buio', color: '#64748b' },
  Dragon: { nameIt: 'Drago', color: '#6366f1' },
  Electric: { nameIt: 'Elettro', color: '#eab308' },
  Fairy: { nameIt: 'Folletto', color: '#ec4899' },
  Fight: { nameIt: 'Lotta', color: '#c2410c' },
  Fire: { nameIt: 'Fuoco', color: '#ef4444' },
  Flying: { nameIt: 'Volante', color: '#60a5fa' },
  Ghost: { nameIt: 'Spettro', color: '#818cf8' },
  Grass: { nameIt: 'Erba', color: '#22c55e' },
  Ground: { nameIt: 'Terra', color: '#d97706' },
  Ice: { nameIt: 'Ghiaccio', color: '#06b6d4' },
  Poison: { nameIt: 'Veleno', color: '#c084fc' },
  Psychic: { nameIt: 'Psico', color: '#f43f5e' },
  Rock: { nameIt: 'Roccia', color: '#a8a29e' },
  Steel: { nameIt: 'Acciaio', color: '#94a3b8' },
  Water: { nameIt: 'Acqua', color: '#3b82f6' },
};

interface TypeBadgeProps {
  type: PokemonType;
  typeChart?: TypeChart;
  size?: 'sm' | 'md';
}

export function TypeBadge({ type, typeChart, size = 'md' }: TypeBadgeProps) {
  const entry = typeChart?.[type] ?? FALLBACK_TYPES[type];
  const color = entry?.color ?? '#94a3b8';
  const label = entry?.nameIt ?? type;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md font-medium tracking-wide text-slate-100 ${
        size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs'
      }`}
      style={{
        backgroundColor: `color-mix(in oklab, ${color} 20%, #151922)`,
        border: '1px solid #303a4f',
      }}
    >
      <span
        aria-hidden="true"
        className="h-2 w-2 shrink-0 rounded-full"
        style={{ backgroundColor: color }}
      />
      <span>{label}</span>
    </span>
  );
}
