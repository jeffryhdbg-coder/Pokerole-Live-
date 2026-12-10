import { useEffect, useMemo, useState } from 'react';
import type { PokemonSpecies, PokemonType, TypeChart } from '../types';
import {
  fetchPokemonFormSprite,
  getPokemonFallbackInitials,
  resolvePokemonSpriteSync,
  type PokemonSpriteTarget,
} from '../utils/pokemonSprite';

const FALLBACK_TYPE_COLORS: Record<PokemonType, string> = {
  Normal: '#9ca3af',
  Bug: '#84cc16',
  Dark: '#64748b',
  Dragon: '#6366f1',
  Electric: '#eab308',
  Fairy: '#ec4899',
  Fight: '#c2410c',
  Fire: '#ef4444',
  Flying: '#60a5fa',
  Ghost: '#818cf8',
  Grass: '#22c55e',
  Ground: '#d97706',
  Ice: '#06b6d4',
  Poison: '#c084fc',
  Psychic: '#f43f5e',
  Rock: '#a8a29e',
  Steel: '#94a3b8',
  Water: '#3b82f6',
};

export type PokemonSpriteSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const SIZE_CONFIG: Record<
  PokemonSpriteSize,
  { px: number; boxClass: string; textClass: string }
> = {
  xs: { px: 36, boxClass: 'h-9 w-9 rounded-lg', textClass: 'text-[11px]' },
  sm: { px: 44, boxClass: 'h-11 w-11 rounded-lg', textClass: 'text-xs' },
  md: { px: 56, boxClass: 'h-14 w-14 rounded-xl', textClass: 'text-sm' },
  lg: { px: 64, boxClass: 'h-16 w-16 rounded-xl', textClass: 'text-base' },
  xl: { px: 80, boxClass: 'h-20 w-20 rounded-2xl', textClass: 'text-lg' },
};

export interface PokemonSpriteProps {
  species?: PokemonSpecies | PokemonSpriteTarget | null;
  dexNumber?: number;
  speciesId?: string;
  name?: string;
  form?: string;
  primaryType?: PokemonType;
  typeChart?: TypeChart;
  size?: PokemonSpriteSize;
  priority?: 'high';
  alt?: string;
  className?: string;
}

export function PokemonSprite({
  species,
  dexNumber,
  speciesId,
  name,
  form,
  primaryType,
  typeChart,
  size = 'md',
  priority,
  alt,
  className = '',
}: PokemonSpriteProps) {
  const effectiveDex = dexNumber ?? species?.dexNumber ?? 0;
  const effectiveId =
    speciesId ??
    species?.id ??
    (species && 'speciesId' in species ? species.speciesId : undefined);
  const effectiveName = name ?? species?.name ?? effectiveId ?? 'Pokémon';
  const effectiveForm =
    form ?? (species && 'form' in species ? species.form : undefined);
  const effectiveType: PokemonType =
    primaryType ?? species?.types?.[0] ?? 'Normal';

  const syncResolution = useMemo(
    () =>
      effectiveDex > 0
        ? resolvePokemonSpriteSync({
            dexNumber: effectiveDex,
            id: effectiveId,
            name: effectiveName,
            form: effectiveForm,
          })
        : null,
    [effectiveDex, effectiveId, effectiveName, effectiveForm],
  );

  const [asyncLookup, setAsyncLookup] = useState<{
    slug: string;
    url: string | null;
  } | null>(null);

  useEffect(() => {
    if (!syncResolution?.needsAsyncLookup || !syncResolution.formSlug) {
      return;
    }
    const slug = syncResolution.formSlug;
    let cancelled = false;
    void fetchPokemonFormSprite(slug).then((url) => {
      if (!cancelled) {
        setAsyncLookup({ slug, url });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [syncResolution?.needsAsyncLookup, syncResolution?.formSlug]);

  const candidateUrls = useMemo(() => {
    if (!syncResolution) return [];
    const dynamicUrl =
      syncResolution.formSlug &&
      asyncLookup?.slug === syncResolution.formSlug &&
      asyncLookup.url
        ? asyncLookup.url
        : null;

    if (!dynamicUrl) {
      return syncResolution.urls;
    }

    return [
      dynamicUrl,
      ...syncResolution.urls.filter((u) => u !== dynamicUrl),
    ];
  }, [syncResolution, asyncLookup]);

  const candidateKey = candidateUrls.join('|');
  const [errorProgress, setErrorProgress] = useState<{
    key: string;
    failedCount: number;
  }>({ key: candidateKey, failedCount: 0 });

  const failedCount =
    errorProgress.key === candidateKey ? errorProgress.failedCount : 0;
  const activeUrl =
    failedCount < candidateUrls.length ? candidateUrls[failedCount] : null;

  const sizeCfg = SIZE_CONFIG[size];
  const typeColor =
    typeChart?.[effectiveType]?.color ??
    FALLBACK_TYPE_COLORS[effectiveType] ??
    '#94a3b8';
  const initials = getPokemonFallbackInitials(effectiveName);
  const accessibleAlt = alt ?? `Sprite di ${effectiveName}`;

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden border border-[#283142] bg-[#10141c] select-none ${sizeCfg.boxClass} ${className}`}
      style={{
        backgroundColor: `color-mix(in oklab, ${typeColor} 12%, #10141c)`,
        borderColor: `color-mix(in oklab, ${typeColor} 32%, #283142)`,
      }}
    >
      {activeUrl ? (
        <img
          key={activeUrl}
          src={activeUrl}
          alt={accessibleAlt}
          width={sizeCfg.px}
          height={sizeCfg.px}
          loading={priority === 'high' ? undefined : 'lazy'}
          fetchPriority={priority === 'high' ? 'high' : undefined}
          decoding="async"
          draggable={false}
          onError={() =>
            setErrorProgress((prev) => ({
              key: candidateKey,
              failedCount: (prev.key === candidateKey ? prev.failedCount : 0) + 1,
            }))
          }
          style={{ imageRendering: 'pixelated' }}
          className="h-full w-full object-contain p-0.5"
        />
      ) : (
        <span
          role="img"
          aria-label={accessibleAlt}
          className={`font-display flex h-full w-full flex-col items-center justify-center font-extrabold tracking-tight ${sizeCfg.textClass}`}
          style={{ color: typeColor }}
        >
          <span>{initials}</span>
          {effectiveDex > 0 && size !== 'xs' && (
            <span className="font-mono-num text-[9px] font-semibold opacity-75">
              #{String(syncResolution?.baseDexNumber ?? effectiveDex).padStart(3, '0')}
            </span>
          )}
        </span>
      )}
    </div>
  );
}
