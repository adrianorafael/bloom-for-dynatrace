/**
 * OnionMap — a cebola de 5 camadas, de fora para dentro (specs/ui-redesign-v2.md §9).
 *
 * Único SVG próprio da tela: nenhum chart Strato codifica contenção
 * concêntrica ordinal (top-list reordena e esconde zeros; pie/tree-map
 * perdem a ordem). Construído só com tokens Strato + a cor de marca.
 *
 * Codificação (nunca só por cor):
 *  - preenchimento = participação na penalidade aberta (texto na lista)
 *  - hachura = sem medição (Chip "Sem medição" na lista, "?" no anel)
 *  - contorno tracejado = parcial ("n de m detectores mediram" na lista)
 *  - pílula = nº de achados abertos; vermelha se há crítico
 *
 * A11y: o SVG é aria-hidden; a lista de escopos ao lado é o controle de
 * teclado e o espelho em texto. As regiões são alvos de mouse redundantes.
 */

import { useId } from '@dynatrace/strato-components/core';
import Colors from '@dynatrace/strato-design-tokens/colors';
import React from 'react';
import type { LayerView } from '../state/selectors';
import type { LayerName } from '../state/types';
import { useBrandColor } from './BloomMark';
import { LABEL_CENTERS, LAYER_REGIONS, ROOTS_PATH, SHELLS } from './onionGeometry';

interface Props {
  layers: LayerView[];
  selected: LayerName | null;
  hovered?: LayerName | null;
  onHover?: (layer: LayerName | null) => void;
  onSelect?: (layer: LayerName | null) => void;
  /** Largura em px; altura proporcional (264×280). */
  size?: number;
  /** Mini-cebola: sem pílulas, sem eventos. */
  decorative?: boolean;
  titleOf?: (l: LayerView) => string;
}

const SCALE = 7;
const TX = -36;
const TY = -17.5;
const toPx = ([x, y]: [number, number]): [number, number] => [x * SCALE + TX, y * SCALE + TY];

export const OnionMap = ({ layers, selected, hovered, onHover, onSelect, size = 264, decorative, titleOf }: Props) => {
  const brand = useBrandColor();
  const hatchId = `onion-hatch-${useId()}`.replace(/:/g, '');
  const maxShare = Math.max(0, ...layers.map((l) => l.share));
  const interactive = !decorative && !!onSelect;

  const fillOf = (l: LayerView) => {
    if (l.state === 'blind') return `url(#${hatchId})`;
    if (l.share <= 0) return Colors.Background.Container.Neutral.Emphasized;
    return brand;
  };
  const baseOpacity = (l: LayerView) =>
    l.state === 'blind' || l.share <= 0 ? 1 : 0.16 + 0.84 * (maxShare > 0 ? l.share / maxShare : 0);
  // Foco + contexto: com uma camada selecionada, as outras recuam.
  const opacityOf = (l: LayerView) => (selected && l.layer !== selected ? baseOpacity(l) * 0.4 : baseOpacity(l));

  return (
    <svg
      viewBox="0 0 264 280"
      width="100%"
      style={{ maxWidth: size, display: 'block', margin: '0 auto' }}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        {/* Usado dentro do grupo scale(7): passo 6 px e traço 1,5 px na tela. */}
        <pattern id={hatchId} width={6 / SCALE} height={6 / SCALE} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width={6 / SCALE} height={6 / SCALE} fill={Colors.Background.Surface.Default} />
          <line x1="0" y1="0" x2="0" y2={6 / SCALE} stroke={Colors.Border.Neutral.Accent} strokeWidth={1.5 / SCALE} />
        </pattern>
      </defs>

      <g transform={`translate(${TX} ${TY}) scale(${SCALE})`}>
        {/* Raízes: decorativas, garantem que a figura leia como cebola. */}
        <path d={ROOTS_PATH} fill="none" stroke={Colors.Border.Neutral.Accent} strokeWidth={6 / SCALE} strokeLinecap="round" />
        {layers.map((l, i) => (
          <path
            key={l.layer}
            d={LAYER_REGIONS[i]}
            fillRule="evenodd"
            fill={fillOf(l)}
            fillOpacity={opacityOf(l)}
            stroke={Colors.Border.Neutral.Accent}
            strokeWidth={1}
            strokeDasharray={l.state === 'partial' ? '4 3' : undefined}
            vectorEffect="non-scaling-stroke"
            style={{ cursor: interactive ? 'pointer' : 'default' }}
            onClick={interactive ? () => onSelect?.(selected === l.layer ? null : l.layer) : undefined}
            onMouseEnter={interactive ? () => onHover?.(l.layer) : undefined}
            onMouseLeave={interactive ? () => onHover?.(null) : undefined}
          >
            {titleOf && !decorative && <title>{titleOf(l)}</title>}
          </path>
        ))}
        {/* Contorno de hover/seleção por cima de tudo (o traço não fica sob a casca vizinha). */}
        {layers.map((l, i) =>
          l.layer === selected || l.layer === hovered ? (
            <g key={`hl-${l.layer}`} pointerEvents="none">
              {/* Halo na cor da superfície: separa o contorno do roxo vizinho. */}
              {l.layer === selected && (
                <path d={LAYER_REGIONS[i]} fillRule="evenodd" fill="none" stroke={Colors.Background.Surface.Default} strokeWidth={7} vectorEffect="non-scaling-stroke" />
              )}
              <path
                d={LAYER_REGIONS[i]}
                fillRule="evenodd"
                fill="none"
                stroke={Colors.Border.Primary.Accent}
                strokeWidth={l.layer === selected ? 3 : 2}
                vectorEffect="non-scaling-stroke"
              />
            </g>
          ) : null,
        )}
        {/* Contorno externo sempre nítido. */}
        <path d={SHELLS[0]} fill="none" stroke={Colors.Border.Neutral.Accent} strokeWidth={1} vectorEffect="non-scaling-stroke" pointerEvents="none" />
      </g>

      {!decorative &&
        layers.map((l, i) => {
          const [cx, cy] = toPx(LABEL_CENTERS[i]);
          const critical = l.criticals > 0 && l.state !== 'blind';
          return (
            <g key={`pill-${l.layer}`} pointerEvents="none">
              <circle
                cx={cx}
                cy={cy}
                r={10}
                fill={critical ? Colors.Charts.Status.Critical.Default : Colors.Background.Surface.Default}
                stroke={critical ? Colors.Charts.Status.Critical.Default : Colors.Border.Neutral.Accent}
                strokeWidth={1}
              />
              <text
                x={cx}
                y={cy}
                textAnchor="middle"
                dominantBaseline="central"
                style={{ font: '600 12px/1 Roboto, sans-serif', fontVariantNumeric: 'tabular-nums' }}
                fill={critical ? '#ffffff' : Colors.Text.Neutral.Default}
              >
                {l.state === 'blind' ? '?' : l.count}
              </text>
            </g>
          );
        })}
    </svg>
  );
};
