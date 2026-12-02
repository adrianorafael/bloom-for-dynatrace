/**
 * Página com escopo — `/` (ambiente inteiro) e `/camadas/:slug` (uma camada)
 * são a MESMA página (specs/ui-redesign-v2.md §2.3 e §3).
 *
 * Três regiões, três perguntas (Gestalt, região comum):
 *   Camadas (onde) · conteúdo do escopo (o quê) · painel do achado (prova).
 * A cebola não some ao entrar numa camada: ela é o mapa, e a seleção nela
 * é o "você está aqui".
 */

import { EmptyState, MessageContainer, Skeleton } from '@dynatrace/strato-components/content';
import { Flex, TitleBar } from '@dynatrace/strato-components/layouts';
import { Breadcrumbs } from '@dynatrace/strato-components/navigation';
import React, { useEffect, useMemo, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FindingsTable } from '../components/FindingsTable';
import { LayerDetectors } from '../components/LayerDetectors';
import { LayersCard } from '../components/LayersCard';
import { OnionMap } from '../components/OnionMap';
import { PAGE_PADDING, PLANNED_DETECTORS, RunButton, ScanMessages } from '../components/ScanControls';
import { ScanDetails } from '../components/ScanDetails';
import { ScoreCard } from '../components/ScoreCard';
import { useT, useTimeAgo } from '../i18n/I18n';
import { useScan } from '../state/ScanContext';
import { detectorsOf, isRebuilt, layerViews, type LayerView } from '../state/selectors';
import { LAYER_ORDER, LAYER_SLUG, isOpen } from '../state/types';

const PLACEHOLDER_LAYERS: LayerView[] = LAYER_ORDER.map((layer, i) => ({
  layer,
  position: i + 1,
  count: 0,
  criticals: 0,
  penalty: 0,
  share: 0,
  state: 'blind',
  healthy: 0,
  total: 0,
}));

