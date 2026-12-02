/**
 * Nível 1 — "Hoje": o que priorizar e quanto confiar.
 *
 * Ordem de leitura (F): título + ação → avisos → score | mudanças →
 * prioridades (aberta, sem clique) → onde dói | cobertura → detalhes técnicos.
 * A frescura do dado está sempre no subtítulo (Nielsen #1).
 */

import { Button } from '@dynatrace/strato-components/buttons';
import { EmptyState, MessageContainer, ProgressBar, Skeleton } from '@dynatrace/strato-components/content';
import { Flex, Grid, TitleBar } from '@dynatrace/strato-components/layouts';
import { Tooltip } from '@dynatrace/strato-components/overlays';
import { PlayIcon, RefreshIcon } from '@dynatrace/strato-icons';
import React from 'react';
import { BloomLoader, BloomMark } from '../components/BloomMark';
import { ChangeSummary } from '../components/ChangeSummary';
import { COVERAGE_ANCHOR, Coverage } from '../components/Coverage';
import { PrioritiesTable } from '../components/PrioritiesTable';
import { ScanDetails } from '../components/ScanDetails';
import { ScorePanel } from '../components/ScorePanel';
import { WhereItHurts } from '../components/WhereItHurts';
import { useT, useTimeAgo } from '../i18n/I18n';
import { useScan } from '../state/ScanContext';
import { isOpen } from '../state/types';

/** Detectores planejados — usado só antes do primeiro scan existir. */
const PLANNED_DETECTORS = 14;
const STALE_HOURS = 24;

export const PAGE_PADDING = { padding: '16px 24px 32px', display: 'flex', flexDirection: 'column', gap: 16 } as const;

export const RunButton = () => {
  const { t, intl } = useT();
  const { snapshot, scanning, runScan } = useScan();
  const gb = snapshot ? snapshot.scannedBytes / 1024 ** 3 : null;
  return (
    <Tooltip
      text={
        gb === null
          ? t('today.run.tooltip.first')
          : t('today.run.tooltip', { gb: intl.formatNumber(gb, { maximumFractionDigits: 2 }) })
      }
    >
      <Button variant="accent" onClick={() => void runScan()} loading={scanning} disabled={scanning} style={{ whiteSpace: 'nowrap', minWidth: 'max-content' }}>
        <Button.Prefix>
          <PlayIcon />
        </Button.Prefix>
        {scanning ? t('today.running') : snapshot ? t('today.run') : t('empty.firstRun.action')}
      </Button>
    </Tooltip>
  );
};

export const ScanMessages = () => {
  const { t } = useT();
  const { snapshot, scanning, scanError, runScan, dismissScanError, loadError, reload } = useScan();
  const total = snapshot?.detectors.total ?? PLANNED_DETECTORS;
  return (
    <>
      {scanning && (
        <MessageContainer variant="primary">
          <MessageContainer.Prefix>
            <BloomLoader size={32} label={t('today.running')} />
          </MessageContainer.Prefix>
          <MessageContainer.Title>{t('scan.progress.title', { total })}</MessageContainer.Title>
          <MessageContainer.Description>
            <Flex flexDirection="column" gap={8} style={{ width: '100%' }}>
              <span aria-live="polite">{t('scan.progress.description')}</span>
              {/* Sem progresso por detector na API: indeterminado, sem fingir (Q2). */}
              <ProgressBar value="indeterminate" aria-label={t('today.running')} />
            </Flex>
          </MessageContainer.Description>
        </MessageContainer>
      )}
      {scanError && !scanning && (
        <MessageContainer variant="critical" onDismiss={dismissScanError}>
          <MessageContainer.Title>{t('scan.failed.title')}</MessageContainer.Title>
          <MessageContainer.Description>{t('scan.failed.description', { message: scanError })}</MessageContainer.Description>
          <MessageContainer.Actions>
            <Button onClick={() => void runScan()}>
              <Button.Prefix>
                <RefreshIcon />
              </Button.Prefix>
              {t('action.retry')}
            </Button>
          </MessageContainer.Actions>
        </MessageContainer>
      )}
      {loadError && !snapshot && (
        <MessageContainer variant="critical">
          <MessageContainer.Title>{t('load.failed.title')}</MessageContainer.Title>
          <MessageContainer.Description>{loadError.message}</MessageContainer.Description>
          <MessageContainer.Actions>
            <Button onClick={reload}>{t('action.retry')}</Button>
          </MessageContainer.Actions>
        </MessageContainer>
      )}
    </>
  );
};

