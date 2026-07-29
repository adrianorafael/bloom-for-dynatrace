/**
 * Histórico — evolução do Bloom Score entre scans (UC-07).
 *
 * Fonte: app state, não Grail. A ingestão de bizevents exige
 * `storage:events:write`, não concedido nesta tenant. A tela declara essa
 * limitação em vez de apresentar a série como se fosse auditável.
 */

import { useAppFunction } from '@dynatrace-sdk/react-hooks';
import { Flex } from '@dynatrace/strato-components/layouts';
import { Text } from '@dynatrace/strato-components/typography';
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { BloomLoader } from '../components/BloomLoader';
import { AlertIcon, ClockIcon } from '../components/icons';
import { RADIUS, badgeTone, useBloomTheme } from '../theme/bloom-tokens';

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

type SeriesKey = 'total' | 'reliability' | 'efficiency' | 'hygiene';

const W = 900;
const H = 220;
const PAD = { top: 16, right: 16, bottom: 28, left: 36 };

export const History = () => {
  const { tokens, mode } = useBloomTheme();
  const [visible, setVisible] = useState<Record<SeriesKey, boolean>>({
    total: true,
    reliability: true,
    efficiency: true,
    hygiene: true,
  });

  const { data, isLoading, error } = useAppFunction<HistoryResponse>({
    name: 'get-history',
    data: {},
  });

  const entries = data?.entries ?? [];

  const SERIES: Array<{ key: SeriesKey; label: string; color: string; width: number }> = [
    { key: 'total', label: 'Bloom Score', color: tokens.primary, width: 2.5 },
    { key: 'reliability', label: 'Reliability', color: tokens.critical, width: 1.5 },
    { key: 'efficiency', label: 'Efficiency', color: tokens.warning, width: 1.5 },
    { key: 'hygiene', label: 'Hygiene', color: tokens.success, width: 1.5 },
  ];

  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const x = (i: number) =>
    PAD.left + (entries.length <= 1 ? plotW / 2 : (i / (entries.length - 1)) * plotW);
  const y = (v: number) => PAD.top + plotH - (Math.max(0, Math.min(100, v)) / 100) * plotH;

  const path = (key: SeriesKey) => {
    const pts = entries
      .map((e, i) => ({ i, v: e[key] }))
      .filter((p): p is { i: number; v: number } => typeof p.v === 'number');
    if (pts.length === 0) return '';
    return pts.map((p, n) => `${n === 0 ? 'M' : 'L'}${x(p.i).toFixed(1)} ${y(p.v).toFixed(1)}`).join(' ');
  };

  const last = entries[entries.length - 1];
  const first = entries[0];
  const trend = last && first ? last.total - first.total : 0;

  return (
    <div style={{ background: tokens.bg, minHeight: '100%', padding: 32, minWidth: 0 }}>
      <Flex justifyContent="space-between" alignItems="center" gap={16} flexWrap="wrap" style={{ marginBottom: 20, minWidth: 0 }}>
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
          <ClockIcon size={18} color={tokens.primary} />
        </span>
        <Text style={{ color: tokens.text, font: '600 15px/1.3 Roboto' }}>Score history</Text>
      </Flex>
      <Link to="/" style={{ font: '500 13px/1 Roboto', color: tokens.textMuted, textDecoration: 'none', padding: '9px 14px', borderRadius: RADIUS.md, border: `1px solid ${tokens.border}`, whiteSpace: 'nowrap' }}>← Dashboard</Link>
      </Flex>

      {/* Nota neutra, não alerta: app state é onde este ambiente persiste.
          O que ela informa é o alcance da série, não uma falha. */}
      <Text
        style={{
          color: tokens.textMuted,
          fontSize: 12,
          display: 'block',
          marginBottom: 20,
          lineHeight: 1.5,
        }}
      >
        Kept in app state · up to 500 scans · not queryable by DQL
      </Text>

      {isLoading && (
        <Flex flexDirection="column" alignItems="center" style={{ padding: 64 }}>
          <BloomLoader size={48} />
        </Flex>
      )}

      {error && !isLoading && (
        <Text style={{ color: tokens.critical }}>Could not read history: {error.message}</Text>
      )}

      {!isLoading && !error && entries.length < 2 && (
        <div
          style={{
            background: tokens.surface,
            border: `1px solid ${tokens.border}`,
            borderRadius: RADIUS.xl,
            padding: 48,
            textAlign: 'center',
          }}
        >
          <Text style={{ color: tokens.text, fontSize: 15, display: 'block', marginBottom: 6 }}>
            {entries.length === 0 ? 'No scans recorded yet.' : 'Only one scan so far.'}
          </Text>
          <Text style={{ color: tokens.textMuted, fontSize: 13 }}>
            History needs at least two scans to show a trend.
          </Text>
        </div>
      )}

      {!isLoading && entries.length >= 2 && (
        <>
          <div
            style={{
              background: tokens.surface,
              border: `1px solid ${tokens.border}`,
              borderRadius: RADIUS.xl,
              padding: 24,
              marginBottom: 20,
              minWidth: 0,
            }}
          >
            <Flex justifyContent="space-between" alignItems="baseline" gap={16} flexWrap="wrap" style={{ marginBottom: 16 }}>
              <Flex alignItems="baseline" gap={8}>
                <Text
                  style={{
                    color: tokens.text,
                    font: '500 34px/1 Roboto',
                    fontVariantNumeric: 'tabular-nums',
                    letterSpacing: '-0.03em',
                  }}
                >
                  {last.total}
                </Text>
                <Text
                  style={{
                    color: trend > 0 ? tokens.success : trend < 0 ? tokens.critical : tokens.textMuted,
                    fontSize: 13,
                    fontWeight: 500,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {trend === 0 ? 'flat' : `${trend > 0 ? '+' : ''}${trend}`} over {entries.length} scans
                </Text>
              </Flex>

              <Flex gap={4} flexWrap="wrap" role="group" aria-label="Series">
                {SERIES.map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => setVisible((v) => ({ ...v, [s.key]: !v[s.key] }))}
                    aria-pressed={visible[s.key]}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 7,
                      font: '500 12px/1 Roboto',
                      padding: '7px 11px',
                      borderRadius: RADIUS.md,
                      cursor: 'pointer',
                      background: 'transparent',
                      border: `1px solid ${visible[s.key] ? tokens.border : 'transparent'}`,
                      color: visible[s.key] ? tokens.text : tokens.textMuted,
                      opacity: visible[s.key] ? 1 : 0.5,
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{ width: 10, height: 3, borderRadius: 2, background: s.color }}
                    />
                    {s.label}
                  </button>
                ))}
              </Flex>
            </Flex>

            <div style={{ width: '100%', overflowX: 'auto' }}>
              <svg
                viewBox={`0 0 ${W} ${H}`}
                width="100%"
                height={H}
                role="img"
                aria-label={`Bloom Score over ${entries.length} scans, currently ${last.total}, ${trend >= 0 ? 'up' : 'down'} ${Math.abs(trend)} since the first recorded scan`}
                style={{ minWidth: 420 }}
              >
                {[0, 25, 50, 75, 100].map((g) => (
                  <g key={g}>
                    <line
                      x1={PAD.left}
                      x2={W - PAD.right}
                      y1={y(g)}
                      y2={y(g)}
                      stroke={tokens.border}
                      strokeWidth={1}
                      strokeDasharray={g === 0 ? undefined : '3 4'}
                    />
                    <text
                      x={PAD.left - 8}
                      y={y(g) + 4}
                      textAnchor="end"
                      style={{
                        fill: tokens.textMuted,
                        font: '400 10px Roboto',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {g}
                    </text>
                  </g>
                ))}

                {SERIES.filter((s) => visible[s.key]).map((s) => (
                  <path
                    key={s.key}
                    d={path(s.key)}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={s.width}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))}

                {visible.total &&
                  entries.map((e, i) => (
                    <circle key={e.scanId} cx={x(i)} cy={y(e.total)} r={3} fill={tokens.primary}>
                      <title>{`${new Date(e.timestamp).toLocaleString()} · score ${e.total} · ${e.findings} findings`}</title>
                    </circle>
                  ))}
              </svg>
            </div>
          </div>

          <div
            style={{
              background: tokens.surface,
              border: `1px solid ${tokens.border}`,
              borderRadius: RADIUS.xl,
              padding: 24,
              minWidth: 0,
              overflowX: 'auto',
            }}
          >
            <Text
              style={{
                color: tokens.textMuted,
                fontSize: 11,
                fontWeight: 500,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                display: 'block',
                marginBottom: 12,
              }}
            >
              Scans
            </Text>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 560 }}>
              <thead>
                <tr>
                  {[
                    'When',
                    'Score',
                    'Δ',
                    'Rel',
                    'Eff',
                    'Hyg',
                    'Open',
                    'New',
                    'Resolved',
                    'Unknown',
                    'Probes',
                    'Duration',
                    'Scanned',
                  ].map((h) => (
                    <th
                      key={h}
                      style={{
                        textAlign: h === 'When' ? 'left' : 'right',
                        padding: '8px 10px',
                        borderBottom: `1px solid ${tokens.border}`,
                        font: '500 11px/1 Roboto',
                        letterSpacing: '0.06em',
                        textTransform: 'uppercase',
                        color: tokens.textMuted,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...entries].reverse().map((e) => (
                  <tr key={e.scanId}>
                    {[
                      new Date(e.timestamp).toLocaleString(),
                      e.total,
                      e.delta === null ? 'baseline' : e.delta === 0 ? '—' : `${e.delta > 0 ? '+' : ''}${e.delta}`,
                      e.reliability ?? '—',
                      e.efficiency ?? '—',
                      e.hygiene ?? '—',
                      e.findings,
                      e.new,
                      e.resolved,
                      e.unknown,
                      // Cegueira na mesma linha do score: sem isso não dá para
                      // distinguir melhora real de detector que parou de medir.
                      `${e.detectorsOk}/14${e.detectorsError > 0 ? ` (${e.detectorsError}✕)` : ''}`,
                      // -1 = scan gravado antes de o resumo de execução existir.
                      e.durationMs < 0 ? '—' : `${(e.durationMs / 1000).toFixed(1)}s`,
                      e.scannedBytes < 0
                        ? '—'
                        : e.scannedBytes / 1024 ** 3 < 0.001
                          ? '<0.001 GB'
                          : `${(e.scannedBytes / 1024 ** 3).toFixed(3)} GB`,
                    ].map((cell, ci) => (
                      <td
                        key={ci}
                        style={{
                          textAlign: ci === 0 ? 'left' : 'right',
                          padding: '10px',
                          borderBottom: `1px solid ${tokens.border}`,
                          font: '400 12.5px/1 Roboto',
                          fontVariantNumeric: 'tabular-nums',
                          color: ci === 1 ? tokens.text : tokens.textMuted,
                          fontWeight: ci === 1 ? 500 : 400,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};