export const ScopePage = () => {
  const { t } = useT();
  const timeAgo = useTimeAgo();
  const { slug } = useParams();
  const { snapshot, source, isLoading, scanning, loadError } = useScan();
  const titleRef = useRef<HTMLDivElement>(null);

  const layer = slug ? (LAYER_ORDER.find((l) => LAYER_SLUG[l] === slug) ?? undefined) : null;
  const rebuilt = snapshot ? isRebuilt(snapshot, source) : false;
  const views = useMemo(() => (snapshot ? layerViews(snapshot, rebuilt) : []), [snapshot, rebuilt]);
  const view = layer ? views.find((v) => v.layer === layer) : undefined;

  const scopeTitle = layer ? t(`layer.${layer}`) : t('today.title');
  // Troca de escopo: foco no título e título do documento (a11y, §9.4).
  useEffect(() => {
    document.title = `${scopeTitle} · BLOOM`;
    // O TitleBar.Title não aceita ref/tabIndex: foca o heading que ele renderiza.
    const h = titleRef.current?.querySelector<HTMLElement>('h1, h2, h3');
    if (slug && h) {
      h.tabIndex = -1;
      h.focus({ preventScroll: true });
    }
  }, [scopeTitle, slug]);

  if (layer === undefined) {
    return (
      <div style={PAGE_PADDING}>
        <EmptyState size="small">
          <EmptyState.Title>{t('layer.notFound')}</EmptyState.Title>
          <EmptyState.Actions>
            <Link to="/">{t('layer.back')}</Link>
          </EmptyState.Actions>
        </EmptyState>
      </div>
    );
  }

  const open = snapshot ? snapshot.findings.filter(isOpen) : [];
  const blindDetectors = snapshot ? snapshot.detectors.total - snapshot.detectors.ok : 0;

  const subtitle = !snapshot
    ? undefined
    : layer && view
      ? rebuilt
        ? t('layer.summary.rebuilt', { findings: view.count, share: Math.round(view.share * 100) })
        : t('layer.summary', {
            findings: view.count,
            share: Math.round(view.share * 100),
            ok: view.healthy,
            total: view.total,
          })
      : t('today.subtitle.lastScan', { ago: timeAgo(snapshot.timestamp) });

  return (
    <div style={PAGE_PADDING}>
      <div ref={titleRef}>
      <TitleBar>
        {layer && view && (
          <TitleBar.Navigation>
            <Breadcrumbs>
              <Breadcrumbs.Item as={Link} to="/">
                {t('layer.back')}
              </Breadcrumbs.Item>
              <Breadcrumbs.Item>{t('layers.position', { n: view.position })}</Breadcrumbs.Item>
            </Breadcrumbs>
          </TitleBar.Navigation>
        )}
        <TitleBar.Title>{scopeTitle}</TitleBar.Title>
        {subtitle && <TitleBar.Subtitle>{subtitle}</TitleBar.Subtitle>}
        {(snapshot || scanning) && (
          <TitleBar.Action>
            <RunButton />
          </TitleBar.Action>
        )}
      </TitleBar>
      </div>

      <ScanMessages />

      {isLoading && !snapshot && (
        <Flex gap={16} flexWrap="wrap" aria-busy="true">
          <div style={{ flex: '0 0 300px' }}>
            <Skeleton height={520} width="100%" />
          </div>
          <Flex flexDirection="column" gap={16} style={{ flex: '1 1 480px' }}>
            <Skeleton height={168} width="100%" />
            <Skeleton height={320} width="100%" />
          </Flex>
        </Flex>
      )}

      {!isLoading && !snapshot && !scanning && !loadError && (
        <EmptyState>
          <EmptyState.Visual>
            <div style={{ width: 150 }}>
              <OnionMap layers={PLACEHOLDER_LAYERS} selected={null} decorative size={150} />
            </div>
          </EmptyState.Visual>
          <EmptyState.Title>{t('empty.firstRun.title')}</EmptyState.Title>
          <EmptyState.Details>{t('empty.firstRun.description', { total: PLANNED_DETECTORS })}</EmptyState.Details>
          <EmptyState.Actions>
            <RunButton />
          </EmptyState.Actions>
        </EmptyState>
      )}

      {snapshot && (
        <Flex gap={16} flexWrap="wrap" alignItems="flex-start">
          <div style={{ flex: '0 0 300px', maxWidth: '100%' }}>
            <LayersCard layers={views} selected={layer} totalOpen={open.length} />
          </div>

          <Flex flexDirection="column" gap={16} style={{ flex: '1 1 480px', minWidth: 0 }}>
            {layer === null ? (
              <>
                <ScoreCard snapshot={snapshot} rebuilt={rebuilt} />
                <FindingsTable
                  rows={snapshot.findings}
                  catalog={snapshot.catalog ?? []}
                  layer={null}
                  resolvedTotal={rebuilt ? undefined : snapshot.counts.resolved}
                  emptyMessage={
                    blindDetectors > 0
                      ? t('priorities.empty.blind', { n: blindDetectors })
                      : t('priorities.empty.clean', { total: snapshot.detectors.total })
                  }
                />
                <ScanDetails snapshot={snapshot} />
              </>
            ) : (
              <>
                {view?.state === 'blind' && (
                  <MessageContainer variant="neutral">
                    <MessageContainer.Title>{t('layer.blind.title', { layer: t(`layer.${layer}`) })}</MessageContainer.Title>
                    <MessageContainer.Description>{t('layer.blind.description')}</MessageContainer.Description>
                  </MessageContainer>
                )}
                {!rebuilt && <LayerDetectors layer={layer} groups={detectorsOf(snapshot, layer)} />}
                <FindingsTable
                  rows={snapshot.findings.filter((f) => f.layer === layer)}
                  catalog={snapshot.catalog ?? []}
                  layer={layer}
                  emptyMessage={
                    view?.state === 'blind'
                      ? t('layer.blind.description')
                      : t('layer.empty.clean', { layer: t(`layer.${layer}`) })
                  }
                />
              </>
            )}
          </Flex>
        </Flex>
      )}
    </div>
  );
};
