/**
 * Bloom Score — UM cartão, três subgrupos (specs/ui-redesign-v2.md §4.1):
 *  1. Veredito + confiança: o aviso de cobertura fica colado no número que
 *     ele qualifica (proximidade), em vez de um banner permanente no topo.
 *  2. Pilares: o que compõe o score e quais achados o puxam; "ver" filtra
 *     a lista logo abaixo (causa e efeito ligados).
 *  3. Desde a última análise: cada rótulo é um atalho do filtro de status.
 * O score é um número, não um gauge: a cebola já é a figura circular da tela.
 */

import { MeterBarChart } from '@dynatrace/strato-components/charts';
import { Divider, Flex, Surface } from '@dynatrace/strato-components/layouts';
import { Heading, Link, Text } from '@dynatrace/strato-components/typography';
import Colors from '@dynatrace/strato-design-tokens/colors';
import { WarningIcon } from '@dynatrace/strato-icons';
import React from 'react';
import { useT } from '../i18n/I18n';
import type { MessageId } from '../i18n/messages';
import { DEFAULT_FILTERS, useScan } from '../state/ScanContext';
import { pillarViews, type StatusFilter } from '../state/selectors';
import type { Pillar, Snapshot } from '../state/types';

export const PRIORITIES_HEADING_ID = 'bloom-priorities-heading';

/** Link com semântica de botão (filtra a lista), sem a moldura nativa do <button>. */
const LINK_BUTTON: React.CSSProperties = { border: 'none', background: 'none', padding: 0, font: 'inherit', cursor: 'pointer' };

const focusList = () => {
  const el = document.getElementById(PRIORITIES_HEADING_ID);
  el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  el?.focus({ preventScroll: true });
};

const Sub = ({ title, children, grow = 1 }: { title: string; children: React.ReactNode; grow?: number }) => (
  <Flex flexDirection="column" gap={8} style={{ flex: `${grow} 1 220px`, minWidth: 0 }}>
    <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued, fontWeight: 500 }}>
      {title}
    </Text>
    {children}
  </Flex>
);

