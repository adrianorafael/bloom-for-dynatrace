/**
 * Lista de achados do escopo (specs/ui-redesign-v2.md §4.2 e §5).
 *
 * As contagens por status SÃO os rótulos do filtro — resumo e detalhe na
 * mesma região (Gestalt). Resolvidos e Não reavaliados agora podem ser
 * listados (antes a tabela só recebia abertos). Os filtros vivem no
 * ScanContext e persistem ao descascar de uma camada para outra.
 */

import { Button } from '@dynatrace/strato-components/buttons';
import { useContainerSize } from '@dynatrace/strato-components/core';
import { EmptyState } from '@dynatrace/strato-components/content';
import { SearchInput, ToggleButtonGroup } from '@dynatrace/strato-components/forms';
import { Flex, Surface } from '@dynatrace/strato-components/layouts';
import { DataTable, type DataTableColumnDef } from '@dynatrace/strato-components/tables';
import { Heading, Text } from '@dynatrace/strato-components/typography';
import Colors from '@dynatrace/strato-design-tokens/colors';
import React, { useMemo, useRef } from 'react';
import { useAge, useT } from '../i18n/I18n';
import type { MessageId } from '../i18n/messages';
import { DEFAULT_FILTERS, useScan } from '../state/ScanContext';
import { STATUS_FILTERS, matchesStatus, pillarOf, statusCounts, type StatusFilter } from '../state/selectors';
import { PILLARS, type CatalogEntry, type FindingRow, type LayerName, type Pillar, type Severity } from '../state/types';
import { PRIORITIES_HEADING_ID } from './ScoreCard';
import { SeverityChip, StatusChip } from './labels';

const SEVERITY_RANK: Record<Severity, number> = { critical: 0, high: 1, medium: 2, low: 3 };
const STATUS_LABEL: Record<StatusFilter, MessageId> = {
  open: 'filter.status.open',
  new: 'filter.status.new',
  persisting: 'filter.status.persisting',
  resolved: 'filter.status.resolved',
  unknown: 'filter.status.unknown',
};

interface Props {
  /** Todos os achados do escopo, qualquer status. */
  rows: FindingRow[];
  catalog: CatalogEntry[];
  /** null = ambiente inteiro. */
  layer: LayerName | null;
  /** Mensagem de lista vazia sem filtros (depende de cobertura). */
  emptyMessage: string;
  /** Total de resolvidos do snapshot (o cache pode ter cortado linhas). */
  resolvedTotal?: number;
}