export const Today = () => {
  const { t } = useT();
  const timeAgo = useTimeAgo();
  const { snapshot, isLoading, scanning, loadError } = useScan();

  const total = snapshot?.detectors.total ?? PLANNED_DETECTORS;
  const blind = snapshot ? snapshot.detectors.total - snapshot.detectors.ok : 0;
  const ageHours = snapshot ? (Date.now() - new Date(snapshot.timestamp).getTime()) / 3_600_000 : 0;

  const subtitle = snapshot
    ? `${t('today.subtitle.lastScan', { ago: timeAgo(snapshot.timestamp) })} · ${t('today.subtitle.coverage', {
        ok: snapshot.detectors.ok,
        total: snapshot.detectors.total,
      })}`
    : undefined;

  return (
    <div style={PAGE_PADDING}>
      <TitleBar>
        <TitleBar.Title>{t('today.title')}</TitleBar.Title>
        {subtitle && <TitleBar.Subtitle>{subtitle}</TitleBar.Subtitle>}
        {(snapshot || scanning) && (
          <TitleBar.Action>
            <RunButton />
          </TitleBar.Action>
        )}
      </TitleBar>

      <ScanMessages />

      {isLoading && !snapshot && (
        <Flex flexDirection="column" gap={16} aria-busy="true">
          <Grid gridTemplateColumns="5fr 7fr" gap={16}>
            <Skeleton height={200} width="100%" />
            <Skeleton height={200} width="100%" />
          </Grid>
          <Skeleton height={320} width="100%" />
        </Flex>
      )}

      {!isLoading && !snapshot && !scanning && !loadError && (
        <EmptyState>
          <EmptyState.Visual>
            <BloomMark size={72} />
          </EmptyState.Visual>
          <EmptyState.Title>{t('empty.firstRun.title')}</EmptyState.Title>
          <EmptyState.Details>{t('empty.firstRun.description', { total })}</EmptyState.Details>
          <EmptyState.Actions>
            <RunButton />
          </EmptyState.Actions>
        </EmptyState>
      )}

      {snapshot && (
        <>
          {blind > 0 && (
            <MessageContainer variant="warning">
              <MessageContainer.Title>{t('banner.blind.title', { n: blind, total })}</MessageContainer.Title>
              <MessageContainer.Description>{t('banner.blind.description')}</MessageContainer.Description>
              <MessageContainer.Actions>
                <Button
                  onClick={() => {
                    const el = document.getElementById(COVERAGE_ANCHOR);
                    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    el?.focus({ preventScroll: true });
                  }}
                >
                  {t('banner.blind.action')}
                </Button>
              </MessageContainer.Actions>
            </MessageContainer>
          )}
          {snapshot.score.delta === null && (
            <MessageContainer variant="neutral">
              <MessageContainer.Title>{t('banner.baseline.title')}</MessageContainer.Title>
              <MessageContainer.Description>{t('banner.baseline.description')}</MessageContainer.Description>
            </MessageContainer>
          )}
          {ageHours > STALE_HOURS && !scanning && (
            <MessageContainer variant="neutral">
              <MessageContainer.Title>{t('banner.stale.title', { n: Math.floor(ageHours / 24) })}</MessageContainer.Title>
              <MessageContainer.Description>{t('banner.stale.description')}</MessageContainer.Description>
            </MessageContainer>
          )}

          <Grid gridTemplateColumns="repeat(auto-fit, minmax(340px, 1fr))" gap={16}>
            <ScorePanel score={snapshot.score} />
            <ChangeSummary counts={snapshot.counts} />
          </Grid>

          <PrioritiesTable
            findings={snapshot.findings.filter(isOpen)}
            blindDetectors={blind}
            totalDetectors={total}
          />

          <Grid gridTemplateColumns="repeat(auto-fit, minmax(340px, 1fr))" gap={16}>
            <WhereItHurts findings={snapshot.findings} layers={snapshot.layers} />
            <Coverage catalog={snapshot.catalog ?? []} />
          </Grid>

          <ScanDetails snapshot={snapshot} />
        </>
      )}
    </div>
  );
};
