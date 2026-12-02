import { describe, expect, it } from '@jest/globals';
import { detectorsOf, detectorsOfPillar, isRebuilt, layerViews, matchesStatus, pillarViews, scenarioViews, statusCounts } from './selectors';
import type { CatalogEntry, FindingRow, LayerName, Snapshot } from './types';

const f = (id: string, layer: LayerName, status: FindingRow['status'], penalty: number, extra: Partial<FindingRow> = {}): FindingRow => ({
  fingerprint: id,
  detectorId: 'D03',
  layer,
  severity: 'high',
  status,
  title: id,
  impact: '',
  entity: { name: id },
  metric: { value: 1, unit: 'x' },
  penalty,
  ...extra,
});

const catalog: CatalogEntry[] = [
  { id: 'D03', title: 'logs', layer: 'Applications', pillar: 'reliability', health: 'OK', findings: 2 },
  { id: 'D07', title: 'vulns', layer: 'Applications', pillar: 'hygiene', health: 'OK', findings: 0 },
  { id: 'D08', title: 'wf', layer: 'Applications', pillar: 'hygiene', health: 'ERROR', findings: 0 },
  { id: 'D11', title: 'net', layer: 'Network', pillar: 'reliability', health: 'NO_DATA', findings: 0 },
  { id: 'D04', title: 'cpu', layer: 'Infrastructure', pillar: 'efficiency', health: 'OK', findings: 1 },
];

const base = (): Snapshot => ({
  scanId: 's',
  timestamp: new Date().toISOString(),
  durationMs: 1,
  scannedBytes: 1,
  score: { total: 70, reliability: 60, efficiency: 90, hygiene: null, delta: 2 },
  counts: { total: 3, new: 1, resolved: 1, persisting: 1, unknown: 1 },
  detectors: { total: 5, ok: 3, noData: 1, error: 1 },
  findings: [
    f('a', 'Applications', 'NEW', 3),
    f('b', 'Applications', 'PERSISTING', 1),
    f('c', 'Infrastructure', 'NEW', 4, { detectorId: 'D04', severity: 'critical' }),
    f('r', 'Applications', 'RESOLVED', 0),
    f('u', 'Network', 'UNKNOWN', 0, { detectorId: 'D11' }),
  ],
  health: {},
  layers: {
    'User Experience': { measured: true, healthyDetectors: 0, totalDetectors: 0, findings: 0, criticals: 0 },
    Applications: { measured: true, healthyDetectors: 2, totalDetectors: 3, findings: 2, criticals: 0 },
    Data: { measured: true, healthyDetectors: 1, totalDetectors: 1, findings: 0, criticals: 0 },
    Network: { measured: false, healthyDetectors: 0, totalDetectors: 1, findings: 0, criticals: 0 },
    Infrastructure: { measured: true, healthyDetectors: 1, totalDetectors: 1, findings: 1, criticals: 1 },
  },
  catalog,
  persistence: { grail: false, cache: true },
  baseline: { source: 'cache', scanId: 'p', score: 68 },
});

describe('layerViews', () => {
  it('keeps the outside-in order and never drops zero-share layers', () => {
    const v = layerViews(base(), false);
    expect(v.map((l) => l.layer)).toEqual(['User Experience', 'Applications', 'Data', 'Network', 'Infrastructure']);
    expect(v.map((l) => l.position)).toEqual([1, 2, 3, 4, 5]);
  });
  it('computes share of open penalty and coverage state', () => {
    const v = Object.fromEntries(layerViews(base(), false).map((l) => [l.layer, l]));
    expect(v.Applications.share).toBeCloseTo(4 / 8);
    expect(v.Infrastructure.share).toBeCloseTo(4 / 8);
    expect(v.Applications.state).toBe('partial');
    expect(v.Network.state).toBe('blind');
    expect(v.Data.state).toBe('ok');
    expect(v.Infrastructure.criticals).toBe(1);
  });
  it('falls back to client counts and unknown coverage for a rebuilt snapshot', () => {
    const s = { ...base(), catalog: [] };
    expect(isRebuilt(s)).toBe(true);
    const v = Object.fromEntries(layerViews(s, true).map((l) => [l.layer, l]));
    expect(v.Applications.state).toBe('unknown');
    expect(v.Applications.count).toBe(2);
    expect(v.Infrastructure.criticals).toBe(1);
  });
});

describe('status filters', () => {
  it('counts every status, so resolved and not re-checked can be listed', () => {
    expect(statusCounts(base().findings)).toEqual({ open: 3, new: 2, persisting: 1, resolved: 1, unknown: 1 });
  });
  it('open = NEW + PERSISTING', () => {
    const s = base();
    expect(s.findings.filter((x) => matchesStatus(x, 'open')).map((x) => x.fingerprint)).toEqual(['a', 'b', 'c']);
  });
});

describe('pillarViews', () => {
  it('derives pillar from catalog when the finding lacks it, and keeps null pillars', () => {
    const p = Object.fromEntries(pillarViews(base()).map((x) => [x.pillar, x]));
    expect(p.reliability.count).toBe(2);
    expect(p.efficiency.penalty).toBe(4);
    expect(p.hygiene.value).toBeNull();
    expect(p.hygiene.healthy).toBe(1);
    expect(p.hygiene.total).toBe(2);
  });
});

describe('detectorsOf', () => {
  it('groups by result: with findings, did not measure, clean', () => {
    const g = detectorsOf(base(), 'Applications');
    expect(g.withFindings.map((d) => d.id)).toEqual(['D03']);
    expect(g.blind.map((d) => d.id)).toEqual(['D08']);
    expect(g.clean.map((d) => d.id)).toEqual(['D07']);
  });
});

describe('scenarioViews', () => {
  it('follows the fixed pillar order and never drops a finding', () => {
    const s = base();
    s.findings.push(f('orphan', 'Data', 'NEW', 1, { detectorId: 'D99' }));
    const v = scenarioViews(s);
    expect(v.map((x) => x.pillar)).toEqual(['reliability', 'efficiency', 'hygiene', null]);
    expect(v.reduce((a, x) => a + x.rows.length, 0)).toBe(s.findings.length);
  });
  it('flags the scenario with most open penalty and reports coverage', () => {
    // Empate (4 × 4): fica com o primeiro na ordem fixa.
    let v = Object.fromEntries(scenarioViews(base()).map((x) => [String(x.pillar), x]));
    expect(v.reliability.mostImpact).toBe(true);
    expect(v.efficiency.mostImpact).toBe(false);
    const s = base();
    s.findings[2] = { ...s.findings[2], penalty: 9 };
    v = Object.fromEntries(scenarioViews(s).map((x) => [String(x.pillar), x]));
    expect(v.efficiency.mostImpact).toBe(true);
    expect(v.hygiene.blindIds).toEqual(['D08']);
    expect(v.reliability.byLayer).toEqual([{ layer: 'Applications', count: 2 }]);
  });
  it('groups detectors of a pillar by result', () => {
    const g = detectorsOfPillar(base(), 'hygiene');
    expect(g.blind.map((d) => d.id)).toEqual(['D08']);
    expect(g.clean.map((d) => d.id)).toEqual(['D07']);
  });
});
