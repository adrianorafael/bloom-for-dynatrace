/**
 * Leitura rápida do último scan — critério S-02 (< 1 s).
 * App state primeiro; Grail como fallback e fonte da verdade (ADR-001).
 */

import { readLastScanFromGrail, readStateCache } from './core/persistence';
import { LAYER_ORDER } from './core/types';
import type { ScanSnapshot } from './core/types';

/** Reconstrução a partir do Grail não recupera saúde por detector: nada medido. */
function emptyLayers(): ScanSnapshot['layers'] {
  const out = {} as ScanSnapshot['layers'];
  for (const layer of LAYER_ORDER) {
    out[layer] = {
      measured: false,
      healthyDetectors: 0,
      totalDetectors: 0,
      findings: 0,
      criticals: 0,
    };
  }
  return out;
}

export interface LastScanResponse {
  snapshot: ScanSnapshot | null;
  source: 'cache' | 'grail' | 'none';
}

export default async function (): Promise<LastScanResponse> {
  const cached = await readStateCache();
  if (cached) return { snapshot: cached, source: 'cache' };

  const fromGrail = await readLastScanFromGrail();
  if (!fromGrail) return { snapshot: null, source: 'none' };

  // Reconstrução parcial: o app state guarda o resumo, o Grail guarda os findings.
  // Campos ausentes ficam explicitamente zerados em vez de inventados.
  return {
    snapshot: {
      scanId: fromGrail.scanId,
      previousScanId: null,
      timestamp: fromGrail.findings[0]?.lastSeen ?? new Date().toISOString(),
      durationMs: 0,
      scannedBytes: 0,
      score: { ...fromGrail.score, delta: null },
      counts: {
        total: fromGrail.findings.length,
        new: 0,
        resolved: 0,
        persisting: 0,
        unknown: 0,
      },
      detectors: { total: 14, ok: 0, noData: 0, error: 0 },
      findings: fromGrail.findings,
      health: {},
      cost: {},
      layers: emptyLayers(),
      catalog: [],
      persistence: { grail: true, cache: false },
      baseline: { source: 'none', scanId: null, score: null },
    },
    source: 'grail',
  };
}
