/**
 * Layer View expansível — 5 camadas em ordem fixa, de fora para dentro.
 * Cada camada abre para revelar as oportunidades daquela camada, agrupadas
 * pelo detector que as produziu.
 *
 * Camada sem detector saudável renderiza TRACEJADA (DEC-027):
 * vazio = "medi e está limpo"; tracejado = "não medi".
 */

import { Flex } from '@dynatrace/strato-components/layouts';
import { Text } from '@dynatrace/strato-components/typography';
import React from 'react';
import {
  RADIUS,
  badgeTone,
  severityTone,
  useBloomTheme,
} from '../theme/bloom-tokens';
import { BlindIcon, CheckIcon, ChevronIcon, LayerIcon, LayersIcon } from './icons';

export type LayerName =
  | 'User Experience'
  | 'Applications'
  | 'Data'
  | 'Network'
  | 'Infrastructure';

export const LAYER_ORDER: LayerName[] = [
  'User Experience',
  'Applications',
  'Data',
  'Network',
  'Infrastructure',
];

/** Escala de roxo do design system, de fora para dentro. */
const LAYER_DOT: Record<LayerName, string> = {
  'User Experience': '#7C5CFC',
  Applications: '#9B87FF',
  Data: '#A891FF',
  Network: '#C7B8FF',
  Infrastructure: '#DED5FF',
};

export interface LayerState {
  measured: boolean;
  healthyDetectors: number;
  totalDetectors: number;
  findings: number;
  criticals: number;
}

export interface CatalogEntry {
  id: string;
  title: string;
  layer: LayerName;
  pillar: string;
  health: 'OK' | 'NO_DATA' | 'PARTIAL' | 'ERROR';
  findings: number;
}

export interface FindingRow {
  fingerprint: string;
  detectorId: string;
  layer: LayerName;
  severity: 'critical' | 'high' | 'medium' | 'low';
  status: 'NEW' | 'PERSISTING' | 'RESOLVED' | 'UNKNOWN';
  title: string;
  impact: string;
  entity: { name: string };
  metric: { value: number; unit: string; threshold?: number };
  penalty: number;
}

