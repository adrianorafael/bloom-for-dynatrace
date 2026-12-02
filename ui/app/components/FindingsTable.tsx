/**
 * Tabela de achados de UM cenário. Os filtros (status + busca) são globais
 * e ficam na FilterBar acima das seções. Linha interativa abre o painel do
 * achado; as colunas secundárias cedem quando o cartão fica estreito.
 */

import { EmptyState } from '@dynatrace/strato-components/content';
import { useContainerSize } from '@dynatrace/strato-components/core';
import { Flex } from '@dynatrace/strato-components/layouts';
import { DataTable, type DataTableColumnDef } from '@dynatrace/strato-components/tables';
import { Text } from '@dynatrace/strato-components/typography';
import Colors from '@dynatrace/strato-design-tokens/colors';
import React, { useMemo, useRef } from 'react';
import { useAge, useT } from '../i18n/I18n';
import { useScan } from '../state/ScanContext';
import type { FindingRow, Severity } from '../state/types';
import { filterRows } from './FilterBar';
import { SeverityChip, StatusChip } from './labels';

const SEVERITY_RANK: Record<Severity, number> = { critical: 0, high: 1, medium: 2, low: 3 };

interface Props {
  rows: FindingRow[];
  /** Mensagem quando o cenário não tem nada no filtro padrão (depende de cobertura). */
  emptyMessage: string;
}

export const FindingsTable = ({ rows, emptyMessage }: Props) => {
  const { t } = useT();
  const age = useAge();
  const { selected, select, filters } = useScan();
  const panelOpen = selected !== null;
  const zeroPenalty = filters.status === 'resolved' || filters.status === 'unknown';
  const isFiltered = filters.status !== 'open' || filters.query.trim().length > 0;

  const boxRef = useRef<HTMLDivElement>(null);
  const { width } = useContainerSize(boxRef);
  const roomy = width === 0 || width >= 760;
  const wide = width === 0 || width >= 700;

  const visible = useMemo(
    () =>
      filterRows(rows, filters).sort((a, b) =>
        // Resolvidos/não reavaliados têm penalidade 0: ordenar por idade.
        zeroPenalty ? (b.ageHours ?? 0) - (a.ageHours ?? 0) : b.penalty - a.penalty,
      ),
    [rows, filters, zeroPenalty],
  );

  const columns = useMemo<DataTableColumnDef<FindingRow>[]>(() => {
    const cols: Array<DataTableColumnDef<FindingRow> & { show: boolean }> = [
      {
        id: 'severity',
        header: t('col.severity'),
        accessor: (r) => SEVERITY_RANK[r.severity],
        width: 100,
        cell: ({ rowData }) => <SeverityChip severity={rowData.severity} />,
        show: true,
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
        show: true,
      },
      {
        id: 'layer',
        header: t('col.layer'),
        accessor: (r) => t(`layer.${r.layer}`),
        width: '1fr',
        show: !panelOpen && roomy,
      },
      {
        id: 'status',
        header: t('col.status'),
        accessor: 'status',
        width: 124,
        cell: ({ rowData }) => <StatusChip status={rowData.status} />,
        show: true,
      },
      {
        id: 'age',
        header: t('col.age'),
        accessor: (r) => r.ageHours ?? -1,
        width: 100,
        alignment: 'right',
        cell: ({ rowData }) => <>{rowData.ageHours === undefined ? '—' : age(rowData.ageHours)}</>,
        show: !panelOpen && wide,
      },
      {
        id: 'penalty',
        header: t('col.penalty'),
        accessor: 'penalty',
        width: 96,
        alignment: 'right',
        columnType: 'number',
        formatter: { maximumFractionDigits: 2 },
        show: !zeroPenalty,
      },
    ];
    return cols
      .filter((c) => c.show)
      .map((c) => {
        const { show, ...def } = c;
        void show;
        return def as DataTableColumnDef<FindingRow>;
      });
  }, [t, age, panelOpen, zeroPenalty, roomy, wide]);

  const active = selected && visible.some((f) => f.fingerprint === selected.fingerprint) ? selected.fingerprint : null;

  return (
    <div ref={boxRef}>
      {visible.length === 0 ? (
        <EmptyState size="small">
          <EmptyState.Details>{isFiltered ? t('priorities.empty.filtered') : emptyMessage}</EmptyState.Details>
        </EmptyState>
      ) : (
        <DataTable
          data={visible}
          columns={columns}
          rowId={(r) => r.fingerprint}
          sortable
          interactiveRows
          activeRow={active}
          onActiveRowChange={(next: string | null | ((prev: string | null) => string | null)) => {
            // O .d.ts declara as duas formas: id direto ou Updater<string | null>.
            const id = typeof next === 'function' ? next(active) : next;
            // A tabela desativa a linha quando o foco vai para o painel; isso
            // não é "fechar". O painel fecha pelo próprio botão.
            if (!id) return;
            select(visible.find((f) => f.fingerprint === id) ?? null);
          }}
          variant={{ rowDensity: 'comfortable', verticalDividers: false }}
          fullWidth
        />
      )}
    </div>
  );
};
