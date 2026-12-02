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
import { ExternalLink, Heading, Text } from '@dynatrace/strato-components/typography';
import Colors from '@dynatrace/strato-design-tokens/colors';
import { XmarkIcon } from '@dynatrace/strato-icons';
import React from 'react';
import { useAge, useT } from '../i18n/I18n';
import { useScan } from '../state/ScanContext';
import { pillarOf } from '../state/selectors';
import { PILLARS, type FindingRow } from '../state/types';
import { SCENARIO_TEXT } from './scenarios';
import { SeverityChip, StatusChip, useDetectorTitle } from './labels';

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
  const { snapshot } = useScan();
  const detectorTitle = useDetectorTitle();
  const catalog = snapshot?.catalog ?? [];
  const pillar = pillarOf(finding, catalog);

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

      {/* Toda a classificação do achado num lugar só: cenário, camada, detector, penalidade. */}
      <Section title={t('finding.classification')}>
        <Flex flexDirection="column" gap={4}>
          {pillar && (
            <Flex gap={8} alignItems="center" flexWrap="wrap">
              <Text style={{ fontWeight: 500 }}>
                {t('finding.scenario', { n: PILLARS.indexOf(pillar) + 1, title: t(SCENARIO_TEXT[pillar].title) })}
              </Text>
              <Chip color="neutral" size="condensed">
                {t(`pillar.${pillar}`)}
              </Chip>
            </Flex>
          )}
          <Text textStyle="small">
            {t('finding.layer')}: {t(`layer.${finding.layer}`)}
          </Text>
          <Text textStyle="small">
            {t('finding.detector')}: {finding.detectorId} ·{' '}
            {detectorTitle(finding.detectorId, catalog.find((d) => d.id === finding.detectorId)?.title ?? '')}
          </Text>
          <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued }}>
            {t('finding.penalty', { value: intl.formatNumber(finding.penalty, { maximumFractionDigits: 2 }) })}
          </Text>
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
