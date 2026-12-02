/**
 * Derivações puras do Snapshot para a v2 (specs/ui-redesign-v2.md §8).
 * Sem React — testável isoladamente. A UI não recria o mapa
 * detector→camada: usa `catalog` e `finding.layer`.
 */

import {
  LAYER_ORDER,
  PILLARS,
  isOpen,
  type CatalogEntry,
  type FindingRow,
  type FindingStatus,
  type LayerName,
  type Pillar,
  type Snapshot,
} from './types';

export type LayerCoverage = 'ok' | 'partial' | 'blind' | 'unknown';

export interface LayerView {
  layer: LayerName;
  /** 1..5, de fora para dentro. */
  position: number;
  count: number;
  criticals: number;
  penalty: number;
  /** 0..1 da penalidade aberta total. */
  share: number;
  state: LayerCoverage;
  healthy: number;
  total: number;
}

/** Snapshot reconstruído do Grail: catalog/layers/counts vêm zerados (API). */
export const isRebuilt = (s: Snapshot, source?: string) => source === 'grail' || (s.catalog ?? []).length === 0;

export function pillarOf(f: FindingRow, catalog: CatalogEntry[]): Pillar | undefined {
  return f.pillar ?? catalog.find((d) => d.id === f.detectorId)?.pillar;
}

export function layerViews(s: Snapshot, rebuilt: boolean): LayerView[] {
  const open = s.findings.filter(isOpen);
  const totalPenalty = open.reduce((a, f) => a + f.penalty, 0);
  return LAYER_ORDER.map((layer, i) => {
    const mine = open.filter((f) => f.layer === layer);
    const penalty = mine.reduce((a, f) => a + f.penalty, 0);
    const st = s.layers?.[layer];
    let state: LayerCoverage = 'ok';
    if (rebuilt || !st) state = 'unknown';
    else if (!st.measured) state = 'blind';
    else if (st.healthyDetectors < st.totalDetectors) state = 'partial';
    return {
      layer,
      position: i + 1,
      count: rebuilt || !st ? mine.length : st.findings,
      criticals: rebuilt || !st ? mine.filter((f) => f.severity === 'critical').length : st.criticals,
      penalty,
      share: totalPenalty > 0 ? penalty / totalPenalty : 0,
      state,
      healthy: st?.healthyDetectors ?? 0,
      total: st?.totalDetectors ?? 0,
    };
  });
}

export interface PillarView {
  pillar: Pillar;
  value: number | null;
  count: number;
  penalty: number;
  healthy: number;
  total: number;
}

export function pillarViews(s: Snapshot): PillarView[] {
  const open = s.findings.filter(isOpen);
  const catalog = s.catalog ?? [];
  return PILLARS.map((pillar) => {
    const mine = open.filter((f) => pillarOf(f, catalog) === pillar);
    const dets = catalog.filter((d) => d.pillar === pillar);
    return {
      pillar,
      value: s.score[pillar],
      count: mine.length,
      penalty: mine.reduce((a, f) => a + f.penalty, 0),
      healthy: dets.filter((d) => d.health === 'OK').length,
      total: dets.length,
    };
  });
}

export type StatusFilter = 'open' | 'new' | 'persisting' | 'resolved' | 'unknown';
export const STATUS_FILTERS: StatusFilter[] = ['open', 'new', 'persisting', 'resolved', 'unknown'];

const STATUS_OF: Record<Exclude<StatusFilter, 'open'>, FindingStatus> = {
  new: 'NEW',
  persisting: 'PERSISTING',
  resolved: 'RESOLVED',
  unknown: 'UNKNOWN',
};

export function matchesStatus(f: FindingRow, s: StatusFilter): boolean {
  return s === 'open' ? isOpen(f) : f.status === STATUS_OF[s];
}

export function statusCounts(rows: FindingRow[]): Record<StatusFilter, number> {
  return {
    open: rows.filter(isOpen).length,
    new: rows.filter((f) => f.status === 'NEW').length,
    persisting: rows.filter((f) => f.status === 'PERSISTING').length,
    resolved: rows.filter((f) => f.status === 'RESOLVED').length,
    unknown: rows.filter((f) => f.status === 'UNKNOWN').length,
  };
}

