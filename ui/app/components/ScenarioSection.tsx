/**
 * Uma seção = um cenário = um pilar (specs/ui-redesign-v3.md §2).
 * Leitura sem legenda: pergunta → veredito de uma linha → onde → achados.
 * Os detectores do cenário ficam num acordeão recolhido (o "como medimos").
 */

import { MeterBarChart } from '@dynatrace/strato-components/charts';
import { Accordion, Chip, EmptyState } from '@dynatrace/strato-components/content';
import { Flex, Surface } from '@dynatrace/strato-components/layouts';
import { Heading, Text } from '@dynatrace/strato-components/typography';
import Colors from '@dynatrace/strato-design-tokens/colors';
import { WarningIcon } from '@dynatrace/strato-icons';
import React from 'react';
import { useT } from '../i18n/I18n';
import { detectorsOfPillar, type DetectorGroups, type ScenarioView } from '../state/selectors';
import type { Snapshot } from '../state/types';
import { FindingsTable } from './FindingsTable';
import { DetectorHealthLabel, useDetectorTitle } from './labels';
import { SCENARIO_TEXT, scenarioAnchor } from './scenarios';

const DetectorList = ({ groups }: { groups: DetectorGroups }) => {
  const { t, intl } = useT();
  const title = useDetectorTitle();
  const block = (label: string, items: DetectorGroups['clean'], clean: boolean) =>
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
                {t(`layer.${d.layer}`)}
              </Chip>
            </Flex>
            <Text textStyle="small" style={{ fontVariantNumeric: 'tabular-nums', color: clean ? Colors.Text.Neutral.Subdued : undefined }}>
              {clean
                ? t('detectors.none')
                : d.open > 0
                  ? t('detectors.result', { n: d.open, penalty: intl.formatNumber(d.penalty, { maximumFractionDigits: 1 }) })
                  : ''}
            </Text>
          </Flex>
        ))}
      </Flex>
    );
  return (
    <Flex flexDirection="column" gap={16}>
      {block(t('detectors.withFindings', { n: groups.withFindings.length }), groups.withFindings, false)}
      {block(t('detectors.blind', { n: groups.blind.length }), groups.blind, false)}
      {block(t('detectors.clean', { n: groups.clean.length }), groups.clean, true)}
    </Flex>
  );
};

