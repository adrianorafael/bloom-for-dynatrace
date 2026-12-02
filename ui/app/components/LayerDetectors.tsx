/**
 * "Detectores desta camada" (specs/ui-redesign-v2.md §5). Substitui o
 * acordeão e o cartão Cobertura da v1. Sempre aberto, agrupado por
 * resultado: primeiro o que pede ação, depois o que pede desconfiança,
 * por último o que está bem. Botões ← / → descascam pelo teclado.
 */

import { Button } from '@dynatrace/strato-components/buttons';
import { Chip } from '@dynatrace/strato-components/content';
import { Flex, Surface } from '@dynatrace/strato-components/layouts';
import { Heading, Text } from '@dynatrace/strato-components/typography';
import Colors from '@dynatrace/strato-design-tokens/colors';
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useT } from '../i18n/I18n';
import type { MessageId } from '../i18n/messages';
import type { DetectorGroups } from '../state/selectors';
import { LAYER_ORDER, LAYER_SLUG, type LayerName } from '../state/types';
import { DetectorHealthLabel } from './labels';

export const useDetectorTitle = () => {
  const { t } = useT();
  return (id: string, fallback: string) => {
    const key = `detector.${id}` as MessageId;
    const v = t(key);
    return v === key ? fallback : v;
  };
};

export const LayerDetectors = ({ layer, groups }: { layer: LayerName; groups: DetectorGroups }) => {
  const { t, intl } = useT();
  const navigate = useNavigate();
  const title = useDetectorTitle();
  const idx = LAYER_ORDER.indexOf(layer);
  const prev = idx > 0 ? LAYER_ORDER[idx - 1] : null;
  const next = idx < LAYER_ORDER.length - 1 ? LAYER_ORDER[idx + 1] : null;

  const Group = ({ label, items, kind }: { label: string; items: DetectorGroups['clean']; kind: 'with' | 'blind' | 'clean' }) =>
    items.length === 0 ? null : (
      <Flex flexDirection="column" gap={6}>
        <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued, fontWeight: 500 }}>
          {label}
        </Text>
        {items.map((d) => (
          <Flex key={d.id} justifyContent="space-between" alignItems="center" gap={12} flexWrap="wrap" style={{ minHeight: 28 }}>
            <Flex gap={8} alignItems="center" style={{ minWidth: 0 }}>
              <DetectorHealthLabel health={d.health} label={`${d.id} · ${title(d.id, d.title)}`} />
              <Chip color="neutral" size="condensed">
                {t(`pillar.${d.pillar}`)}
              </Chip>
            </Flex>
            <Text textStyle="small" style={{ fontVariantNumeric: 'tabular-nums', color: kind === 'clean' ? Colors.Text.Neutral.Subdued : undefined }}>
              {kind === 'clean'
                ? t('layer.detector.none')
                : d.open > 0
                  ? t('layer.detector.result', { n: d.open, penalty: intl.formatNumber(d.penalty, { maximumFractionDigits: 1 }) })
                  : ''}
            </Text>
          </Flex>
        ))}
      </Flex>
    );

  return (
    <Surface elevation="flat" style={{ padding: 16 }}>
      <Flex justifyContent="space-between" alignItems="flex-start" gap={12} flexWrap="wrap">
        <div>
          <Heading level={2} style={{ margin: 0, fontSize: 16 }}>
            {t('layer.detectors.title')}
          </Heading>
          <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued }}>
            {t('layer.detectors.subtitle')}
          </Text>
        </div>
        <Flex gap={8}>
          <Button
            onClick={() => navigate(prev ? `/camadas/${LAYER_SLUG[prev]}` : '/')}
            aria-label={prev ? t('layer.prev.aria', { layer: t(`layer.${prev}`) }) : t('layers.all')}
          >
            {t('layer.prev', { layer: prev ? t(`layer.${prev}`) : t('layers.all') })}
          </Button>
          {next && (
            <Button onClick={() => navigate(`/camadas/${LAYER_SLUG[next]}`)} aria-label={t('layer.next.aria', { layer: t(`layer.${next}`) })}>
              {t('layer.next', { layer: t(`layer.${next}`) })}
            </Button>
          )}
        </Flex>
      </Flex>
      <Flex flexDirection="column" gap={16} style={{ marginTop: 12 }}>
        <Group label={t('layer.detectors.withFindings', { n: groups.withFindings.length })} items={groups.withFindings} kind="with" />
        <Group label={t('layer.detectors.blind', { n: groups.blind.length })} items={groups.blind} kind="blind" />
        <Group label={t('layer.detectors.clean', { n: groups.clean.length })} items={groups.clean} kind="clean" />
      </Flex>
    </Surface>
  );
};