export interface DetectorGroups {
  withFindings: Array<CatalogEntry & { open: number; penalty: number }>;
  blind: Array<CatalogEntry & { open: number; penalty: number }>;
  clean: Array<CatalogEntry & { open: number; penalty: number }>;
}

/**
 * Regra de grupo (§5): OK com achados → withFindings; OK sem → clean;
 * qualquer outra saúde → blind, mesmo que traga achados (só OK é saudável).
 */
export function detectorsOf(s: Snapshot, layer: LayerName): DetectorGroups {
  const open = s.findings.filter(isOpen);
  const rows = (s.catalog ?? [])
    .filter((d) => d.layer === layer)
    .map((d) => {
      const mine = open.filter((f) => f.detectorId === d.id);
      return { ...d, open: mine.length, penalty: mine.reduce((a, f) => a + f.penalty, 0) };
    });
  return {
    withFindings: rows.filter((d) => d.health === 'OK' && d.open > 0).sort((a, b) => b.penalty - a.penalty),
    blind: rows.filter((d) => d.health !== 'OK'),
    clean: rows.filter((d) => d.health === 'OK' && d.open === 0),
  };
}

/* ── v3: pilares como sequência de cenários (specs/ui-redesign-v3.md) ── */

export interface ScenarioView {
  /** null = "Sem cenário": achados sem pilar conhecido (nunca somem). */
  pillar: Pillar | null;
  /** 1..3 na ordem fixa de PILLARS; 0 para "Sem cenário". */
  step: number;
  value: number | null;
  /** Todos os achados do cenário, qualquer status. */
  rows: FindingRow[];
  open: number;
  criticals: number;
  penalty: number;
  healthy: number;
  total: number;
  blindIds: string[];
  /** Contagem de achados abertos por camada, na ordem fixa de fora para dentro. */
  byLayer: Array<{ layer: LayerName; count: number }>;
  /** O cenário que mais puxa o score para baixo (maior penalidade aberta). */
  mostImpact: boolean;
}

export function scenarioViews(s: Snapshot): ScenarioView[] {
  const catalog = s.catalog ?? [];
  const build = (pillar: Pillar | null, step: number, rows: FindingRow[]): ScenarioView => {
    const open = rows.filter(isOpen);
    const dets = pillar ? catalog.filter((d) => d.pillar === pillar) : [];
    return {
      pillar,
      step,
      value: pillar ? s.score[pillar] : null,
      rows,
      open: open.length,
      criticals: open.filter((f) => f.severity === 'critical').length,
      penalty: open.reduce((a, f) => a + f.penalty, 0),
      healthy: dets.filter((d) => d.health === 'OK').length,
      total: dets.length,
      blindIds: dets.filter((d) => d.health !== 'OK').map((d) => d.id),
      byLayer: LAYER_ORDER.map((layer) => ({ layer, count: open.filter((f) => f.layer === layer).length })).filter(
        (x) => x.count > 0,
      ),
      mostImpact: false,
    };
  };
  const views = PILLARS.map((p, i) => build(p, i + 1, s.findings.filter((f) => pillarOf(f, catalog) === p)));
  const orphans = s.findings.filter((f) => !pillarOf(f, catalog));
  if (orphans.length > 0) views.push(build(null, 0, orphans));
  const top = views.reduce<ScenarioView | null>((m, v) => (v.penalty > 0 && (!m || v.penalty > m.penalty) ? v : m), null);
  if (top) top.mostImpact = true;
  return views;
}

export function detectorsOfPillar(s: Snapshot, pillar: Pillar): DetectorGroups {
  const open = s.findings.filter(isOpen);
  const rows = (s.catalog ?? [])
    .filter((d) => d.pillar === pillar)
    .map((d) => {
      const mine = open.filter((f) => f.detectorId === d.id);
      return { ...d, open: mine.length, penalty: mine.reduce((a, f) => a + f.penalty, 0) };
    });
  return {
    withFindings: rows.filter((d) => d.health === 'OK' && d.open > 0).sort((a, b) => b.penalty - a.penalty),
    blind: rows.filter((d) => d.health !== 'OK'),
    clean: rows.filter((d) => d.health === 'OK' && d.open === 0),
  };
}
