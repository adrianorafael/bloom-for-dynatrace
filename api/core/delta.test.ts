/**
 * Motor de delta — ADR-004.
 * A regra que impede o produto de mentir: cegueira nunca vira RESOLVED.
 */

import { computeDelta, verifyDeltaInvariant } from './delta';
import type { DetectorHealth, Finding, PendingFinding } from './types';

const NOW = new Date('2026-07-29T12:00:00.000Z');

function pending(fp: string, detectorId = 'D12'): PendingFinding {
  return {
    raw: {
      fingerprint: fp,
      detectorId,
      layer: 'Infrastructure',
      pillar: 'efficiency',
      title: 't',
      entity: { id: 'e', name: 'n', type: 'KUBERNETES_WORKLOAD' },
      metric: { value: 1, unit: 'restarts/24h' },
      impact: 'i',
      evidenceDql: 'q',
      deeplink: 'l',
      lastSeen: NOW.toISOString(),
    },
    severity: 'critical',
    impactFactor: 1,
    detectorWeight: 1,
  };
}

function previous(fp: string, firstSeen: string, detectorId = 'D12'): Finding {
  return {
    fingerprint: fp,
    detectorId,
    layer: 'Infrastructure',
    pillar: 'efficiency',
    severity: 'critical',
    title: 't',
    entity: { id: 'e', name: 'n', type: 'KUBERNETES_WORKLOAD' },
    metric: { value: 1, unit: 'restarts/24h' },
    impact: 'i',
    evidenceDql: '',
    deeplink: '',
    firstSeen,
    lastSeen: firstSeen,
    ageHours: 0,
    status: 'NEW',
    penalty: 0,
  };
}

const healthy: Record<string, DetectorHealth> = { D12: 'OK' };
const blind: Record<string, DetectorHealth> = { D12: 'NO_DATA' };

describe('computeDelta', () => {
  it('primeiro scan: tudo NEW', () => {
    const out = computeDelta({ now: NOW, current: [pending('a'), pending('b')], previous: [], health: healthy });
    expect(out.counts).toMatchObject({ new: 2, persisting: 0, resolved: 0, unknown: 0 });
  });

  it('dois scans sem mudança: PERSISTING, não NEW (critério S-06)', () => {
    const antes = previous('a', '2026-07-28T12:00:00.000Z');
    const out = computeDelta({ now: NOW, current: [pending('a')], previous: [antes], health: healthy });

    expect(out.counts.new).toBe(0);
    expect(out.counts.persisting).toBe(1);
    expect(out.findings[0].status).toBe('PERSISTING');
  });

  it('herda firstSeen e calcula a idade a partir dele', () => {
    const antes = previous('a', '2026-07-28T12:00:00.000Z'); // 24h antes
    const out = computeDelta({ now: NOW, current: [pending('a')], previous: [antes], health: healthy });

    expect(out.findings[0].firstSeen).toBe('2026-07-28T12:00:00.000Z');
    expect(out.findings[0].ageHours).toBeCloseTo(24, 6);
    // A idade alimenta o fator A: 24h → 1 + 0.05 = 1.05
    expect(out.findings[0].penalty).toBeCloseTo(10 * 1 * 1.05 * 1, 6);
  });

  it('sumiu com detector OK: RESOLVED', () => {
    const out = computeDelta({
      now: NOW,
      current: [],
      previous: [previous('a', '2026-07-28T12:00:00.000Z')],
      health: healthy,
    });
    expect(out.counts.resolved).toBe(1);
    expect(out.counts.unknown).toBe(0);
    expect(out.findings[0].status).toBe('RESOLVED');
  });

  it('sumiu com detector CEGO: UNKNOWN, nunca RESOLVED', () => {
    const out = computeDelta({
      now: NOW,
      current: [],
      previous: [previous('a', '2026-07-28T12:00:00.000Z')],
      health: blind,
    });
    // A regra que impede subir score por cegueira.
    expect(out.counts.resolved).toBe(0);
    expect(out.counts.unknown).toBe(1);
    expect(out.findings[0].status).toBe('UNKNOWN');
  });

  it('detector ausente do scan também vira UNKNOWN', () => {
    const out = computeDelta({
      now: NOW,
      current: [],
      previous: [previous('a', '2026-07-28T12:00:00.000Z', 'D99')],
      health: healthy, // D99 não rodou
    });
    expect(out.counts.unknown).toBe(1);
    expect(out.counts.resolved).toBe(0);
  });

  it('invariante S-05: resolved + persisting + unknown = total anterior', () => {
    const antes = [
      previous('a', '2026-07-28T12:00:00.000Z'),
      previous('b', '2026-07-28T12:00:00.000Z'),
      previous('c', '2026-07-28T12:00:00.000Z'),
    ];
    const out = computeDelta({
      now: NOW,
      current: [pending('a'), pending('novo')],
      previous: antes,
      health: healthy,
    });

    expect(out.counts).toMatchObject({ persisting: 1, new: 1, resolved: 2, unknown: 0 });
    expect(verifyDeltaInvariant(out, antes.length)).toBe(true);
  });

  it('invariante S-05 vale também com cegueira', () => {
    const antes = [previous('a', '2026-07-28T12:00:00.000Z'), previous('b', '2026-07-28T12:00:00.000Z')];
    const out = computeDelta({ now: NOW, current: [], previous: antes, health: blind });
    expect(out.counts.unknown).toBe(2);
    expect(verifyDeltaInvariant(out, antes.length)).toBe(true);
  });

  it('RESOLVED e UNKNOWN não somam penalidade', () => {
    const out = computeDelta({
      now: NOW,
      current: [],
      previous: [previous('a', '2026-07-28T12:00:00.000Z')],
      health: healthy,
    });
    expect(out.findings[0].penalty).toBe(0);
  });
});
