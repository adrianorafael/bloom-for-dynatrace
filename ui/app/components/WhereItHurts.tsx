/**
 * "Onde dói?" — ranking das camadas pela participação na penalidade.
 * TopList (a ordem importa mais que a comparação). Cada camada é também um
 * link para a tela da camada — o caminho para "por que esta camada dói".
 */

import { TopList } from '@dynatrace/strato-components/charts';
import { Flex, Surface } from '@dynatrace/strato-components/layouts';
import { Heading, Link, Text } from '@dynatrace/strato-components/typography';
import Colors from '@dynatrace/strato-design-tokens/colors';
import React from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useT } from '../i18n/I18n';
import { LAYER_ORDER, LAYER_SLUG, isOpen, type FindingRow, type LayerState, type LayerName } from '../state/types';

export const WhereItHurts = ({
  findings,
  layers,
}: {
  findings: FindingRow[];
  layers: Record<LayerName, LayerState>;
}) => {
  const { t } = useT();
  const open = findings.filter(isOpen);
  const total = open.reduce((a, f) => a + f.penalty, 0);
  const data = LAYER_ORDER.map((layer) => {
    const p = open.filter((f) => f.layer === layer).reduce((a, f) => a + f.penalty, 0);
    return { layer: t(`layer.${layer}`), share: total > 0 ? Math.round((p / total) * 100) : 0 };
  })
    .filter((d) => d.share > 0)
    .sort((a, b) => b.share - a.share);

  return (
    <Surface elevation="flat" style={{ height: '100%', padding: 16, boxSizing: 'border-box' }}>
      <Heading level={2} style={{ margin: 0, fontSize: 16 }}>
        {t('hurts.title')}
      </Heading>
      <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued }}>
        {t('hurts.subtitle')}
      </Text>
      <div style={{ marginTop: 12 }}>
        {data.length === 0 ? (
          <Text>{t('hurts.empty')}</Text>
        ) : (
          <TopList
            data={data}
            labelAccessor="layer"
            valueAccessor="share"
            valueFormatter={(v: number) => t('hurts.share', { n: Math.round(v) })}
          />
        )}
      </div>
      <Flex gap={12} flexWrap="wrap" style={{ marginTop: 12 }}>
        {LAYER_ORDER.map((layer) => (
          <Link key={layer} as={RouterLink} to={`/camadas/${LAYER_SLUG[layer]}`}>
            {t(`layer.${layer}`)} ({layers[layer]?.findings ?? 0})
          </Link>
        ))}
      </Flex>
    </Surface>
  );
};
