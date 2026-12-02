/**
 * "O que ataco primeiro?" — a lista sobe para a primeira dobra, aberta.
 * Antes: 5 acordeões fechados e linhas cujo clique não fazia nada
 * (onSelect nunca era passado). Agora: DataTable ordenada por penalidade,
 * linha interativa abre o painel de detalhe (teclado: setas + Enter).
 */

import { Button } from '@dynatrace/strato-components/buttons';
import { EmptyState } from '@dynatrace/strato-components/content';
import { SearchInput, Switch, ToggleButtonGroup } from '@dynatrace/strato-components/forms';
import { Flex, Surface } from '@dynatrace/strato-components/layouts';
import { DataTable, type DataTableColumnDef } from '@dynatrace/strato-components/tables';
import { Heading, Text } from '@dynatrace/strato-components/typography';
import Colors from '@dynatrace/strato-design-tokens/colors';
import React, { useMemo, useState } from 'react';
import { useAge, useT } from '../i18n/I18n';
import { useScan } from '../state/ScanContext';
import type { FindingRow, Severity } from '../state/types';
import { SeverityChip, StatusChip } from './labels';

type SeverityFilter = 'all' | Severity;
const SEVERITIES: SeverityFilter[] = ['all', 'critical', 'high', 'medium', 'low'];
const SEVERITY_RANK: Record<Severity, number> = { critical: 0, high: 1, medium: 2, low: 3 };

interface Props {
  findings: FindingRow[];
  /** Detectores sem medição: muda a mensagem de lista vazia (vazio ≠ limpo). */
  blindDetectors: number;
  totalDetectors: number;
  /** Na tela de camada a coluna Camada é redundante. */
  hideLayer?: boolean;
  title?: string;
}

