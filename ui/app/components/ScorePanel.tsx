/**
 * "O ambiente está bem? Qual pilar puxa para baixo?"
 * GaugeChart (escalar 0–100) + delta em texto + MeterBarChart por pilar.
 * Pilar null = "Sem medição", nunca 0 (um zero mentiria sobre o pilar).
 */

import { GaugeChart, MeterBarChart } from '@dynatrace/strato-components/charts';
import { Flex, Surface } from '@dynatrace/strato-components/layouts';
import { Heading, Text } from '@dynatrace/strato-components/typography';
import Colors from '@dynatrace/strato-design-tokens/colors';
import React from 'react';
import { useT } from '../i18n/I18n';
import type { MessageId } from '../i18n/messages';
import type { Snapshot } from '../state/types';

const PILLARS: Array<{ key: 'reliability' | 'efficiency' | 'hygiene'; label: MessageId }> = [
  { key: 'reliability', label: 'pillar.reliability' },
  { key: 'efficiency', label: 'pillar.efficiency' },
  { key: 'hygiene', label: 'pillar.hygiene' },
];

export const ScorePanel = ({ score }: { score: Snapshot['score'] }) => {
  const { t, intl } = useT();
  const { total, delta } = score;

  const deltaText =
    delta === null
      ? t('score.delta.baseline')
      : delta === 0
        ? t('score.delta.none')
        : `${delta > 0 ? '▲ +' : '▼ '}${intl.formatNumber(delta)} ${t('score.delta.since')}`;
  // Zero é neutro: verde é reservado a melhora real.
  const deltaColor =
    delta === null || delta === 0
      ? Colors.Text.Neutral.Subdued
      : delta > 0
        ? Colors.Text.Success.Default
        : Colors.Text.Critical.Default;

  const aria = t('score.aria', {
    score: total,
    trend:
      delta === null || delta === 0
        ? ''
        : t(delta > 0 ? 'score.aria.up' : 'score.aria.down', { n: Math.abs(delta) }),
  });

  return (
    <Surface elevation="flat" style={{ height: '100%', padding: 16, boxSizing: 'border-box' }}>
      <Heading level={2} style={{ margin: 0, fontSize: 16 }}>
        {t('score.title')}
      </Heading>
      <Flex gap={24} alignItems="center" flexWrap="wrap" style={{ marginTop: 8 }}>
        <Flex flexDirection="column" alignItems="center" gap={0} aria-label={aria} role="img">
          <div style={{ width: 160 }} aria-hidden="true">
            <GaugeChart value={total} min={0} max={100} height={120} width={160} />
          </div>
          <Text textStyle="small" style={{ color: deltaColor, fontWeight: 500, textAlign: 'center' }}>
            {deltaText}
          </Text>
        </Flex>

        <Flex flexDirection="column" gap={12} style={{ flex: '1 1 180px', minWidth: 0 }}>
          {PILLARS.map((p) => {
            const v = score[p.key];
            return (
              <div key={p.key}>
                <Flex justifyContent="space-between" gap={8}>
                  <Text textStyle="small">{t(p.label)}</Text>
                  <Text
                    textStyle="small"
                    style={{
                      fontVariantNumeric: 'tabular-nums',
                      fontWeight: 500,
                      color: v === null ? Colors.Text.Neutral.Subdued : undefined,
                    }}
                  >
                    {v === null
                      ? t('pillar.notMeasured')
                      : intl.formatNumber(v, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
                  </Text>
                </Flex>
                {v !== null && (
                  <MeterBarChart value={v} min={0} max={100} width="100%" height={16} />
                )}
              </div>
            );
          })}
        </Flex>
      </Flex>
    </Surface>
  );
};
