/**
 * Marca BLOOM v2 — "Cebola inteira" (specs/ui-redesign-v2.md §10).
 * Cinco camadas que nascem na base e convergem na ponta: as mesmas cinco
 * camadas que o produto analisa, de fora para dentro.
 *
 * O roxo é cor de MARCA (mark, loader e a cebola da tela). Interação é do Strato.
 */

import { useCurrentTheme } from '@dynatrace/strato-components/core';
import Colors from '@dynatrace/strato-design-tokens/colors';
import React from 'react';
import { LAYER_REGIONS, MARK_PATH, ROOTS_PATH } from './onionGeometry';

export const BRAND = { light: '#7C5CFC', dark: '#9B87FF' } as const;

export const useBrandColor = () => (useCurrentTheme() === 'dark' ? BRAND.dark : BRAND.light);

export const BloomMark = ({ size = 24, color }: { size?: number; color?: string }) => {
  const theme = useBrandColor();
  const brand = color ?? theme;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false" style={{ flexShrink: 0 }}>
      <path fill={brand} fillRule="evenodd" d={MARK_PATH} />
      <path fill="none" stroke={brand} strokeWidth={2.2} strokeLinecap="round" d={ROOTS_PATH} />
    </svg>
  );
};

/**
 * Loader — "a análise descasca a cebola": uma onda de opacidade entra da
 * casca externa até o miolo (160 ms por camada), a mesma direção em que o
 * produto analisa. Com movimento reduzido fica parado; o ProgressBar
 * indeterminado carrega a informação de atividade.
 */
export const BloomLoader = ({ size = 48, label }: { size?: number; label: string }) => {
  const brand = useBrandColor();
  return (
    <span role="img" aria-label={label} style={{ display: 'inline-flex' }}>
      <style>{`
        @keyframes bloom-layer { 0%, 100% { opacity: .22 } 35% { opacity: 1 } 70% { opacity: .22 } }
        .bloom-layer { animation: bloom-layer 1600ms ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) { .bloom-layer { animation: none; opacity: 1; } }
      `}</style>
      <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
        {LAYER_REGIONS.map((d, i) => (
          <path
            key={i}
            className="bloom-layer"
            d={d}
            fillRule="evenodd"
            fill={brand}
            stroke={Colors.Background.Surface.Default}
            strokeWidth={1}
            style={{ animationDelay: `${i * 160}ms` }}
          />
        ))}
        <path fill="none" stroke={brand} strokeWidth={2.2} strokeLinecap="round" d={ROOTS_PATH} />
      </svg>
    </span>
  );
};
