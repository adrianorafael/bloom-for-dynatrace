/**
 * Nível 3 — "Qual é a prova e onde eu ajo?" (UC-05 / UC-08).
 * Painel lateral (PageLayout.Details): a lista continua à vista e o SRE vai
 * e volta entre achados sem perder o lugar. A DQL aparece sempre — mesmo
 * quando a evidência não está disponível (ux-spec §5).
 */

import { Button } from '@dynatrace/strato-components/buttons';
import { MeterBarChart, SingleValue } from '@dynatrace/strato-components/charts';
import { CodeSnippet, MessageContainer } from '@dynatrace/strato-components/content';
import { Divider, Flex } from '@dynatrace/strato-components/layouts';
import { Chip } from '@dynatrace/strato-components/content';
import { ExternalLink, Heading, Link, Text } from '@dynatrace/strato-components/typography';
import Colors from '@dynatrace/strato-design-tokens/colors';
import { XmarkIcon } from '@dynatrace/strato-icons';
import React, { useMemo } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useAge, useT } from '../i18n/I18n';
import { useScan } from '../state/ScanContext';
import { isRebuilt, layerViews, pillarOf } from '../state/selectors';
import { LAYER_ORDER, LAYER_SLUG, type FindingRow } from '../state/types';
import { useDetectorTitle } from './LayerDetectors';
import { OnionMap } from './OnionMap';
import { SeverityChip, StatusChip } from './labels';

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <Flex flexDirection="column" gap={6}>
    <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued, fontWeight: 500 }}>
      {title}
    </Text>
    {children}
  </Flex>
);

export const FindingDetails = ({ finding, onClose }: { finding: FindingRow; onClose: () => void }) => {
  const { t, intl } = useT();
  const age = useAge();
  const { metric } = finding;
  const isSdk = finding.detectorId === 'D09';
  const { snapshot, source } = useScan();
  const detectorTitle = useDetectorTitle();
  const catalog = snapshot?.catalog ?? [];
  const pillar = pillarOf(finding, catalog);
  const position = LAYER_ORDER.indexOf(finding.layer) + 1;
  // Mini-cebola: as 5 camadas com a do achado selecionada.
  const mini = useMemo(
    () => (snapshot ? layerViews(snapshot, isRebuilt(snapshot, source)) : []),
    [snapshot, source],
  );
  const max =
    metric.threshold !== undefined && metric.threshold > 0
      ? Math.max(metric.value, metric.threshold) * 1.25
      : undefined;

  return (
    <Flex flexDirection="column" gap={16} style={{ padding: 16 }} aria-live="polite">
      <Flex justifyContent="space-between" alignItems="flex-start" gap={8}>
        <Heading level={2} style={{ margin: 0, fontSize: 18, overflowWrap: 'anywhere' }}>
          {finding.title}
        </Heading>
        <Button variant="default" onClick={onClose} aria-label={t('finding.close')}>
          <Button.Prefix>
            <XmarkIcon />
          </Button.Prefix>
        </Button>
      </Flex>

      <Flex gap={8} alignItems="center" flexWrap="wrap">
        <SeverityChip severity={finding.severity} />
        <StatusChip status={finding.status} />
        {finding.ageHours !== undefined && finding.firstSeen && (
          <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued }}>
            {t('finding.openedFor', {
              age: age(finding.ageHours),
              first: intl.formatDate(finding.firstSeen, { dateStyle: 'medium', timeStyle: 'short' }),
            })}
          </Text>
        )}
      </Flex>

      <Section title={t('finding.impact')}>
        <Text>{finding.impact}</Text>
      </Section>

      <Section title={t('finding.evidence')}>
        <SingleValue data={`${intl.formatNumber(metric.value, { maximumFractionDigits: 1 })} ${metric.unit}`} height={72} />
        {max !== undefined && (
          <>
            <MeterBarChart value={metric.value} min={0} max={max} width="100%" height={16}>
              <MeterBarChart.ThresholdIndicator value={metric.threshold as number} color={Colors.Charts.Status.Critical.Default} />
            </MeterBarChart>
            <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued }}>
              {t('finding.threshold', {
                value: `${intl.formatNumber(metric.threshold as number)} ${metric.unit}`,
              })}
            </Text>
          </>
        )}
      </Section>

      {/* Toda a classificação do achado num lugar só (spec v2 §6.3). */}
      <Section title={t('finding.where')}>
        <Flex gap={12} alignItems="center">
          {mini.length > 0 && (
            <div style={{ width: 72, flexShrink: 0 }}>
              <OnionMap layers={mini} selected={finding.layer} decorative size={72} />
            </div>
          )}
          <Flex flexDirection="column" gap={4} style={{ minWidth: 0 }}>
            <Link as={RouterLink} to={`/camadas/${LAYER_SLUG[finding.layer]}`}>
              {t('finding.where.layer', { n: position, layer: t(`layer.${finding.layer}`) })}
            </Link>
            <Text textStyle="small">
              {t('finding.where.detector', {
                id: finding.detectorId,
                title: detectorTitle(finding.detectorId, catalog.find((d) => d.id === finding.detectorId)?.title ?? ''),
              })}
            </Text>
            <Flex gap={8} alignItems="center" flexWrap="wrap">
              {pillar && (
                <Chip color="neutral" size="condensed">
                  {t(`pillar.${pillar}`)}
                </Chip>
              )}
              <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued }}>
                {t('finding.penalty', { value: intl.formatNumber(finding.penalty, { maximumFractionDigits: 2 }) })}
              </Text>
            </Flex>
          </Flex>
        </Flex>
      </Section>

      <Section title={t('finding.entity')}>
        <Text style={{ overflowWrap: 'anywhere' }}>{finding.entity.name}</Text>
      </Section>

      <Divider />

      <Section title={t('finding.query')}>
        {isSdk && (
          <MessageContainer variant="neutral">
            <MessageContainer.Description>{t('finding.query.sdk')}</MessageContainer.Description>
          </MessageContainer>
        )}
        {finding.evidenceDql ? (
          <CodeSnippet language={isSdk ? 'typescript' : 'dql'} showCopyAction>
            {finding.evidenceDql}
          </CodeSnippet>
        ) : (
          <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued }}>
            {t('finding.query.missing')}
          </Text>
        )}
      </Section>

      {finding.deeplink && (
        <ExternalLink href={finding.deeplink}>{t('finding.open')}</ExternalLink>
      )}
    </Flex>
  );
};
