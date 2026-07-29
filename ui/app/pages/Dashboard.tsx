/**
 * Dashboard — a tela do "primeiro café".
 *
 * Abre instantâneo a partir do cache e declara "Updated X ago": o dado exibido
 * é do último scan, não de agora. Esconder isso seria mentir sobre a frescura
 * (UC-01 / S-02).
 */

import { getEnvironmentId } from '@dynatrace-sdk/app-environment';
import { useAppFunction } from '@dynatrace-sdk/react-hooks';
import { Button } from '@dynatrace/strato-components/buttons';
import { Flex } from '@dynatrace/strato-components/layouts';
import { Heading, Text } from '@dynatrace/strato-components/typography';
import React, { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { BloomLoader, BloomLockup } from '../components/BloomLoader';
import { FilterBar, type FilterState } from '../components/FilterBar';
import { AlertIcon, CheckIcon, ClockIcon, TrendUpIcon } from '../components/icons';
import {
  LayerView,
  type CatalogEntry,
  type FindingRow,
  type LayerName,
  type LayerState,
} from '../components/LayerView';
import { ScoreGauge } from '../components/ScoreGauge';
import { RADIUS, badgeTone, useBloomTheme } from '../theme/bloom-tokens';

interface Snapshot {
  scanId: string;
  timestamp: string;
  durationMs: number;
  scannedBytes: number;
  score: {
    total: number;
    reliability: number | null;
    efficiency: number | null;
    hygiene: number | null;
    delta: number | null;
  };
  counts: { total: number; new: number; resolved: number; persisting: number; unknown: number };
  detectors: { total: number; ok: number; noData: number; error: number };
  findings: FindingRow[];
  health: Record<string, string>;
  cost: Record<string, { bytes: number; ms: number }>;
  layers: Record<LayerName, LayerState>;
  catalog: CatalogEntry[];
  persistence: { grail: boolean; cache: boolean; error?: string };
  baseline: { source: string; scanId: string | null; score: number | null };
}

interface LastScanResponse {
  snapshot: Snapshot | null;
  source: 'cache' | 'grail' | 'none';
}

const pct = (part: number, whole: number): number =>
  whole <= 0 ? 0 : Math.round((part / whole) * 100);

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const h = Math.floor(diff / 3_600_000);
  if (h < 1) return `${Math.max(1, Math.floor(diff / 60_000))}m ago`;
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

/**
 * METRIC CARD do design system.
 * Usa a escala tipográfica "Metric 48/500 com tabular figures" do Anexo A —
 * o número é o protagonista, o título dá o contexto e o rodapé qualifica.
 * O chip de ícone é o único acento de cor, e ele carrega significado
 * (verde = resolvido, roxo = descoberto): cor de status nunca é decoração.
 */
const StatCard = ({
  label,
  value,
  hint,
  tone = 'muted',
  icon,
  share,
}: {
  label: string;
  value: string;
  hint: string;
  tone?: 'success' | 'brand' | 'muted';
  icon: React.ReactNode;
  /** 0–1. Obrigatório: os três cards têm a mesma anatomia. */
  share: number;
}) => {
  const { tokens, mode } = useBloomTheme();
  const chip = badgeTone(tone, tokens, mode);
  const accent =
    tone === 'success' ? tokens.success : tone === 'brand' ? tokens.primary : tokens.textMuted;

  return (
    <div
      style={{
        background: tokens.surface,
        border: `1px solid ${tokens.border}`,
        borderRadius: RADIUS.xl,
        padding: 24,
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
      }}
    >
      {/* Título sempre no topo, ao lado do ícone. */}
      <Flex alignItems="center" gap={12} style={{ minWidth: 0 }}>
        <span
          style={{
            width: 32,
            height: 32,
            borderRadius: RADIUS.lg,
            background: chip.bg,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          {icon}
        </span>
        <Text
          style={{
            color: tokens.text,
            font: '600 15px/1.3 Roboto',
            overflowWrap: 'anywhere',
          }}
        >
          {label}
        </Text>
      </Flex>

      <Text
        style={{
          color: tokens.text,
          font: '500 48px/1 Roboto',
          fontVariantNumeric: 'tabular-nums',
          letterSpacing: '-0.035em',
          display: 'block',
        }}
      >
        {value}
      </Text>

      <div style={{ marginTop: 'auto', minWidth: 0 }}>
        <div
          style={{
            height: 4,
            borderRadius: RADIUS.full,
            background: mode === 'dark' ? '#2A313B' : '#F0EEE9',
            overflow: 'hidden',
            marginBottom: 10,
          }}
        >
          <div
            style={{
              width: `${Math.round(Math.min(1, Math.max(0, share)) * 100)}%`,
              height: '100%',
              background: accent,
              borderRadius: RADIUS.full,
              transition: 'width 420ms cubic-bezier(.22,1,.36,1)',
            }}
          />
        </div>
        <Text
          style={{
            color: tokens.textMuted,
            fontSize: 12,
            lineHeight: 1.4,
            // Duas linhas fixas: os três rodapés ocupam a mesma altura,
            // então as barras e os números alinham entre os cards.
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            minHeight: 34,
          }}
        >
          {hint}
        </Text>
      </div>
    </div>
  );
};

const Banner = ({
  tone,
  children,
}: {
  tone: 'critical' | 'warning';
  children: React.ReactNode;
}) => {
  const { tokens, mode } = useBloomTheme();
  const badge = badgeTone(tone, tokens, mode);
  return (
    <div
      role="status"
      style={{
        background: badge.bg,
        border: `1px solid ${tone === 'critical' ? tokens.critical : tokens.warning}`,
        borderRadius: RADIUS.md,
        padding: '14px 16px',
        marginBottom: 12,
      }}
    >
      <Flex alignItems="flex-start" gap={12} style={{ minWidth: 0 }}>
        <span style={{ marginTop: 1 }}>
          <AlertIcon size={16} color={tone === 'critical' ? tokens.critical : tokens.warning} />
        </span>
        <Text style={{ color: tokens.text, fontSize: 13.5, lineHeight: 1.5 }}>{children}</Text>
      </Flex>
    </div>
  );
};

export const Dashboard = () => {
  const { tokens } = useBloomTheme();
  const [scanning, setScanning] = useState(false);
  const [fresh, setFresh] = useState<Snapshot | null>(null);
  // Todas as camadas começam recolhidas: a visão de entrada é o panorama das 5,
  // não o conteúdo de uma delas. Abrir é escolha do usuário.
  const [expanded, setExpanded] = useState<LayerName[]>([]);
  const [filters, setFilters] = useState<FilterState>({
    query: '',
    severity: 'all',
    onlyNew: false,
  });

  const { data, isLoading, error } = useAppFunction<LastScanResponse>({
    name: 'get-last-scan',
    data: {},
  });

  const snapshot = fresh ?? data?.snapshot ?? null;

  const runScan = useCallback(async () => {
    setScanning(true);
    try {
      const res = await fetch('/api/run-scan', { method: 'POST' });
      setFresh((await res.json()) as Snapshot);

    } finally {
      setScanning(false);
    }
  }, []);

  const blind = snapshot ? snapshot.detectors.total - snapshot.detectors.ok : 0;
  const gb = snapshot ? snapshot.scannedBytes / 1024 ** 3 : 0;

  const all = (snapshot?.findings ?? []).filter(
    (f) => f.status === 'NEW' || f.status === 'PERSISTING',
  );
  // Denominador do "Bottlenecks removed": o que estava aberto no scan anterior.
  const previousTotal = snapshot
    ? snapshot.counts.persisting + snapshot.counts.resolved + snapshot.counts.unknown
    : 0;

  const q = filters.query.trim().toLowerCase();
  const filtered = all.filter((f) => {
    if (filters.severity !== 'all' && f.severity !== filters.severity) return false;
    if (filters.onlyNew && f.status !== 'NEW') return false;
    if (!q) return true;
    return (
      f.title.toLowerCase().includes(q) ||
      f.impact.toLowerCase().includes(q) ||
      f.entity.name.toLowerCase().includes(q) ||
      f.detectorId.toLowerCase().includes(q)
    );
  });

  return (
    <div style={{ background: tokens.bg, minHeight: '100%', padding: 32, minWidth: 0 }}>
      <Flex
        justifyContent="space-between"
        alignItems="center"
        gap={16}
        flexWrap="wrap"
        style={{ marginBottom: 24 }}
      >
        {/* Lockup primário primeiro: marca + wordmark. O nome do produto é o
            BLOOM; "Continuous Optimization" é o que ele faz, não como se chama. */}
        <Flex alignItems="center" gap={16} style={{ minWidth: 0 }}>
          <BloomLockup size={26} />
          <span
            aria-hidden="true"
            style={{ width: 1, height: 30, background: tokens.border, flexShrink: 0 }}
          />
          <Flex flexDirection="column" gap={2} style={{ minWidth: 0 }}>
            <Heading
              level={2}
              style={{ color: tokens.text, margin: 0, fontSize: 15, fontWeight: 600 }}
            >
              Continuous Optimization
            </Heading>
            <Text style={{ color: tokens.textMuted, fontSize: 12 }}>
              {getEnvironmentId()}
              {snapshot ? ` · Updated ${timeAgo(snapshot.timestamp)}` : ''}
              {!fresh && data?.source === 'cache' ? ' · from cache' : ''}
            </Text>
          </Flex>
        </Flex>

        <Flex alignItems="center" gap={12}>
          <Link
            to="/history"
            style={{
              font: '500 13px/1 Roboto',
              color: tokens.textMuted,
              textDecoration: 'none',
              padding: '9px 14px',
              borderRadius: RADIUS.md,
              border: `1px solid ${tokens.border}`,
              whiteSpace: 'nowrap',
            }}
          >
            Score history
          </Link>
          <Button variant="accent" onClick={runScan} disabled={scanning}>
            {scanning ? 'Analyzing…' : 'Run analysis'}
          </Button>
        </Flex>
      </Flex>

      {scanning && (
        <Flex flexDirection="column" alignItems="center" gap={12} style={{ padding: 64 }}>
          <BloomLoader size={64} label="Running analysis" />
          <Text style={{ color: tokens.textMuted, fontSize: 13 }}>Running 14 detectors…</Text>
        </Flex>
      )}

      {!scanning && isLoading && !snapshot && (
        <Flex flexDirection="column" alignItems="center" style={{ padding: 64 }}>
          <BloomLoader size={48} />
        </Flex>
      )}

      {!scanning && error && !snapshot && (
        <Text style={{ color: tokens.critical }}>
          Could not read the last scan: {error.message}
        </Text>
      )}

      {!scanning && !isLoading && !snapshot && (
        <Flex flexDirection="column" alignItems="center" gap={8} style={{ padding: 64 }}>
          <Text style={{ color: tokens.text, fontSize: 16 }}>No scan yet.</Text>
          <Text style={{ color: tokens.textMuted, fontSize: 13 }}>
            Run your first analysis to establish a baseline.
          </Text>
        </Flex>
      )}

      {!scanning && snapshot && (
        <>
          {/* Persistência em app state é a arquitetura adotada neste ambiente,
              não uma falha — o Command Center faz igual. O arquivamento em Grail
              é melhoria opcional e aparece no rodapé, sem alarme. */}
          {blind > 0 && (
            <Banner tone="warning">
              <strong>
                {snapshot.detectors.ok} of {snapshot.detectors.total} detectors reported data.
              </strong>{' '}
              A pillar with no data reads <em>not measured</em> and is excluded from the score.
              A pillar with partial coverage is capped at its previous value.
            </Banner>
          )}

          <div
            style={{
              display: 'grid',
              // 4 colunas de largura igual; quebra para 2 e 1 em telas estreitas.
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: 16,
              alignItems: 'stretch',
              marginBottom: 24,
            }}
          >
            <div style={{ minWidth: 0, display: 'flex' }}>
              <ScoreGauge
                score={snapshot.score.total}
                delta={snapshot.score.delta}
                reliability={snapshot.score.reliability}
                efficiency={snapshot.score.efficiency}
                hygiene={snapshot.score.hygiene}
                detectorsHealthy={snapshot.detectors.ok}
                detectorsTotal={snapshot.detectors.total}
              />
            </div>

            {/* Os três seguem a mesma anatomia e a mesma fórmula de rodapé:
                "<N>% de <denominador> · <qualificador>". */}
            <StatCard
              label="New findings"
              value={String(snapshot.counts.new)}
              hint={`${pct(snapshot.counts.new, all.length)}% of what is open now · first seen in this scan`}
              tone="brand"
              share={snapshot.counts.new / Math.max(1, all.length)}
              icon={<TrendUpIcon size={18} color={tokens.primary} />}
            />
            <StatCard
              label="Bottlenecks removed"
              value={String(snapshot.counts.resolved)}
              hint={`${pct(snapshot.counts.resolved, previousTotal)}% of what was open before · detector ran and the fingerprint did not return`}
              tone="success"
              share={snapshot.counts.resolved / Math.max(1, previousTotal)}
              icon={<CheckIcon size={18} color={tokens.success} />}
            />
            <StatCard
              label="Still open"
              value={String(snapshot.counts.persisting)}
              hint={`${pct(snapshot.counts.persisting, all.length)}% of what is open now · carried over from the previous scan`}
              share={snapshot.counts.persisting / Math.max(1, all.length)}
              icon={<ClockIcon size={18} color={tokens.textMuted} />}
            />
          </div>

          <FilterBar
            value={filters}
            onChange={setFilters}
            counts={{
              total: all.length,
              visible: filtered.length,
              new: all.filter((f) => f.status === 'NEW').length,
            }}
          />

          <LayerView
            layers={snapshot.layers}
            catalog={snapshot.catalog ?? []}
            findings={filtered}
            expanded={expanded}
            onToggle={(layer) =>
              setExpanded((prev) =>
                prev.includes(layer) ? prev.filter((l) => l !== layer) : [...prev, layer],
              )
            }
          />

          <Text
            style={{
              color: tokens.textMuted,
              fontSize: 11,
              display: 'block',
              marginTop: 8,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            Scan {snapshot.scanId.slice(0, 8)} · {(snapshot.durationMs / 1000).toFixed(1)}s ·{' '}
            {gb < 0.001 ? '<0.001' : gb.toFixed(3)} GB scanned · saved to{' '}
            {snapshot.persistence?.grail ? 'app state + Grail' : 'app state'} · baseline{' '}
            {snapshot.baseline?.source ?? 'none'} · {snapshot.counts.new} new ·{' '}
            {snapshot.counts.persisting} persisting · {snapshot.counts.resolved} resolved ·{' '}
            {snapshot.counts.unknown} unknown
          </Text>
        </>
      )}
    </div>
  );
};
