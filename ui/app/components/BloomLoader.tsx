/**
 * Marca BLOOM e estado de carregamento.
 *
 * Geometria extraída de `design/BLOOM_Design_System.html`, seção
 * "The primary mark in use" — NÃO da seção "CONSTRUCTION · 48 GRID".
 * A construção mostra 4 anéis concêntricos para explicar o desenho; a marca
 * em uso tem **2 anéis (1 e .6) mais o ponto do filamento**, traço 1.9.
 *
 * Loading = a bulb respirando. NUNCA spinner.
 */

import React from 'react';
import { useBloomTheme } from '../theme/bloom-tokens';

const BULB_PATH =
  'M24 5.2C24 5.2 39.6 14.2 39.6 27.8C39.6 36.9 32.6 43 24 43C15.4 43 8.4 36.9 8.4 27.8C8.4 14.2 24 5.2 24 5.2Z';
/** Anéis da marca primária. */
const RINGS = [1, 0.6];
/** Anéis da construção, usados só na animação de respiração. */
const BREATHING_RINGS = [1, 0.72, 0.46, 0.22];

interface MarkProps {
  size?: number;
  color?: string;
}

/**
 * Marca primária estática: 2 anéis + filamento.
 * Abaixo de 16 px colapsa para um bulbo sólido (regra do design system).
 */
export const BloomMark = ({ size = 24, color }: MarkProps) => {
  const { tokens } = useBloomTheme();
  const stroke = color ?? tokens.primary;
  const collapsed = size < 16;

  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" style={{ flexShrink: 0 }}>
      <g
        stroke={stroke}
        fill={collapsed ? stroke : 'none'}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {(collapsed ? [1] : RINGS).map((s) => (
          <path
            key={s}
            d={BULB_PATH}
            transform={s === 1 ? undefined : `translate(24 31) scale(${s}) translate(-24 -31)`}
          />
        ))}
        {!collapsed && <circle cx="24" cy="30.5" r="2.3" fill={stroke} stroke="none" />}
      </g>
    </svg>
  );
};

/**
 * Lockup horizontal — marca + wordmark.
 * `font: 700 34px/1 Roboto`, `letter-spacing: .16em`, gap 16 px.
 */
export const BloomLockup = ({ size = 34 }: { size?: number }) => {
  const { tokens } = useBloomTheme();
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
      <BloomMark size={size + 6} />
      <span
        style={{
          font: `700 ${size}px/1 Roboto`,
          letterSpacing: '0.16em',
          color: tokens.text,
          whiteSpace: 'nowrap',
        }}
      >
        BLOOM
      </span>
    </div>
  );
};

/** A bulb respirando — anéis de fora para dentro, 60 ms de defasagem. */
export const BloomLoader = ({
  size = 48,
  label = 'Loading',
}: {
  size?: number;
  label?: string;
}) => {
  const { tokens } = useBloomTheme();

  return (
    <div role="status" aria-label={label} style={{ display: 'inline-flex', color: tokens.primary }}>
      <style>{`
        @keyframes bloom-breathe {
          0%, 100% { opacity: .3;  transform: scale(.94); }
          50%      { opacity: 1;   transform: scale(1); }
        }
        @keyframes bloom-breathe-opacity { 0%,100% { opacity:.4 } 50% { opacity:1 } }
        .bloom-ring { transform-origin: 24px 31px; animation: bloom-breathe 1800ms ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .bloom-ring { animation-name: bloom-breathe-opacity; transform: none; }
        }
      `}</style>
      <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
        <g
          stroke="currentColor"
          fill="none"
          strokeWidth={1.9}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {BREATHING_RINGS.map((s, i) => (
            <path
              key={s}
              className="bloom-ring"
              d={BULB_PATH}
              transform={s === 1 ? undefined : `translate(24 31) scale(${s}) translate(-24 -31)`}
              style={{ animationDelay: `${i * 60}ms` }}
            />
          ))}
          <circle cx="24" cy="30.5" r="2.3" fill="currentColor" stroke="none" />
        </g>
      </svg>
    </div>
  );
};
