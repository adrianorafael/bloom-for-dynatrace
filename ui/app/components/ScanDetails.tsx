/**
 * Metadados técnicos do scan — antes uma linha corrida de 11 px no rodapé.
 * Agora recolhidos num Accordion (Nielsen #8: o essencial à vista, o
 * técnico a um clique).
 */

import { Accordion } from '@dynatrace/strato-components/content';
import { Grid } from '@dynatrace/strato-components/layouts';
import { Text } from '@dynatrace/strato-components/typography';
import Colors from '@dynatrace/strato-design-tokens/colors';
import React from 'react';
import { useT } from '../i18n/I18n';
import type { Snapshot } from '../state/types';

export const ScanDetails = ({ snapshot }: { snapshot: Snapshot }) => {
  const { t, intl } = useT();
  const gb = snapshot.scannedBytes / 1024 ** 3;
  const rows: Array<[string, string]> = [
    [t('details.scanId'), snapshot.scanId.slice(0, 8)],
    [t('details.duration'), `${intl.formatNumber(snapshot.durationMs / 1000, { maximumFractionDigits: 1 })} s`],
    [t('details.scanned'), gb < 0.001 ? `< ${intl.formatNumber(0.001)} GB` : `${intl.formatNumber(gb, { maximumFractionDigits: 3 })} GB`],
    [t('details.savedTo'), snapshot.persistence?.grail ? 'App state + Grail' : 'App state'],
    [
      t('details.baseline'),
      snapshot.baseline?.scanId
        ? `${snapshot.baseline.scanId.slice(0, 8)} (${snapshot.baseline.source})`
        : t('details.baseline.none'),
    ],
    [
      t('details.counts'),
      `${t('changes.new')} ${snapshot.counts.new} · ${t('changes.persisting')} ${snapshot.counts.persisting} · ${t('changes.resolved')} ${snapshot.counts.resolved} · ${t('changes.unknown')} ${snapshot.counts.unknown}`,
    ],
  ];
  return (
    <Accordion>
      <Accordion.Section id="scan-details">
        <Accordion.SectionLabel>{t('details.scan')}</Accordion.SectionLabel>
        <Accordion.SectionContent>
          <Grid gridTemplateColumns="max-content 1fr" gap={8} style={{ columnGap: 24 }}>
            {rows.map(([k, v]) => (
              <React.Fragment key={k}>
                <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued }}>
                  {k}
                </Text>
                <Text textStyle="small" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {v}
                </Text>
              </React.Fragment>
            ))}
          </Grid>
        </Accordion.SectionContent>
      </Accordion.Section>
    </Accordion>
  );
};