export const PrioritiesTable = ({ findings, blindDetectors, totalDetectors, hideLayer, title }: Props) => {
  const { t } = useT();
  const age = useAge();
  const { selected, select } = useScan();
  const [query, setQuery] = useState('');
  const [severity, setSeverity] = useState<SeverityFilter>('all');
  const [onlyNew, setOnlyNew] = useState(false);

  const newCount = findings.filter((f) => f.status === 'NEW').length;
  const q = query.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      findings
        .filter((f) => severity === 'all' || f.severity === severity)
        .filter((f) => !onlyNew || f.status === 'NEW')
        .filter(
          (f) =>
            !q ||
            f.title.toLowerCase().includes(q) ||
            f.impact.toLowerCase().includes(q) ||
            f.entity.name.toLowerCase().includes(q) ||
            f.detectorId.toLowerCase().includes(q),
        )
        .sort((a, b) => b.penalty - a.penalty),
    [findings, severity, onlyNew, q],
  );
  const isFiltered = severity !== 'all' || onlyNew || q.length > 0;
  const clear = () => {
    setQuery('');
    setSeverity('all');
    setOnlyNew(false);
  };

  const columns = useMemo<DataTableColumnDef<FindingRow>[]>(() => {
    const cols: DataTableColumnDef<FindingRow>[] = [
      {
        id: 'severity',
        header: t('col.severity'),
        accessor: (r) => SEVERITY_RANK[r.severity],
        width: 110,
        cell: ({ rowData }) => <SeverityChip severity={rowData.severity} />,
      },
      {
        id: 'finding',
        header: t('col.finding'),
        accessor: 'title',
        width: '3fr',
        cell: ({ rowData }) => (
          <Flex flexDirection="column" gap={2} style={{ minWidth: 0, padding: '4px 0' }}>
            <Text style={{ fontWeight: 500, overflowWrap: 'anywhere' }}>{rowData.title}</Text>
            <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued, overflowWrap: 'anywhere' }}>
              {rowData.detectorId} · {rowData.impact}
            </Text>
          </Flex>
        ),
      },
      {
        id: 'layer',
        header: t('col.layer'),
        accessor: (r) => t(`layer.${r.layer}`),
        width: '1fr',
      },
      {
        id: 'status',
        header: t('col.status'),
        accessor: 'status',
        width: 120,
        cell: ({ rowData }) => <StatusChip status={rowData.status} />,
      },
      {
        id: 'age',
        header: t('col.age'),
        accessor: (r) => r.ageHours ?? -1,
        width: 100,
        alignment: 'right',
        cell: ({ rowData }) => <>{rowData.ageHours === undefined ? '—' : age(rowData.ageHours)}</>,
      },
      {
        id: 'penalty',
        header: t('col.penalty'),
        accessor: 'penalty',
        width: 110,
        alignment: 'right',
        columnType: 'number',
        formatter: { maximumFractionDigits: 2 },
      },
    ];
    return hideLayer ? cols.filter((c) => c.id !== 'layer') : cols;
  }, [t, age, hideLayer]);

  const emptyMessage = isFiltered
    ? t('priorities.empty.filtered')
    : blindDetectors > 0
      ? t('priorities.empty.blind', { n: blindDetectors })
      : t('priorities.empty.clean', { total: totalDetectors });

  return (
    <Surface elevation="flat" style={{ padding: 16 }}>
      <Flex justifyContent="space-between" alignItems="baseline" gap={12} flexWrap="wrap">
        <div>
          <Heading level={2} style={{ margin: 0, fontSize: 16 }}>
            {title ?? t('priorities.title')}
          </Heading>
          <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued }}>
            {t('priorities.subtitle')}
          </Text>
        </div>
        <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued, fontVariantNumeric: 'tabular-nums' }} aria-live="polite">
          {isFiltered
            ? t('filter.countFiltered', { visible: filtered.length, total: findings.length })
            : t('filter.count', { n: findings.length })}
        </Text>
      </Flex>

      <Flex gap={12} alignItems="center" flexWrap="wrap" style={{ margin: '12px 0' }}>
        <div style={{ flex: '1 1 260px', maxWidth: 420 }}>
          <SearchInput
            value={query}
            onChange={(v) => setQuery(v)}
            placeholder={t('filter.search')}
            aria-label={t('filter.search')}
          />
        </div>
        <ToggleButtonGroup
          value={severity}
          onChange={(v) => setSeverity((v as SeverityFilter) ?? 'all')}
          aria-label={t('filter.severity')}
        >
          {SEVERITIES.map((s) => (
            <ToggleButtonGroup.Item key={s} value={s}>
              {s === 'all' ? t('filter.all') : t(`severity.${s}`)}
            </ToggleButtonGroup.Item>
          ))}
        </ToggleButtonGroup>
        <Switch value={onlyNew} onChange={(v) => setOnlyNew(v)}>
          {t('filter.onlyNew', { n: newCount })}
        </Switch>
      </Flex>

      {filtered.length === 0 ? (
        <EmptyState size="small">
          <EmptyState.Details>{emptyMessage}</EmptyState.Details>
          {isFiltered && (
            <EmptyState.Actions>
              <Button onClick={clear}>{t('filter.clear')}</Button>
            </EmptyState.Actions>
          )}
        </EmptyState>
      ) : (
        <DataTable
          data={filtered}
          columns={columns}
          rowId={(r) => r.fingerprint}
          sortable
          interactiveRows
          activeRow={selected?.fingerprint ?? null}
          onActiveRowChange={(next: string | null | ((prev: string | null) => string | null)) => {
            // O .d.ts declara as duas formas: id direto ou Updater<string | null>.
            const id = typeof next === 'function' ? next(selected?.fingerprint ?? null) : next;
            // A tabela desativa a linha quando o foco vai para o painel; isso
            // não é "fechar". O painel fecha pelo próprio botão.
            if (!id) return;
            select(filtered.find((f) => f.fingerprint === id) ?? null);
          }}
          variant={{ rowDensity: 'comfortable', verticalDividers: false }}
          fullWidth
        />
      )}
    </Surface>
  );
};
