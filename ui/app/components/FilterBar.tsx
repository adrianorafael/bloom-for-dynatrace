/**
 * Filtro global das três seções: status (com as contagens nos rótulos —
 * resumo e detalhe na mesma tela) e busca. Uma lente só para a história toda.
 */

import { Button } from '@dynatrace/strato-components/buttons';
import { SearchInput, ToggleButtonGroup } from '@dynatrace/strato-components/forms';
import { Flex } from '@dynatrace/strato-components/layouts';
import { Text } from '@dynatrace/strato-components/typography';
import Colors from '@dynatrace/strato-design-tokens/colors';
import React, { useMemo } from 'react';
import { useT } from '../i18n/I18n';
import type { MessageId } from '../i18n/messages';
import { DEFAULT_FILTERS, type ListFilters, useScan } from '../state/ScanContext';
import { STATUS_FILTERS, matchesStatus, statusCounts, type StatusFilter } from '../state/selectors';
import type { FindingRow } from '../state/types';
import { FILTER_BAR_ID } from './SummaryCard';

const STATUS_LABEL: Record<StatusFilter, MessageId> = {
  open: 'filter.status.open',
  new: 'filter.status.new',
  persisting: 'filter.status.persisting',
  resolved: 'filter.status.resolved',
  unknown: 'filter.status.unknown',
};

export function filterRows(rows: FindingRow[], f: ListFilters): FindingRow[] {
  const q = f.query.trim().toLowerCase();
  return rows
    .filter((r) => matchesStatus(r, f.status))
    .filter(
      (r) =>
        !q ||
        r.title.toLowerCase().includes(q) ||
        r.impact.toLowerCase().includes(q) ||
        r.entity.name.toLowerCase().includes(q) ||
        r.detectorId.toLowerCase().includes(q),
    );
}

export const FilterBar = ({ rows, resolvedTotal }: { rows: FindingRow[]; resolvedTotal?: number }) => {
  const { t } = useT();
  const { filters, setFilters } = useScan();
  const counts = useMemo(() => statusCounts(rows), [rows]);
  const visible = filterRows(rows, filters).length;
  const isFiltered = filters.status !== 'open' || filters.query.trim().length > 0;
  const resolvedListed = counts.resolved;

  return (
    <div id={FILTER_BAR_ID} tabIndex={-1} style={{ outlineOffset: 4 }}>
      <Flex gap={12} alignItems="center" flexWrap="wrap">
        <Text style={{ fontWeight: 500 }}>{t('filter.show')}</Text>
        <ToggleButtonGroup
          value={filters.status}
          onChange={(v) => setFilters({ ...filters, status: (v as StatusFilter) ?? 'open' })}
          aria-label={t('filter.status')}
        >
          {STATUS_FILTERS.map((s) => (
            <ToggleButtonGroup.Item key={s} value={s}>
              {t(STATUS_LABEL[s], { n: counts[s] })}
            </ToggleButtonGroup.Item>
          ))}
        </ToggleButtonGroup>
        <div style={{ flex: '1 1 220px', maxWidth: 360 }}>
          <SearchInput
            value={filters.query}
            onChange={(v) => setFilters({ ...filters, query: v })}
            placeholder={t('filter.search')}
            aria-label={t('filter.search')}
          />
        </div>
        <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued }} aria-live="polite">
          {t('filter.count', { n: visible })}
        </Text>
        {isFiltered && (
          <Button variant="default" onClick={() => setFilters(DEFAULT_FILTERS)}>
            {t('filter.clear')}
          </Button>
        )}
      </Flex>
      {filters.status === 'resolved' && resolvedTotal !== undefined && resolvedListed < resolvedTotal && (
        <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued, display: 'block', marginTop: 6 }}>
          {t('resolved.truncated', { visible: resolvedListed, total: resolvedTotal })}
        </Text>
      )}
    </div>
  );
};
