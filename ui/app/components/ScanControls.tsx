/**
 * Botão "Rodar análise" e mensagens de topo, compartilhados entre as telas.
 * Na v2 só sobram no topo mensagens TRANSITÓRIAS (rodando, falhou, erro de
 * leitura, dados antigos, snapshot reconstruído). Cobertura e linha de base
 * foram para junto do score (specs/ui-redesign-v2.md §6.2).
 */

import { Button } from '@dynatrace/strato-components/buttons';
import { MessageContainer, ProgressBar } from '@dynatrace/strato-components/content';
import { Flex } from '@dynatrace/strato-components/layouts';
import { Tooltip } from '@dynatrace/strato-components/overlays';
import { PlayIcon, RefreshIcon } from '@dynatrace/strato-icons';
import React from 'react';
import { useT } from '../i18n/I18n';
import { useScan } from '../state/ScanContext';
import { isRebuilt } from '../state/selectors';
import { BloomLoader } from './BloomMark';

/** Detectores planejados — usado só antes do primeiro scan existir. */
export const PLANNED_DETECTORS = 14;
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
      <Button
        variant="accent"
        onClick={() => void runScan()}
        loading={scanning}
        disabled={scanning}
        style={{ whiteSpace: 'nowrap', minWidth: 'max-content' }}
      >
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
  const { snapshot, source, scanning, scanError, runScan, dismissScanError, loadError, reload } = useScan();
  const total = snapshot?.detectors.total || PLANNED_DETECTORS;
  const ageHours = snapshot ? (Date.now() - new Date(snapshot.timestamp).getTime()) / 3_600_000 : 0;
  return (
    <>
      {scanning && (
        <MessageContainer variant="primary">
          <MessageContainer.Prefix>
            <BloomLoader size={32} label={t('today.running')} />
          </MessageContainer.Prefix>
          <MessageContainer.Title>{t('scan.progress.title')}</MessageContainer.Title>
          <MessageContainer.Description>
            <Flex flexDirection="column" gap={8} style={{ width: '100%' }}>
              <span aria-live="polite">{t('scan.progress.description', { total })}</span>
              {/* Sem progresso por detector na API: indeterminado, sem fingir. */}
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
      {snapshot && !scanning && isRebuilt(snapshot, source) && (
        <MessageContainer variant="neutral">
          <MessageContainer.Title>{t('rebuilt.title')}</MessageContainer.Title>
          <MessageContainer.Description>{t('rebuilt.description')}</MessageContainer.Description>
        </MessageContainer>
      )}
      {snapshot && !scanning && ageHours > STALE_HOURS && (
        <MessageContainer variant="neutral">
          <MessageContainer.Title>{t('banner.stale.title', { n: Math.floor(ageHours / 24) })}</MessageContainer.Title>
          <MessageContainer.Description>{t('banner.stale.description')}</MessageContainer.Description>
        </MessageContainer>
      )}
    </>
  );
};
