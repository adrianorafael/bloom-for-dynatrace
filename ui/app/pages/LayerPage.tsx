/**
 * Nível 2 — "Por que esta camada dói?"
 * Um bloco por detector da camada, com seu estado de medição, e a lista de
 * achados da camada. Detector sem medição é dito com texto, não só com
 * borda tracejada (WCAG 1.4.11 — a borda tinha 1,28:1).
 */

import { Accordion, EmptyState } from '@dynatrace/strato-components/content';
import { Flex, Surface, TitleBar } from '@dynatrace/strato-components/layouts';
import { Breadcrumbs } from '@dynatrace/strato-components/navigation';
import { Text } from '@dynatrace/strato-components/typography';
import Colors from '@dynatrace/strato-design-tokens/colors';
import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { PrioritiesTable } from '../components/PrioritiesTable';
import { DetectorHealthLabel } from '../components/labels';
import { useT } from '../i18n/I18n';
import { useScan } from '../state/ScanContext';
import { LAYER_ORDER, LAYER_SLUG, isOpen } from '../state/types';
import { PAGE_PADDING, RunButton, ScanMessages } from './Today';

export const LayerPage = () => {
  const { t } = useT();
  const { slug } = useParams();
  const { snapshot } = useScan();
  const layer = LAYER_ORDER.find((l) => LAYER_SLUG[l] === slug);

  if (!layer) {
    return (
      <div style={PAGE_PADDING}>
        <EmptyState size="small">
          <EmptyState.Title>{t('layer.notFound')}</EmptyState.Title>
          <EmptyState.Actions>
            <Link to="/">{t('layer.back')}</Link>
          </EmptyState.Actions>
        </EmptyState>
      </div>
    );
  }

  const state = snapshot?.layers[layer];
  const detectors = (snapshot?.catalog ?? []).filter((d) => d.layer === layer);
  const findings = (snapshot?.findings ?? []).filter((f) => f.layer === layer && isOpen(f));
  const blind = detectors.filter((d) => d.health !== 'OK').length;

  return (
    <div style={PAGE_PADDING}>
      <TitleBar>
        <TitleBar.Navigation>
          <Breadcrumbs>
            <Breadcrumbs.Item as={Link} to="/">
              {t('layer.back')}
            </Breadcrumbs.Item>
          </Breadcrumbs>
        </TitleBar.Navigation>
        <TitleBar.Title>{t(`layer.${layer}`)}</TitleBar.Title>
        {state && (
          <TitleBar.Subtitle>
            {t('layer.summary', {
              findings: findings.length,
              ok: state.healthyDetectors,
              total: state.totalDetectors,
            })}
          </TitleBar.Subtitle>
        )}
        <TitleBar.Action>
          <RunButton />
        </TitleBar.Action>
      </TitleBar>

      <ScanMessages />

      {snapshot && (
        <>
          <Surface elevation="flat" style={{ padding: 8 }}>
            <Accordion>
              {detectors.map((d) => {
                const items = findings.filter((f) => f.detectorId === d.id);
                return (
                  <Accordion.Section key={d.id} id={d.id}>
                    <Accordion.SectionLabel>
                      <Flex gap={12} alignItems="center" flexWrap="wrap">
                        <DetectorHealthLabel health={d.health} label={`${d.id} · ${d.title}`} />
                        {d.health === 'OK' && (
                          <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued }}>
                            {t('filter.count', { n: items.length })}
                          </Text>
                        )}
                      </Flex>
                    </Accordion.SectionLabel>
                    <Accordion.SectionContent>
                      {d.health !== 'OK' ? (
                        <Text>{t('layer.detector.blind')}</Text>
                      ) : items.length === 0 ? (
                        <Text>{t('layer.detector.clean')}</Text>
                      ) : (
                        <Flex flexDirection="column" gap={4}>
                          {items.map((f) => (
                            <Text key={f.fingerprint}>
                              {f.title} — {f.impact}
                            </Text>
                          ))}
                        </Flex>
                      )}
                    </Accordion.SectionContent>
                  </Accordion.Section>
                );
              })}
            </Accordion>
          </Surface>

          <PrioritiesTable
            findings={findings}
            blindDetectors={blind}
            totalDetectors={detectors.length}
            hideLayer
          />
        </>
      )}
    </div>
  );
};
