/**
 * Histórico — "A curva sobe ou desce?" (UC-07).
 *
 * TimeseriesChart (tendência) + DataTable (valor exato, alternativa textual
 * ao gráfico — WCAG 1.1.1). Pilar null vira ponto AUSENTE, nunca 0: um zero
 * desenharia uma queda que não aconteceu (R7).
 * Fonte: app state (até 500 scans), não Grail.
 */

import { useAppFunction } from '@dynatrace-sdk/react-hooks';
import { Button } from '@dynatrace/strato-components/buttons';
import { SingleValue, TimeseriesChart, type Timeseries } from '@dynatrace/strato-components/charts';
import { EmptyState, MessageContainer, Skeleton } from '@dynatrace/strato-components/content';
import { Grid, Surface, TitleBar } from '@dynatrace/strato-components/layouts';
import { DataTable, type DataTableColumnDef } from '@dynatrace/strato-components/tables';
import { Heading } from '@dynatrace/strato-components/typography';
import React, { useMemo } from 'react';
import { BloomMark } from '../components/BloomMark';
import { useT } from '../i18n/I18n';
import { PAGE_PADDING, RunButton } from '../components/ScanControls';

interface HistoryEntry {
  scanId: string;
  timestamp: string;
  total: number;
  reliability: number | null;
  efficiency: number | null;
  hygiene: number | null;
  delta: number | null;
  findings: number;
  new: number;
  resolved: number;
  persisting: number;
  unknown: number;
  durationMs: number;
  scannedBytes: number;
  detectorsOk: number;
  detectorsNoData: number;
  detectorsError: number;
  archivedToGrail: boolean;
}

interface HistoryResponse {
  entries: HistoryEntry[];
  source: 'cache';
  durable: boolean;
}

const SERIES = [
  { key: 'total', label: 'score.title' },
  { key: 'reliability', label: 'pillar.reliability' },
  { key: 'efficiency', label: 'pillar.efficiency' },
  { key: 'hygiene', label: 'pillar.hygiene' },
] as const;

/** Converte e asserta o contrato do TimeseriesChart antes de renderizar (R7). */
export function toTimeseries(entries: HistoryEntry[], label: (k: (typeof SERIES)[number]['label']) => string): Timeseries[] {
  // Cada scan cobre o intervalo até o scan seguinte: pontos contíguos viram
  // linha, e um scan sem medição (null) deixa um buraco real (gapPolicy="gap").
  const times = entries.map((e) => new Date(e.timestamp));
  return SERIES.map((s) => {
    const datapoints = entries
      .map((e, i) => ({ e, start: times[i], end: times[i + 1] ?? new Date(times[i].getTime() + 1) }))
      .filter(({ e, start }) => typeof e[s.key] === 'number' && Number.isFinite(e[s.key] as number) && !Number.isNaN(start.getTime()))
      .map(({ e, start, end }) => ({ start, end, value: e[s.key] as number }));
    return { name: label(s.label), datapoints };
  });
}

