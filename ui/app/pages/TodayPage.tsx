/**
 * Hoje — a história do dia em três cenários, lida de cima para baixo
 * (specs/ui-redesign-v3.md): resumo → filtro → ① Entrega → ② Capacidade
 * → ③ Dívida. Do que dói agora ao que vai doer com o tempo.
 */

import { EmptyState, Skeleton } from '@dynatrace/strato-components/content';
import { Flex, TitleBar } from '@dynatrace/strato-components/layouts';
import React, { useEffect, useMemo } from 'react';
import { BloomMark } from '../components/BloomMark';
import { FilterBar } from '../components/FilterBar';
import { PAGE_PADDING, PLANNED_DETECTORS, RunButton, ScanMessages } from '../components/ScanControls';
import { ScanDetails } from '../components/ScanDetails';
import { ScenarioSection } from '../components/ScenarioSection';
import { SummaryCard } from '../components/SummaryCard';
import { useT, useTimeAgo } from '../i18n/I18n';
import { useScan } from '../state/ScanContext';
import { isRebuilt, scenarioViews } from '../state/selectors';

export const TodayPage = () => {
  const { t } = useT();
  const timeAgo = useTimeAgo();
  const { snapshot, source, isLoading, scanning, loadError } = useScan();
  const rebuilt = snapshot ? isRebuilt(snapshot, source) : false;
  const scenarios = useMemo(() => (snapshot ? scenarioViews(snapshot) : []), [snapshot]);

  useEffect(() => {
    document.title = `${t('today.title')} · BLOOM`;
  }, [t]);

  return (
    <div style={PAGE_PADDING}>
      <TitleBar>
        <TitleBar.Title>{t('today.title')}</TitleBar.Title>
        {snapshot && <TitleBar.Subtitle>{t('today.subtitle.lastScan', { ago: timeAgo(snapshot.timestamp) })}</TitleBar.Subtitle>}
        {(snapshot || scanning) && (
          <TitleBar.Action>
            <RunButton />
          </TitleBar.Action>
        )}
      </TitleBar>

      <ScanMessages />

      {isLoading && !snapshot && (
        <Flex flexDirection="column" gap={16} aria-busy="true">
          <Skeleton height={168} width="100%" />
          <Skeleton height={280} width="100%" />
          <Skeleton height={200} width="100%" />
        </Flex>
      )}

      {!isLoading && !snapshot && !scanning && !loadError && (
        <EmptyState>
          <EmptyState.Visual>
            <BloomMark size={72} />
          </EmptyState.Visual>
          <EmptyState.Title>{t('empty.firstRun.title')}</EmptyState.Title>
          <EmptyState.Details>{t('empty.firstRun.description', { total: PLANNED_DETECTORS })}</EmptyState.Details>
          <EmptyState.Actions>
            <RunButton />
          </EmptyState.Actions>
        </EmptyState>
      )}

      {snapshot && (
        <>
          <SummaryCard snapshot={snapshot} scenarios={scenarios} rebuilt={rebuilt} />
          <FilterBar rows={snapshot.findings} resolvedTotal={rebuilt ? undefined : snapshot.counts.resolved} />
          {scenarios.map((v) => (
            <ScenarioSection key={v.pillar ?? 'orphan'} view={v} snapshot={snapshot} rebuilt={rebuilt} />
          ))}
          <ScanDetails snapshot={snapshot} />
        </>
      )}
    </div>
  );
};