const SEVERITY_LABEL: Record<FindingRow['severity'], string> = {
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

const HEALTH_LABEL: Record<CatalogEntry['health'], string> = {
  OK: 'reporting',
  NO_DATA: 'no data',
  PARTIAL: 'partial',
  ERROR: 'error',
};

function formatMetric(m: FindingRow['metric']): string {
  const v = m.value;
  const n =
    Math.abs(v) >= 1000
      ? Math.round(v).toLocaleString('en-US')
      : Math.abs(v) >= 10
        ? v.toFixed(0)
        : v.toFixed(1);
  return `${n} ${m.unit}`;
}

interface Props {
  layers: Record<LayerName, LayerState>;
  catalog: CatalogEntry[];
  /** Já filtrados pela FilterBar — a contagem do cabeçalho reflete o filtro. */
  findings: FindingRow[];
  expanded: LayerName[];
  onToggle: (layer: LayerName) => void;
  onSelect?: (f: FindingRow) => void;
}

export const LayerView = ({
  layers,
  catalog,
  findings,
  expanded,
  onToggle,
  onSelect,
}: Props) => {
  const { tokens, mode } = useBloomTheme();

  const actionable = findings.filter(
    (f) => f.status === 'NEW' || f.status === 'PERSISTING',
  );

  // A barra mostra a PARTICIPAÇÃO da camada na penalidade total — "onde dói mais".
  // Antes mostrava cobertura de detectores, que é quase sempre 100%: um bloco
  // colorido cheio que não informava nada.
  const totalPenalty = actionable.reduce((acc, f) => acc + f.penalty, 0);
  const penaltyByLayer = (layer: LayerName) =>
    actionable
      .filter((f) => f.layer === layer)
      .reduce((acc, f) => acc + f.penalty, 0);

  return (
    <div
      style={{
        background: tokens.surface,
        border: `1px solid ${tokens.border}`,
        borderRadius: RADIUS.xl,
        padding: 24,
        minWidth: 0,
      }}
    >
      <style>{`
        @keyframes bloom-layer-in { from { opacity:0; transform: translateX(-10px);} to {opacity:1; transform:none;} }
        @keyframes bloom-expand { from { opacity:0; transform: translateY(-4px);} to {opacity:1; transform:none;} }
        .bloom-layer { animation: bloom-layer-in 420ms cubic-bezier(.22,1,.36,1) both; }
        .bloom-detail { animation: bloom-expand 240ms ease-out both; }
        @media (prefers-reduced-motion: reduce) {
          .bloom-layer, .bloom-detail { animation: none; }
        }
      `}</style>

      <Flex justifyContent="space-between" alignItems="center" gap={12} style={{ marginBottom: 16 }}>
        <Flex alignItems="center" gap={12} style={{ minWidth: 0 }}>
          <span
            style={{
              width: 32,
              height: 32,
              borderRadius: RADIUS.lg,
              background: badgeTone('brand', tokens, mode).bg,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <LayersIcon size={18} color={tokens.primary} />
          </span>
          <Text style={{ color: tokens.text, font: '600 15px/1.3 Roboto' }}>Layer View</Text>
        </Flex>
        <Text style={{ color: tokens.textMuted, fontSize: 11 }}>
          {actionable.length} opportunities across 14 detectors
        </Text>
      </Flex>

      {LAYER_ORDER.map((layer, i) => {
        const s = layers[layer] ?? {
          measured: false,
          healthyDetectors: 0,
          totalDetectors: 0,
          findings: 0,
          criticals: 0,
        };
        const isOpen = expanded.includes(layer);
        const canOpen = s.totalDetectors > 0;
        const share =
          totalPenalty > 0 ? (penaltyByLayer(layer) / totalPenalty) * 100 : 0;
        const tone = !s.measured
          ? 'muted'
          : s.criticals > 0
            ? 'critical'
            : s.findings > 0
              ? 'warning'
              : 'success';
        const badge = badgeTone(tone, tokens, mode);
        const layerDetectors = catalog.filter((c) => c.layer === layer);

        return (
          <div
            key={layer}
            className="bloom-layer"
            style={{ animationDelay: `${i * 60}ms`, marginBottom: 4 }}
          >
            <button
              type="button"
              onClick={() => canOpen && onToggle(layer)}
              disabled={!canOpen}
              aria-expanded={isOpen}
              aria-label={
                s.measured
                  ? `${layer}: ${s.findings} findings, ${s.criticals} critical, ${s.healthyDetectors} of ${s.totalDetectors} detectors reporting`
                  : `${layer}: not measured`
              }
              style={{
                display: 'grid',
                gridTemplateColumns: '16px minmax(110px, 150px) 1fr auto auto',
                gap: 12,
                alignItems: 'center',
                width: '100%',
                padding: '12px 10px',
                borderRadius: RADIUS.md,
                textAlign: 'left',
                cursor: canOpen ? 'pointer' : 'default',
                background: isOpen ? (mode === 'dark' ? '#1C222B' : '#FAF9F7') : 'transparent',
                border: s.measured
                  ? `1px solid ${isOpen ? tokens.border : 'transparent'}`
                  : `1px dashed ${tokens.border}`,
                opacity: s.measured ? 1 : 0.6,
                minWidth: 0,
              }}
            >
              <span style={{ display: 'inline-flex', opacity: canOpen ? 1 : 0.3 }}>
                <ChevronIcon open={isOpen} size={14} color={tokens.textMuted} />
              </span>

              <Flex alignItems="center" gap={8} style={{ minWidth: 0 }}>
                <LayerIcon layer={layer} size={16} color={LAYER_DOT[layer]} />
                <Text
                  style={{
                    color: tokens.text,
                    fontSize: 13,
                    fontWeight: 500,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {layer}
                </Text>
              </Flex>

              <div
                style={{
                  height: 8,
                  borderRadius: RADIUS.full,
                  background: mode === 'dark' ? '#2A313B' : '#F0EEE9',
                  overflow: 'hidden',
                  minWidth: 40,
                }}
              >
                <div
                  style={{
                    width: `${Math.max(share > 0 ? 2 : 0, share)}%`,
                    height: '100%',
                    borderRadius: RADIUS.full,
                    background:
                      tone === 'critical'
                        ? tokens.critical
                        : tone === 'warning'
                          ? tokens.warning
                          : tone === 'success'
                            ? tokens.success
                            : tokens.textMuted,
                    transition: 'width 420ms cubic-bezier(.22,1,.36,1)',
                  }}
                />
              </div>

              <Text
                style={{
                  color: tokens.textMuted,
                  fontSize: 12,
                  fontWeight: 500,
                  fontVariantNumeric: 'tabular-nums',
                  whiteSpace: 'nowrap',
                }}
              >
                {share >= 1 ? `${Math.round(share)}% of impact` : `${s.healthyDetectors}/${s.totalDetectors} probes`}
              </Text>

              <span
                style={{
                  font: '500 11.5px/1 Roboto',
                  padding: '5px 8px',
                  borderRadius: 5,
                  background: badge.bg,
                  color: badge.fg,
                  whiteSpace: 'nowrap',
                  minWidth: 62,
                  textAlign: 'center',
                }}
              >
                {!s.measured
                  ? 'no data'
                  : s.criticals > 0
                    ? `${s.criticals} P1`
                    : s.findings > 0
                      ? `${s.findings}`
                      : 'OK'}
              </span>
            </button>

            {isOpen && (
              <div
                className="bloom-detail"
                style={{
                  padding: '8px 10px 20px 38px',
                  borderLeft: `1px solid ${tokens.border}`,
                  marginLeft: 17,
                  minWidth: 0,
                }}
              >
                {layerDetectors.map((det) => {
                  const items = actionable
                    .filter((f) => f.detectorId === det.id)
                    .sort((a, b) => b.penalty - a.penalty);
                  const detBadge = badgeTone(
                    det.health === 'OK' ? (items.length ? 'brand' : 'success') : 'muted',
                    tokens,
                    mode,
                  );

                  return (
                    <div key={det.id} style={{ marginBottom: 18, minWidth: 0 }}>
                      {/* De qual dos 14 detectores este bloco trata. */}
                      <Flex alignItems="center" gap={8} style={{ marginBottom: 8, minWidth: 0 }}>
                        <span
                          style={{
                            font: '600 10.5px/1 Roboto',
                            padding: '4px 7px',
                            borderRadius: 4,
                            background: detBadge.bg,
                            color: detBadge.fg,
                            letterSpacing: '0.04em',
                            flexShrink: 0,
                          }}
                        >
                          {det.id}
                        </span>
                        <Text
                          style={{
                            color: tokens.text,
                            fontSize: 12.5,
                            fontWeight: 500,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {det.title}
                        </Text>
                        <span style={{ flex: 1, height: 1, background: tokens.border }} />
                        <Text
                          style={{
                            color: det.health === 'OK' ? tokens.textMuted : tokens.warning,
                            fontSize: 11,
                            whiteSpace: 'nowrap',
                            fontStyle: det.health === 'OK' ? 'normal' : 'italic',
                          }}
                        >
                          {det.health === 'OK'
                            ? `${items.length} ${items.length === 1 ? 'finding' : 'findings'}`
                            : HEALTH_LABEL[det.health]}
                        </Text>
                      </Flex>

                      {det.health !== 'OK' ? (
                        <Flex alignItems="center" gap={8} style={{ paddingLeft: 2 }}>
                          <BlindIcon size={14} color={tokens.warning} />
                          <Text style={{ color: tokens.textMuted, fontSize: 12 }}>
                            This detector reported no data — its findings are excluded from
                            the score rather than counted as clean.
                          </Text>
                        </Flex>
                      ) : items.length === 0 ? (
                        <Flex alignItems="center" gap={8} style={{ paddingLeft: 2 }}>
                          <CheckIcon size={14} color={tokens.success} />
                          <Text style={{ color: tokens.textMuted, fontSize: 12 }}>
                            Measured, nothing to prioritize.
                          </Text>
                        </Flex>
                      ) : (
                        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                          {items.map((f) => {
                            const sev = badgeTone(severityTone(f.severity), tokens, mode);
                            return (
                              <li key={f.fingerprint}>
                                <button
                                  type="button"
                                  onClick={() => onSelect?.(f)}
                                  style={{
                                    display: 'grid',
                                    gridTemplateColumns: '1fr auto',
                                    gap: 12,
                                    alignItems: 'start',
                                    width: '100%',
                                    textAlign: 'left',
                                    background: 'transparent',
                                    border: 'none',
                                    borderBottom: `1px solid ${tokens.border}`,
                                    padding: '10px 2px',
                                    cursor: onSelect ? 'pointer' : 'default',
                                    minWidth: 0,
                                  }}
                                >
                                  <div style={{ minWidth: 0 }}>
                                    <Text
                                      style={{
                                        color: tokens.text,
                                        font: '500 13.5px/1.35 Roboto',
                                        display: 'block',
                                        overflowWrap: 'anywhere',
                                      }}
                                    >
                                      {f.title}
                                    </Text>
                                    <Text
                                      style={{
                                        color: tokens.textMuted,
                                        font: '400 12px/1.5 Roboto',
                                        display: 'block',
                                        marginTop: 3,
                                        overflowWrap: 'anywhere',
                                      }}
                                    >
                                      {f.impact}
                                    </Text>
                                  </div>

                                  <Flex
                                    flexDirection="column"
                                    alignItems="flex-end"
                                    gap={4}
                                    style={{ flexShrink: 0 }}
                                  >
                                    <span
                                      style={{
                                        font: '500 11px/1 Roboto',
                                        padding: '4px 7px',
                                        borderRadius: 5,
                                        background: sev.bg,
                                        color: sev.fg,
                                        whiteSpace: 'nowrap',
                                      }}
                                    >
                                      {SEVERITY_LABEL[f.severity]}
                                    </span>
                                    <Text
                                      style={{
                                        color: tokens.text,
                                        font: '500 12.5px/1 Roboto',
                                        fontVariantNumeric: 'tabular-nums',
                                        whiteSpace: 'nowrap',
                                      }}
                                    >
                                      {formatMetric(f.metric)}
                                    </Text>
                                    <Text
                                      style={{
                                        color: tokens.textMuted,
                                        font: '500 10px/1 Roboto',
                                        letterSpacing: '0.08em',
                                      }}
                                    >
                                      {f.status}
                                    </Text>
                                  </Flex>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
