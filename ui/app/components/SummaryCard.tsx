/**
 * Resumo do dia — três subgrupos numa região só (Gestalt):
 *  1. Veredito: score, variação e confiança (o aviso de cobertura fica
 *     colado no número que ele qualifica).
 *  2. Roteiro: os três cenários em sequência (① → ② → ③), cada um com o
 *     valor do pilar e os achados abertos. Clicar leva à seção.
 *  3. Desde a última análise: atalhos do filtro de status.
 */

import { Divider, Flex, Surface } from '@dynatrace/strato-components/layouts';
import { Heading, Link, Text } from '@dynatrace/strato-components/typography';
import Colors from '@dynatrace/strato-design-tokens/colors';
import { WarningIcon } from '@dynatrace/strato-icons';
import React from 'react';
import { useT } from '../i18n/I18n';
import type { MessageId } from '../i18n/messages';
import { DEFAULT_FILTERS, useScan } from '../state/ScanContext';
import type { ScenarioView, StatusFilter } from '../state/selectors';
import type { Snapshot } from '../state/types';
import { SCENARIO_TEXT, scenarioAnchor } from './scenarios';

export const FILTER_BAR_ID = 'bloom-filter-bar';

/** Link com semântica de botão, sem a moldura nativa do <button>. */
export const LINK_BUTTON: React.CSSProperties = {
  border: 'none',
  background: 'none',
  padding: 0,
  font: 'inherit',
  cursor: 'pointer',
  textAlign: 'left',
};

export const goTo = (id: string) => {
  const el = document.getElementById(id);
  el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  el?.focus({ preventScroll: true });
};

const Group = ({ title, children, flex }: { title: string; children: React.ReactNode; flex: string }) => (
  <Flex flexDirection="column" gap={8} style={{ flex, minWidth: 0 }}>
    <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued, fontWeight: 500 }}>
      {title}
    </Text>
    {children}
  </Flex>
);

export const SummaryCard = ({
  snapshot,
  scenarios,
  rebuilt,
}: {
  snapshot: Snapshot;
  scenarios: ScenarioView[];
  rebuilt: boolean;
}) => {
  const { t, intl } = useT();
  const { setFilters } = useScan();
  const { total, delta } = snapshot.score;
  const { ok, total: detTotal } = snapshot.detectors;
  const showDelta = !rebuilt && delta !== null;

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
      !showDelta || !delta ? '' : t(delta > 0 ? 'score.aria.up' : 'score.aria.down', { n: Math.abs(delta) }),
  });

  const changes: Array<{ key: StatusFilter; label: MessageId; value: number }> = [
    { key: 'new', label: 'changes.new', value: snapshot.counts.new },
    { key: 'resolved', label: 'changes.resolved', value: snapshot.counts.resolved },
    { key: 'persisting', label: 'changes.persisting', value: snapshot.counts.persisting },
    { key: 'unknown', label: 'changes.unknown', value: snapshot.counts.unknown },
  ];
  const steps = scenarios.filter((s) => s.pillar !== null);

  return (
    <Surface elevation="flat" style={{ padding: 16 }}>
      <Flex gap={20} flexWrap="wrap" alignItems="stretch">
        {/* 1 · Veredito */}
        <Flex flexDirection="column" gap={6} style={{ flex: '0 1 210px', minWidth: 170 }}>
          <Heading level={2} style={{ margin: 0, fontSize: 16 }}>
            {t('score.title')}
          </Heading>
          <Flex alignItems="baseline" gap={6} role="img" aria-label={aria}>
            <span
              aria-hidden="true"
              style={{ font: '500 48px/1 Roboto, sans-serif', fontVariantNumeric: 'tabular-nums', color: Colors.Text.Neutral.Default }}
            >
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

        {/* 2 · Roteiro: ① → ② → ③ */}
        <Group title={t('summary.route')} flex="3 1 420px">
          <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued, marginTop: -4 }}>
            {t('summary.route.hint')}
          </Text>
          <Flex gap={8} alignItems="stretch" flexWrap="wrap">
            {steps.map((s, i) => {
              const txt = SCENARIO_TEXT[s.pillar!];
              return (
                <React.Fragment key={s.pillar}>
                  {i > 0 && (
                    <Text aria-hidden="true" style={{ alignSelf: 'center', color: Colors.Text.Neutral.Subdued, fontSize: 18 }}>
                      →
                    </Text>
                  )}
                  <button
                    type="button"
                    onClick={() => goTo(scenarioAnchor(s.pillar))}
                    aria-label={`${t('scenario.step', { n: s.step })}: ${t(txt.title)}. ${t('scenario.verdict.open', { n: s.open })}`}
                    style={{
                      ...LINK_BUTTON,
                      flex: '1 1 120px',
                      minWidth: 120,
                      padding: '8px 10px',
                      borderRadius: 8,
                      border: `1px solid ${s.mostImpact ? Colors.Border.Primary.Accent : Colors.Border.Neutral.Default}`,
                      background: Colors.Background.Surface.Default,
                      // <button> não herda a cor do texto: sem isto o título some no tema escuro.
                      color: Colors.Text.Neutral.Default,
                    }}
                  >
                    <Flex flexDirection="column" gap={2}>
                      <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued }}>
                        {s.step} · {t(txt.horizon)}
                      </Text>
                      <Text style={{ fontWeight: 600 }}>{t(txt.title)}</Text>
                      <Text textStyle="small" style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {s.value === null
                          ? t('pillar.notMeasured')
                          : `${t(`pillar.${s.pillar!}`)} ${intl.formatNumber(s.value, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`}
                      </Text>
                      <Text
                        textStyle="small"
                        style={{ color: s.criticals > 0 ? Colors.Text.Critical.Default : Colors.Text.Neutral.Subdued }}
                      >
                        {t('scenario.verdict.open', { n: s.open })}
                        {s.criticals > 0 ? ` · ${t('scenario.verdict.criticals', { n: s.criticals })}` : ''}
                      </Text>
                    </Flex>
                  </button>
                </React.Fragment>
              );
            })}
          </Flex>
        </Group>

        {/* 3 · Desde a última análise */}
        {showDelta && (
          <>
            <Divider orientation="vertical" />
            <Group title={t('changes.title')} flex="1 1 170px">
              {changes.map((c) => (
                <Flex key={c.key} justifyContent="space-between" alignItems="baseline" gap={12}>
                  <Link
                    as="button"
                    style={LINK_BUTTON}
                    onClick={() => {
                      setFilters({ ...DEFAULT_FILTERS, status: c.key });
                      goTo(FILTER_BAR_ID);
                    }}
                    title={c.key === 'unknown' ? t('changes.unknown.hint') : undefined}
                  >
                    {t(c.label)}
                  </Link>
                  <Text style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 500 }}>{c.value}</Text>
                </Flex>
              ))}
            </Group>
          </>
        )}
      </Flex>
    </Surface>
  );
};