export const FindingsTable = ({ rows, catalog, layer, emptyMessage, resolvedTotal }: Props) => {
  const { t } = useT();
  const age = useAge();
  const { selected, select, filters, setFilters } = useScan();
  const isEnv = layer === null;
  const pillar = isEnv ? filters.pillar : 'all';
  const panelOpen = selected !== null;
  // As colunas respondem à largura REAL do cartão (painel aberto, 1024 px…),
  // não à da janela: abaixo do limite elas cedem lugar à coluna Achado.
  const boxRef = useRef<HTMLDivElement>(null);
  const { width } = useContainerSize(boxRef);
  const roomy = width === 0 || width >= 760;
  const wide = width === 0 || width >= 700;
  const zeroPenalty = filters.status === 'resolved' || filters.status === 'unknown';

  const counts = useMemo(() => statusCounts(rows), [rows]);
  const q = filters.query.trim().toLowerCase();
  const visible = useMemo(
    () =>
      rows
        .filter((f) => matchesStatus(f, filters.status))
        .filter((f) => pillar === 'all' || pillarOf(f, catalog) === pillar)
        .filter(
          (f) =>
            !q ||
            f.title.toLowerCase().includes(q) ||
            f.impact.toLowerCase().includes(q) ||
            f.entity.name.toLowerCase().includes(q) ||
            f.detectorId.toLowerCase().includes(q),
        )
        // Resolvidos/não reavaliados têm penalidade 0: ordenar por idade.
        .sort((a, b) => (zeroPenalty ? (b.ageHours ?? 0) - (a.ageHours ?? 0) : b.penalty - a.penalty)),
    [rows, filters.status, pillar, catalog, q, zeroPenalty],
  );
  const isFiltered = filters.status !== 'open' || pillar !== 'all' || q.length > 0;

  const detectorTitle = (id: string) => {
    const key = `detector.${id}` as MessageId;
    const v = t(key);
    return v === key ? (catalog.find((d) => d.id === id)?.title ?? id) : v;
  };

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
        show: isEnv && !panelOpen && roomy,
      },
      {
        id: 'pillar',
        header: t('col.pillar'),
        accessor: (r) => {
          const p = pillarOf(r, catalog);
          return p ? t(`pillar.${p}`) : '—';
        },
        width: '1fr',
        show: isEnv && !panelOpen && roomy,
      },
      {
        id: 'detector',
        header: t('col.detector'),
        accessor: (r) => `${r.detectorId} · ${detectorTitle(r.detectorId)}`,
        width: '1.5fr',
        show: !isEnv && !panelOpen && roomy,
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
        // Com o painel aberto a idade está no próprio painel; a coluna Achado precisa do espaço.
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
    return cols.filter((c) => c.show).map((c) => {
      const { show, ...def } = c;
      void show;
      return def as DataTableColumnDef<FindingRow>;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t, age, isEnv, panelOpen, zeroPenalty, catalog, roomy, wide]);

  const resolvedVisible = rows.filter((f) => f.status === 'RESOLVED').length;

  return (
    <Surface elevation="flat" style={{ padding: 16 }} ref={boxRef}>
      <Flex justifyContent="space-between" alignItems="baseline" gap={12} flexWrap="wrap">
        <div id={PRIORITIES_HEADING_ID} tabIndex={-1} style={{ outlineOffset: 4 }}>
          <Heading level={2} style={{ margin: 0, fontSize: 16 }}>
            {isEnv ? t('priorities.title.scope') : t('priorities.title.layer', { layer: t(`layer.${layer}`) })}
          </Heading>
          <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued }}>
            {t('priorities.subtitle')}
          </Text>
        </div>
        <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued, fontVariantNumeric: 'tabular-nums' }} aria-live="polite">
          {t('filter.count', { n: visible.length })}
        </Text>
      </Flex>

      <Flex gap={12} alignItems="center" flexWrap="wrap" style={{ margin: '12px 0' }}>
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
        {isEnv && (
          <ToggleButtonGroup
            value={filters.pillar}
            onChange={(v) => setFilters({ ...filters, pillar: (v as Pillar | 'all') ?? 'all' })}
            aria-label={t('filter.pillar')}
          >
            <ToggleButtonGroup.Item value="all">{t('filter.pillar.all')}</ToggleButtonGroup.Item>
            {PILLARS.map((p) => (
              <ToggleButtonGroup.Item key={p} value={p}>
                {t(`pillar.${p}`)}
              </ToggleButtonGroup.Item>
            ))}
          </ToggleButtonGroup>
        )}
        <div style={{ flex: '1 1 220px', maxWidth: 360 }}>
          <SearchInput
            value={filters.query}
            onChange={(v) => setFilters({ ...filters, query: v })}
            placeholder={t('filter.search')}
            aria-label={t('filter.search')}
          />
        </div>
      </Flex>

      {visible.length === 0 ? (
        <EmptyState size="small">
          <EmptyState.Details>{isFiltered ? t('priorities.empty.filtered') : emptyMessage}</EmptyState.Details>
          {isFiltered && (
            <EmptyState.Actions>
              <Button onClick={() => setFilters(DEFAULT_FILTERS)}>{t('filter.clear')}</Button>
            </EmptyState.Actions>
          )}
        </EmptyState>
      ) : (
        <DataTable
          data={visible}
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
            select(visible.find((f) => f.fingerprint === id) ?? null);
          }}
          variant={{ rowDensity: 'comfortable', verticalDividers: false }}
          fullWidth
        />
      )}

      {isEnv && filters.status === 'resolved' && resolvedTotal !== undefined && resolvedVisible < resolvedTotal && (
        <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued, display: 'block', marginTop: 8 }}>
          {t('resolved.truncated', { visible: resolvedVisible, total: resolvedTotal })}
        </Text>
      )}
    </Surface>
  );
};