export const ScoreCard = ({ snapshot, rebuilt }: { snapshot: Snapshot; rebuilt: boolean }) => {
  const { t, intl } = useT();
  const { setFilters } = useScan();
  const { total, delta } = snapshot.score;
  const { ok, total: detTotal } = snapshot.detectors;
  const showDelta = !rebuilt && delta !== null;

  const applyPillar = (pillar: Pillar) => {
    setFilters({ ...DEFAULT_FILTERS, pillar });
    focusList();
  };
  const applyStatus = (status: StatusFilter) => {
    setFilters({ ...DEFAULT_FILTERS, status });
    focusList();
  };

  const deltaText =
    delta === null
      ? t('score.delta.baseline')
      : delta === 0
        ? t('score.delta.none')
        : `${delta > 0 ? '▲ +' : '▼ '}${intl.formatNumber(delta)} ${t('score.delta.since')}`;
  const deltaColor =
    delta === null || delta === 0
      ? Colors.Text.Neutral.Subdued
      : delta > 0
        ? Colors.Text.Success.Default
        : Colors.Text.Critical.Default;
  const aria = t('score.aria', {
    score: total,
    trend:
      !showDelta || delta === 0 || delta === null
        ? ''
        : t(delta > 0 ? 'score.aria.up' : 'score.aria.down', { n: Math.abs(delta) }),
  });

  const changes: Array<{ key: StatusFilter; label: MessageId; value: number }> = [
    { key: 'new', label: 'changes.new', value: snapshot.counts.new },
    { key: 'resolved', label: 'changes.resolved', value: snapshot.counts.resolved },
    { key: 'persisting', label: 'changes.persisting', value: snapshot.counts.persisting },
    { key: 'unknown', label: 'changes.unknown', value: snapshot.counts.unknown },
  ];

  return (
    <Surface elevation="flat" style={{ padding: 16 }}>
      <Heading level={2} style={{ margin: '0 0 12px', fontSize: 16 }}>
        {t('score.title')}
      </Heading>
      <Flex gap={20} flexWrap="wrap" alignItems="stretch">
        {/* 1 · Veredito + confiança */}
        <Flex flexDirection="column" gap={6} style={{ flex: '0 1 200px', minWidth: 160 }}>
          <Flex alignItems="baseline" gap={6} role="img" aria-label={aria}>
            <span aria-hidden="true" style={{ font: '500 48px/1 Roboto, sans-serif', fontVariantNumeric: 'tabular-nums', color: Colors.Text.Neutral.Default }}>
              {total}
            </span>
            <Text aria-hidden="true" style={{ color: Colors.Text.Neutral.Subdued }}>
              {t('score.outOf')}
            </Text>
          </Flex>
          {!rebuilt && (
            <Text textStyle="small" style={{ color: deltaColor, fontWeight: 500 }}>
              {deltaText}
            </Text>
          )}
          {!rebuilt && ok < detTotal && (
            <Flex gap={6} alignItems="flex-start" style={{ marginTop: 4 }}>
              <WarningIcon size="small" style={{ color: Colors.Text.Warning.Default, flexShrink: 0, marginTop: 2 }} />
              <Flex flexDirection="column" gap={2}>
                <Text textStyle="small" style={{ color: Colors.Text.Warning.Default, fontWeight: 500 }}>
                  {t('score.confidence', { ok, total: detTotal })}
                </Text>
                <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued }}>
                  {t('score.confidence.hint')}
                </Text>
              </Flex>
            </Flex>
          )}
        </Flex>

        <Divider orientation="vertical" />

        {/* 2 · Pilares */}
        <Sub title={t('pillars.title')} grow={2}>
          {pillarViews(snapshot).map((p) => (
            <div key={p.pillar}>
              <Flex justifyContent="space-between" alignItems="baseline" gap={8}>
                <Flex gap={8} alignItems="baseline" flexWrap="wrap" style={{ minWidth: 0 }}>
                  <Text style={{ fontWeight: 500 }}>{t(`pillar.${p.pillar}`)}</Text>
                  {p.value !== null && (
                    <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued }}>
                      {t('pillars.detail', { n: p.count, penalty: intl.formatNumber(p.penalty, { maximumFractionDigits: 1 }) })}
                      {!rebuilt && p.total > 0 && p.healthy < p.total ? ` · ${t('pillars.coverage', { ok: p.healthy, total: p.total })}` : ''}
                    </Text>
                  )}
                  {p.value !== null && p.count > 0 && (
                    <Link
                      as="button"
                      style={LINK_BUTTON}
                      onClick={() => applyPillar(p.pillar)}
                      aria-label={t('pillars.show.aria', { pillar: t(`pillar.${p.pillar}`) })}
                    >
                      {t('pillars.show')}
                    </Link>
                  )}
                </Flex>
                <Text
                  style={{
                    fontVariantNumeric: 'tabular-nums',
                    fontWeight: 500,
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                    color: p.value === null ? Colors.Text.Neutral.Subdued : undefined,
                  }}
                >
                  {p.value === null
                    ? t('pillar.notMeasured')
                    : intl.formatNumber(p.value, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
                </Text>
              </Flex>
              {p.value !== null && <MeterBarChart value={p.value} min={0} max={100} width="100%" height={12} />}
            </div>
          ))}
        </Sub>

        {/* 3 · Desde a última análise */}
        {showDelta && (
          <>
            <Divider orientation="vertical" />
            <Sub title={t('changes.title')}>
              {changes.map((c) => (
                <Flex key={c.key} justifyContent="space-between" alignItems="baseline" gap={12}>
                  <Link
                    as="button"
                    style={LINK_BUTTON}
                    onClick={() => applyStatus(c.key)}
                    title={c.key === 'unknown' ? t('changes.unknown.hint') : undefined}
                  >
                    {t(c.label)}
                  </Link>
                  <Text style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 500 }}>{c.value}</Text>
                </Flex>
              ))}
            </Sub>
          </>
        )}
      </Flex>
    </Surface>
  );
};
