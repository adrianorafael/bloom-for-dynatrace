/**
 * "Quais detectores mediram?" — estado discreto, não valor: HealthIndicator.
 * Esta é a resposta ao botão "Ver quais" do banner de cegueira.
 */

import { Flex, Surface } from '@dynatrace/strato-components/layouts';
import { Heading, Text } from '@dynatrace/strato-components/typography';
import Colors from '@dynatrace/strato-design-tokens/colors';
import React from 'react';
import { useT } from '../i18n/I18n';
import type { CatalogEntry } from '../state/types';
import { DetectorHealthLabel } from './labels';

export const COVERAGE_ANCHOR = 'bloom-coverage';

export const Coverage = ({ catalog }: { catalog: CatalogEntry[] }) => {
  const { t } = useT();
  // Problemas primeiro: o olho vai ao que não mediu.
  const order = { ERROR: 0, NO_DATA: 1, PARTIAL: 2, OK: 3 } as const;
  const sorted = [...catalog].sort((a, b) => order[a.health] - order[b.health] || a.id.localeCompare(b.id));
  return (
    <Surface elevation="flat" style={{ height: '100%', padding: 16, boxSizing: 'border-box' }} id={COVERAGE_ANCHOR} tabIndex={-1}>
      <Heading level={2} style={{ margin: 0, fontSize: 16 }}>
        {t('coverage.title')}
      </Heading>
      <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued }}>
        {t('coverage.subtitle')}
      </Text>
      <Flex flexDirection="column" gap={6} style={{ marginTop: 12 }}>
        {sorted.map((d) => (
          <DetectorHealthLabel key={d.id} health={d.health} label={`${d.id} · ${d.title}`} />
        ))}
      </Flex>
    </Surface>
  );
};