export const ScenarioSection = ({ view, snapshot, rebuilt }: { view: ScenarioView; snapshot: Snapshot; rebuilt: boolean }) => {
  const { t, intl } = useT();
  const { pillar } = view;
  const txt = pillar ? SCENARIO_TEXT[pillar] : null;
  const blind = !rebuilt && pillar !== null && view.total > 0 && view.healthy === 0;

  if (!txt || !pillar) {
    // "Sem cenário": achados sem pilar conhecido — nunca somem da tela.
    return (
      <Surface elevation="flat" style={{ padding: 16 }} id={scenarioAnchor(null)} tabIndex={-1}>
        <Heading level={2} style={{ margin: 0, fontSize: 18 }}>
          {t('scenario.orphan.title')}
        </Heading>
        <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued, display: 'block', margin: '4px 0 12px' }}>
          {t('scenario.orphan.description')}
        </Text>
        <FindingsTable rows={view.rows} emptyMessage={t('scenario.orphan.description')} />
      </Surface>
    );
  }

  return (
    <Surface
      elevation="flat"
      style={{
        padding: 16,
        borderLeft: `4px solid ${view.mostImpact ? Colors.Border.Primary.Accent : Colors.Border.Neutral.Default}`,
      }}
      id={scenarioAnchor(pillar)}
      tabIndex={-1}
      aria-labelledby={`${scenarioAnchor(pillar)}-title`}
    >
      {/* Cabeçalho: número, título, quando dói; à direita o pilar do score. */}
      <Flex justifyContent="space-between" alignItems="flex-start" gap={16} flexWrap="wrap">
        <Flex flexDirection="column" gap={4} style={{ flex: '1 1 320px', minWidth: 0 }}>
          <Flex gap={8} alignItems="center" flexWrap="wrap">
            <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued, fontWeight: 500 }}>
              {t('scenario.step', { n: view.step })} · {t(txt.horizon)}
            </Text>
            {view.mostImpact && (
              <Chip color="primary" size="condensed">
                {t('scenario.mostImpact')}
              </Chip>
            )}
          </Flex>
          <div id={`${scenarioAnchor(pillar)}-title`}>
            <Heading level={2} style={{ margin: 0, fontSize: 20 }}>
              {view.step}. {t(txt.title)}
            </Heading>
          </div>
          <Text style={{ color: Colors.Text.Neutral.Subdued }}>{t(txt.question)}</Text>
        </Flex>

        <Flex flexDirection="column" gap={4} style={{ flex: '0 1 240px', minWidth: 200 }}>
          <Flex justifyContent="space-between" alignItems="baseline" gap={8}>
            <Text textStyle="small">{t(`pillar.${pillar}`)}</Text>
            <Text style={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
              {view.value === null
                ? t('pillar.notMeasured')
                : intl.formatNumber(view.value, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
            </Text>
          </Flex>
          {view.value !== null && <MeterBarChart value={view.value} min={0} max={100} width="100%" height={12} />}
        </Flex>
      </Flex>

      {/* Veredito de uma linha + onde (camada como faceta, sem sub-score). */}
      <Flex flexDirection="column" gap={6} style={{ margin: '12px 0' }}>
        <Flex gap={8} alignItems="center" flexWrap="wrap">
          <Text style={{ fontWeight: 500 }}>{t('scenario.verdict.open', { n: view.open })}</Text>
          {view.criticals > 0 && (
            <Chip color="critical" size="condensed" variant="emphasized">
              {t('scenario.verdict.criticals', { n: view.criticals })}
            </Chip>
          )}
          {!rebuilt && view.total > 0 && (
            <Flex gap={4} alignItems="center">
              {view.healthy < view.total && (
                <WarningIcon size="small" style={{ color: Colors.Text.Warning.Default }} />
              )}
              <Text
                textStyle="small"
                style={{ color: view.healthy < view.total ? Colors.Text.Warning.Default : Colors.Text.Neutral.Subdued }}
              >
                · {t('scenario.verdict.coverage', { ok: view.healthy, total: view.total })}
                {view.blindIds.length > 0 ? ` (${t('scenario.verdict.blindIds', { ids: view.blindIds.join(', ') })})` : ''}
              </Text>
            </Flex>
          )}
        </Flex>
        {view.byLayer.length > 0 && (
          <Flex gap={6} alignItems="center" flexWrap="wrap">
            <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued }}>
              {t('scenario.where')}:
            </Text>
            {view.byLayer.map((l) => (
              <Chip key={l.layer} color="neutral" size="condensed">
                {t(`layer.${l.layer}`)} {l.count}
              </Chip>
            ))}
          </Flex>
        )}
      </Flex>

      {blind ? (
        <EmptyState size="small">
          <EmptyState.Details>{t('scenario.blind')}</EmptyState.Details>
        </EmptyState>
      ) : (
        <FindingsTable rows={view.rows} emptyMessage={t('scenario.clean')} />
      )}

      {!rebuilt && view.total > 0 && (
        <div style={{ marginTop: 8 }}>
          <Accordion>
            <Accordion.Section id={`${scenarioAnchor(pillar)}-detectors`}>
              <Accordion.SectionLabel>{t('scenario.detectors', { n: view.total })}</Accordion.SectionLabel>
              <Accordion.SectionContent>
                <DetectorList groups={detectorsOfPillar(snapshot, pillar)} />
              </Accordion.SectionContent>
            </Accordion.Section>
          </Accordion>
        </div>
      )}
    </Surface>
  );
};
