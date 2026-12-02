/**
 * Marca BLOOM — "Bulbo com núcleo" (specs/ui-redesign.md §9).
 *
 * Mesma geometria-mãe do bulbo original (path e origem de escala 24,31),
 * mas em massa em vez de traço: faixa externa sólida + núcleo redondo.
 * Lê como "camadas → o que importa no centro" e fica legível em 16 px sem
 * regra de colapso. Fonte: ui/assets/bloom-mark-mono.svg e bloom-icon.svg.
 *
 * O roxo é cor de MARCA, só aqui (mark e loader). Interação é do Strato.
 */

import { useCurrentTheme } from '@dynatrace/strato-components/core';
import React from 'react';

export const BRAND = { light: '#7C5CFC', dark: '#9B87FF' } as const;

/** Faixa externa (bulbo 1,0 − bulbo 0,62, even-odd) + núcleo, viewBox 48. */
const MARK_PATH =
  'M24 7.39C24 7.39 38.04 15.49 38.04 27.73C38.04 35.92 31.74 41.41 24 41.41C16.26 41.41 9.96 35.92 9.96 27.73C9.96 15.49 24 7.39 24 7.39ZM24 16.21C24 16.21 32.7 21.24 32.7 28.82C32.7 33.9 28.8 37.31 24 37.31C19.2 37.31 15.3 33.9 15.3 28.82C15.3 21.24 24 16.21 24 16.21ZM19.32 30.61a4.68 4.68 0 1 0 9.36 0a4.68 4.68 0 1 0 -9.36 0Z';

const OUTER_BAND =
  'M24 7.39C24 7.39 38.04 15.49 38.04 27.73C38.04 35.92 31.74 41.41 24 41.41C16.26 41.41 9.96 35.92 9.96 27.73C9.96 15.49 24 7.39 24 7.39ZM24 16.21C24 16.21 32.7 21.24 32.7 28.82C32.7 33.9 28.8 37.31 24 37.31C19.2 37.31 15.3 33.9 15.3 28.82C15.3 21.24 24 16.21 24 16.21Z';

export const useBrandColor = () => (useCurrentTheme() === 'dark' ? BRAND.dark : BRAND.light);

export const BloomMark = ({ size = 24, color }: { size?: number; color?: string }) => {
  const brand = useBrandColor();
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false" style={{ flexShrink: 0 }}>
      <path fill={color ?? brand} fillRule="evenodd" d={MARK_PATH} />
    </svg>
  );
};

/**
 * Loader de scan: a faixa fica, o núcleo respira. Só usado enquanto
 * "Rodar análise" está em andamento — carga inicial usa Skeleton.
 */
export const BloomLoader = ({ size = 48, label }: { size?: number; label: string }) => {
  const brand = useBrandColor();
  return (
    <span role="img" aria-label={label} style={{ display: 'inline-flex' }}>
      <style>{`
        @keyframes bloom-core { 0%,100% { transform: scale(.7); opacity:.45 } 50% { transform: scale(1.12); opacity:1 } }
        @keyframes bloom-core-fade { 0%,100% { opacity:.45 } 50% { opacity:1 } }
        .bloom-core { transform-origin: 24px 30.61px; animation: bloom-core 1600ms ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) { .bloom-core { animation-name: bloom-core-fade; transform: none; } }
      `}</style>
      <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
        <path fill={brand} fillRule="evenodd" d={OUTER_BAND} />
        <circle className="bloom-core" cx="24" cy="30.61" r="4.68" fill={brand} />
      </svg>
    </span>
  );
};
