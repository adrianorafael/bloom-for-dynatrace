/** Helpers compartilhados pelos detectores. */

import { fingerprint } from '../core/fingerprint';
import type {
  DetectorHealth,
  DetectorResult,
  Layer,
  PendingFinding,
  Pillar,
  Severity,
} from '../core/types';

export const TOP_N = 5;

export function ok(
  detectorId: string,
  findings: PendingFinding[],
  scannedBytes: number,
  started: number,
): DetectorResult {
  return { detectorId, health: 'OK', findings, scannedBytes, durationMs: Date.now() - started };
}

export function blind(
  detectorId: string,
  health: DetectorHealth,
  started: number,
  error?: string,
  scannedBytes = 0,
): DetectorResult {
  return { detectorId, health, findings: [], error, scannedBytes, durationMs: Date.now() - started };
}

export function failed(detectorId: string, err: unknown, started: number): DetectorResult {
  return {
    detectorId,
    health: 'ERROR',
    findings: [],
    error: err instanceof Error ? err.message : String(err),
    scannedBytes: 0,
    durationMs: Date.now() - started,
  };
}

export interface BuildArgs {
  detectorId: string;
  layer: Layer;
  pillar: Pillar;
  entityId: string;
  entityName: string;
  entityType: string;
  discriminator: string;
  title: string;
  impact: string;
  value: number;
  unit: string;
  threshold?: number;
  evidenceDql: string;
  deeplink: string;
  now: Date;
  severity: Severity;
  impactFactor: number;
  detectorWeight: number;
}

export async function build(a: BuildArgs): Promise<PendingFinding> {
  return {
    raw: {
      fingerprint: await fingerprint(a.detectorId, a.entityId, a.discriminator),
      detectorId: a.detectorId,
      layer: a.layer,
      pillar: a.pillar,
      title: a.title,
      entity: { id: a.entityId, name: a.entityName, type: a.entityType },
      metric: { value: a.value, unit: a.unit, threshold: a.threshold },
      impact: a.impact,
      evidenceDql: a.evidenceDql,
      deeplink: a.deeplink,
      lastSeen: a.now.toISOString(),
    },
    severity: a.severity,
    impactFactor: a.impactFactor,
    detectorWeight: a.detectorWeight,
  };
}

export const num = (v: unknown, fallback = 0): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

export const str = (v: unknown, fallback = 'unknown'): string =>
  v === null || v === undefined || v === '' ? fallback : String(v);

/** Formata número inteiro no padrão en-US, para casar com a voz do produto. */
export const fmt = (n: number): string => Math.round(n).toLocaleString('en-US');

/** Primeiro elemento de um campo que pode vir como array (comum em dt.davis.problems). */
export function first(v: unknown, fallback = 'unknown'): string {
  if (Array.isArray(v)) return v.length ? String(v[0]) : fallback;
  return str(v, fallback);
}