export const History = () => {
  const { t, intl } = useT();
  const { data, isLoading, error, refetch } = useAppFunction<HistoryResponse>({
    name: 'get-history',
    data: {},
  });

  const entries = useMemo(() => data?.entries ?? [], [data]);
  const last = entries[entries.length - 1];
  const first = entries[0];
  const trend = last && first ? last.total - first.total : 0;
  const tsData = useMemo(() => toTimeseries(entries, (k) => t(k)), [entries, t]);
  const avgCoverage =
    entries.length > 0
      ? entries.reduce((a, e) => a + e.detectorsOk / Math.max(1, e.detectorsOk + e.detectorsNoData + e.detectorsError), 0) /
        entries.length
      : 0;
  const anyGrail = entries.some((e) => e.archivedToGrail);

  const columns = useMemo<DataTableColumnDef<HistoryEntry>[]>(
    () => [
      {
        id: 'when',
        header: t('history.col.when'),
        accessor: (e) => new Date(e.timestamp),
        columnType: 'datetime',
        width: 180,
      },
      { id: 'score', header: t('history.col.score'), accessor: 'total', columnType: 'number', alignment: 'right', width: 90 },
      {
        id: 'delta',
        header: t('history.col.delta'),
        accessor: (e) => e.delta ?? 0,
        alignment: 'right',
        width: 110,
        cell: ({ rowData }) => (
          <>
            {rowData.delta === null
              ? t('score.delta.baseline')
              : rowData.delta === 0
                ? '—'
                : `${rowData.delta > 0 ? '+' : ''}${rowData.delta}`}
          </>
        ),
      },
      ...(['reliability', 'efficiency', 'hygiene'] as const).map(
        (k): DataTableColumnDef<HistoryEntry> => ({
          id: k,
          header: t(`pillar.${k}`),
          accessor: (e) => e[k] ?? -1,
          alignment: 'right',
          width: 120,
          cell: ({ rowData }) => <>{rowData[k] === null ? '—' : intl.formatNumber(rowData[k])}</>,
        }),
      ),
      { id: 'open', header: t('history.col.open'), accessor: 'findings', columnType: 'number', alignment: 'right', width: 90 },
      { id: 'new', header: t('changes.new'), accessor: 'new', columnType: 'number', alignment: 'right', width: 80 },
      { id: 'resolved', header: t('changes.resolved'), accessor: 'resolved', columnType: 'number', alignment: 'right', width: 100 },
      { id: 'unknown', header: t('changes.unknown'), accessor: 'unknown', columnType: 'number', alignment: 'right', width: 110 },
      {
        id: 'coverage',
        header: t('history.col.coverage'),
        accessor: (e) => e.detectorsOk,
        alignment: 'right',
        width: 140,
        cell: ({ rowData }) => {
          const total = rowData.detectorsOk + rowData.detectorsNoData + rowData.detectorsError;
          return (
            <>
              {t('history.coverage', { ok: rowData.detectorsOk, total })}
              {rowData.detectorsError > 0 ? ` · ${t('history.coverage.failed', { n: rowData.detectorsError })}` : ''}
            </>
          );
        },
      },
      {
        id: 'duration',
        header: t('history.col.duration'),
        accessor: 'durationMs',
        alignment: 'right',
        width: 100,
        cell: ({ rowData }) => (
          <>{rowData.durationMs < 0 ? '—' : `${intl.formatNumber(rowData.durationMs / 1000, { maximumFractionDigits: 1 })} s`}</>
        ),
      },
      {
        id: 'scanned',
        header: t('history.col.scanned'),
        accessor: 'scannedBytes',
        alignment: 'right',
        width: 130,
        cell: ({ rowData }) => {
          if (rowData.scannedBytes < 0) return <>—</>;
          const gb = rowData.scannedBytes / 1024 ** 3;
          return <>{gb < 0.001 ? `< ${intl.formatNumber(0.001)} GB` : `${intl.formatNumber(gb, { maximumFractionDigits: 3 })} GB`}</>;
        },
      },
    ],
    [t, intl],
  );

  return (
    <div style={PAGE_PADDING}>
      <TitleBar>
        <TitleBar.Title>{t('history.title')}</TitleBar.Title>
        <TitleBar.Subtitle>
          {t('history.note.state')}
          {anyGrail ? ` ${t('history.note.grail')}` : ''}
        </TitleBar.Subtitle>
      </TitleBar>

      {isLoading && <Skeleton height={360} width="100%" />}

      {error && !isLoading && (
        <MessageContainer variant="critical">
          <MessageContainer.Title>{t('history.load.failed')}</MessageContainer.Title>
          <MessageContainer.Description>{(error).message}</MessageContainer.Description>
          <MessageContainer.Actions>
            <Button onClick={() => void refetch()}>{t('action.retry')}</Button>
          </MessageContainer.Actions>
        </MessageContainer>
      )}

      {!isLoading && !error && entries.length < 2 && (
        <EmptyState>
          <EmptyState.Visual>
            <BloomMark size={72} />
          </EmptyState.Visual>
          <EmptyState.Title>{entries.length === 0 ? t('history.empty.none') : t('history.empty.one')}</EmptyState.Title>
          <EmptyState.Details>{t('history.empty.description')}</EmptyState.Details>
          <EmptyState.Actions>
            <RunButton />
          </EmptyState.Actions>
        </EmptyState>
      )}

      {!isLoading && entries.length >= 2 && (
        <>
          <Surface elevation="flat" style={{ padding: 16 }}>
            <Grid gridTemplateColumns="repeat(auto-fit, minmax(150px, 1fr))" gap={16}>
              <SingleValue data={last.total} label={t('history.kpi.current')} height={88} />
              <SingleValue data={`${trend > 0 ? '+' : ''}${trend}`} label={t('history.kpi.change')} />
              <SingleValue data={entries.length} label={t('history.kpi.scans')} height={88} />
              <SingleValue
                data={intl.formatNumber(avgCoverage, { style: 'percent', maximumFractionDigits: 0 })}
                label={t('history.kpi.coverage')} height={88}
              />
            </Grid>
          </Surface>

          <Surface elevation="flat" style={{ padding: 16 }}>
            <Heading level={2} style={{ margin: '0 0 12px', fontSize: 16 }}>
              {t('history.chart')}
            </Heading>
            <TimeseriesChart data={tsData} gapPolicy="gap" height={280} />
          </Surface>

          <Surface elevation="flat" style={{ padding: 16 }}>
            <Heading level={2} style={{ margin: '0 0 12px', fontSize: 16 }}>
              {t('history.table')}
            </Heading>
            <DataTable
              data={[...entries].reverse()}
              columns={columns}
              rowId={(e) => e.scanId}
              sortable
              fullWidth
              variant={{ rowDensity: 'condensed' }}
            >
              <DataTable.Pagination defaultPageSize={20} />
            </DataTable>
          </Surface>
        </>
      )}
    </div>
  );
};
