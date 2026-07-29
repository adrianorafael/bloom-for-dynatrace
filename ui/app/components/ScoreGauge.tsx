/**
 * Card do Bloom Score — gauge com contagem de 900 ms e três sub-scores.
 *
 * Sub-scores com UMA casa decimal: mitiga a limitação do arredondamento
 * (12-scoring §9.2 — Σ=300 e Σ=600 dão o mesmo Bloom Score inteiro).
 */

import { Flex } from '@dynatrace/strato-components/layouts';
import { Heading, Paragraph, Text } from '@dynatrace/strato-components/typography';
import React, { useEffect, useRef, useState } from 'react';
import { RADIUS, badgeTone, elevation, useBloomTheme } from '../theme/bloom-tokens';
import { BloomMark } from './BloomLoader';

interface Props {
  score: number;
  delta: number | null;
  reliability: number | null;
  efficiency: number | null;
  hygiene: number | null;
  detectorsHealthy: number;
  detectorsTotal: number;
}

const RADIUS_PX = 46;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS_PX;
const COUNT_MS = 900;

function useCountUp(target: number, duration = COUNT_MS) {
  const [value, setValue] = useState(0);
  const frame = useRef<number>();

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setValue(target);
      return;
    }
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      // ease-in-out
      const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      setValue(target * eased);
      if (p < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => {
      if (frame.current) cancelAnimationFrame(frame.current);
    };
  }, [target, duration]);

  return value;
}

const SubScore = ({ label, value }: { label: string; value: number | null }) => {
  const { tokens } = useBloomTheme();
  return (
    <Flex justifyContent="space-between" alignItems="baseline" gap={12} style={{ minWidth: 0 }}>
      <Text
        style={{
          color: tokens.textMuted,
          fontSize: 11,
          fontWeight: 500,
          letterSpacing: '0.08em',
          textTransform: 'uppercase',
        }}
      >
        {label}
      </Text>
      <Text
        style={{
          color: value === null ? tokens.textMuted : tokens.text,
          fontSize: 14,
          fontWeight: 500,
          fontVariantNumeric: 'tabular-nums',
          fontStyle: value === null ? 'italic' : 'normal',
        }}
      >
        {value === null ? 'not measured' : value.toFixed(1)}
      </Text>
    </Flex>
  );
};

export const ScoreGauge = ({
  score,
  delta,
  reliability,
  efficiency,
  hygiene,
  detectorsHealthy,
  detectorsTotal,
}: Props) => {
  const { tokens, mode } = useBloomTheme();
  const animated = useCountUp(score);
  const offset = CIRCUMFERENCE * (1 - animated / 100);

  const deltaLabel =
    delta === null ? 'baseline established' : delta === 0 ? 'no change' : `${delta > 0 ? '+' : ''}${delta}`;
  // Delta zero é NEUTRO. Verde é token de status, reservado a melhora real —
  // pintar "sem mudança" de verde vende uma boa notícia que não aconteceu.
  const deltaColor =
    delta === null || delta === 0
      ? tokens.textMuted
      : delta > 0
        ? tokens.success
        : tokens.critical;

  const blind = detectorsTotal - detectorsHealthy;
  const chip = badgeTone('brand', tokens, mode);

  return (
    <div
      style={{
        background: tokens.surface,
        border: `1px solid ${tokens.border}`,
        borderRadius: RADIUS.xl,
        boxShadow: elevation('card', mode),
        padding: 24,
        // Preenche a célula da grade para alinhar com os cards de métrica.
        width: '100%',
        minWidth: 0,
      }}
    >
      {/* Título no topo, ao lado da marca — mesma regra dos cards de métrica. */}
      <Flex alignItems="center" gap={12} style={{ marginBottom: 16, minWidth: 0 }}>
        <span
          style={{
            width: 32,
            height: 32,
            borderRadius: RADIUS.lg,
            background: chip.bg,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <BloomMark size={18} />
        </span>
        <Text style={{ color: tokens.text, font: '600 15px/1.3 Roboto' }}>Bloom Score</Text>
      </Flex>

      {/* Gauge à esquerda, sub-scores à direita: mantém a altura do card
          próxima à dos cards de métrica, sem esticar nada. */}
      <Flex alignItems="center" gap={16} style={{ minWidth: 0 }}>
        <div style={{ position: 'relative', width: 112, height: 112, flexShrink: 0 }}>
          <svg
            width={112}
            height={112}
            role="img"
            aria-label={`Bloom Score ${score} out of 100, ${
              delta === null ? 'baseline established' : `${delta >= 0 ? 'up' : 'down'} ${Math.abs(delta)} since last scan`
            }`}
          >
            <circle cx={56} cy={56} r={RADIUS_PX} fill="none" stroke={tokens.primarySoft} strokeWidth={9} opacity={0.35} />
            <circle
              cx={56}
              cy={56}
              r={RADIUS_PX}
              fill="none"
              stroke={tokens.primary}
              strokeWidth={9}
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={offset}
              transform="rotate(-90 56 56)"
            />
          </svg>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Heading
              level={1}
              style={{
                color: tokens.text,
                fontSize: 34,
                fontWeight: 500,
                fontVariantNumeric: 'tabular-nums',
                letterSpacing: '-0.02em',
                margin: 0,
              }}
            >
              {Math.round(animated)}
            </Heading>
            <Text
              style={{
                color: deltaColor,
                fontSize: 11,
                fontWeight: 500,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {deltaLabel}
            </Text>
          </div>
        </div>

        <Flex flexDirection="column" gap={4} style={{ flex: 1, minWidth: 0 }}>
          <SubScore label="Reliability" value={reliability} />
          <SubScore label="Efficiency" value={efficiency} />
          <SubScore label="Hygiene" value={hygiene} />
          <Paragraph
            style={{
              color: blind > 0 ? tokens.warning : tokens.textMuted,
              fontSize: 11,
              margin: '6px 0 0',
            }}
          >
            {detectorsHealthy}/{detectorsTotal} detectors healthy
            {blind > 0 ? ` · ${blind} blind` : ''}
          </Paragraph>
        </Flex>
      </Flex>
    </div>
  );
};
