/**
 * "O que mudou desde o último scan?" — 4 contagens, sem gráfico
 * (2–4 valores → grade de números). "Sem medição" sobe do rodapé para cá:
 * é o número que impede ler cegueira como melhora.
 */

import { SingleValue } from '@dynatrace/strato-components/charts';
import { Grid, Surface } from '@dynatrace/strato-components/layouts';
import { Tooltip } from '@dynatrace/strato-components/overlays';
import { Heading } from '@dynatrace/strato-components/typography';
import React from 'react';
import { useT } from '../i18n/I18n';
import type { MessageId } from '../i18n/messages';
import type { Snapshot } from '../state/types';

const ITEMS: Array<{ key: keyof Snapshot['counts']; label: MessageId; hint: MessageId }> = [
  { key: 'new', label: 'changes.new', hint: 'changes.new.hint' },
  { key: 'resolved', label: 'changes.resolved', hint: 'changes.resolved.hint' },
  { key: 'persisting', label: 'changes.persisting', hint: 'changes.persisting.hint' },
  { key: 'unknown', label: 'changes.unknown', hint: 'changes.unknown.hint' },
];

export const ChangeSummary = ({ counts }: { counts: Snapshot['counts'] }) => {
  const { t } = useT();
  return (
    <Surface elevation="flat" style={{ height: '100%', padding: 16, boxSizing: 'border-box' }}>
      <Heading level={2} style={{ margin: 0, fontSize: 16 }}>
        {t('changes.title')}
      </Heading>
      <Grid gridTemplateColumns="repeat(auto-fit, minmax(120px, 1fr))" gap={16} style={{ marginTop: 16 }}>
        {ITEMS.map((i) => (
          <Tooltip key={i.key} text={t(i.hint)}>
            <div tabIndex={0} aria-label={`${t(i.label)}: ${counts[i.key]}. ${t(i.hint)}`}>
              <SingleValue data={counts[i.key]} label={t(i.label)} height={88} />
            </div>
          </Tooltip>
        ))}
      </Grid>
    </Surface>
  );
};
