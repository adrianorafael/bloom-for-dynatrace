/**
 * Orquestrador do scan — roda como app function, não no browser.
 *
 * Concorrência 4 · timeout 20 s por detector · falha isolada.
 * Um detector que quebra vira ERROR e o scan continua. ADR-002.
 */

import { getEnvironmentUrl } from '@dynatrace-sdk/app-environment';
import { createBudget } from './core/budget';
import { computeDelta } from './core/delta';
import {
  appendHistory,
  persistScan,
  readBaseline,
  writeStateCache,
} from './core/persistence';
import {
  DETECTORS,
  PLANNED,
  PLANNED_DETECTOR_COUNT,
  plannedIdsByLayer,
  plannedIdsByPillar,
} from './core/registry';
import { bloomScore, pillarScore } from './core/scoring';
import { createSourceCache } from './core/source-cache';
import { LAYER_ORDER } from './core/types';
import type {
  DetectorHealth,
  DetectorResult,
  Pillar,
  PendingFinding,
  PillarScore,
  ScanContext,
  ScanSnapshot,
} from './core/types';

const CONCURRENCY = 4;
const DETECTOR_TIMEOUT_MS = 20_000;
/**
 * Tenant vem do runtime, nunca de constante. Com a URL chumbada, o mesmo build
 * instalado em outra tenant geraria deeplinks apontando para a tenant errada —
 * o usuário clicaria num finding e cairia num ambiente que não é o dele.
 */
function environmentUrl(): string {
  const url = getEnvironmentUrl();
  return url.endsWith('/') ? url : `${url}/`;
}
const PILLARS: Pillar[] = ['reliability', 'efficiency', 'hygiene'];

export default async function (): Promise<ScanSnapshot> {
  const started = Date.now();
  const now = new Date();
  const scanId = crypto.randomUUID();
  const budget = createBudget();
  const sources = createSourceCache(budget);

  const ctx: ScanContext = {
    scanId,
    now,
    sources,
    budget,
    environmentUrl: environmentUrl(),
  };

  const previous = await readBaseline();
  const results = await runDetectors(ctx);

  const health: Record<string, DetectorHealth> = {};
  const cost: Record<string, { bytes: number; ms: number }> = {};
  const pending: PendingFinding[] = [];
  let scannedBytes = 0;

  for (const r of results) {
    health[r.detectorId] = r.health;
    cost[r.detectorId] = { bytes: r.scannedBytes, ms: r.durationMs };
    scannedBytes += r.scannedBytes;
    if (r.health === 'OK') pending.push(...r.findings);
  }

  const delta = computeDelta({
    now,
    current: pending,
    previous: previous?.findings ?? [],
    health,
  });

  const pillars = {} as Record<Pillar, PillarScore>;
  for (const p of PILLARS) {
    // Detectores PLANEJADOS, não só os implementados: um detector que ainda não
    // existe é cegueira, e cegueira nunca pode inflar o score (Regra 1.3.2).
    const ids = plannedIdsByPillar(p);
    pillars[p] = pillarScore({
      pillar: p,
      findings: delta.findings.filter((f) => f.pillar === p),
      detectorHealth: ids.map((id) => health[id] ?? 'NO_DATA'),
      previousScore: previous?.score?.[p] ?? null,
    });
  }

  const active = delta.findings.filter(
    (f) => f.status === 'NEW' || f.status === 'PERSISTING',
  );
  const layers = {} as ScanSnapshot['layers'];
  for (const layer of LAYER_ORDER) {
    const ids = plannedIdsByLayer(layer);
    const healthy = ids.filter((id) => health[id] === 'OK').length;
    const inLayer = active.filter((f) => f.layer === layer);
    layers[layer] = {
      measured: healthy > 0,
      healthyDetectors: healthy,
      totalDetectors: ids.length,
      findings: inLayer.length,
      criticals: inLayer.filter((f) => f.severity === 'critical').length,
    };
  }

  const catalog = PLANNED.map((d) => ({
    id: d.id,
    title: d.title,
    layer: d.layer,
    pillar: d.pillar,
    health: health[d.id] ?? ('NO_DATA' as const),
    findings: active.filter((f) => f.detectorId === d.id).length,
  }));

  const total = bloomScore(pillars);
  const snapshot: ScanSnapshot = {
    scanId,
    previousScanId: previous?.scanId ?? null,
    timestamp: now.toISOString(),
    durationMs: Date.now() - started,
    scannedBytes,
    score: {
      total,
      reliability: round1(pillars.reliability.value),
      efficiency: round1(pillars.efficiency.value),
      hygiene: round1(pillars.hygiene.value),
      // Primeiro scan: delta é null, não 0. Não houve deterioração, houve primeira medição.
      delta: previous ? total - previous.score.total : null,
    },
    counts: delta.counts,
    detectors: {
      total: PLANNED_DETECTOR_COUNT,
      ok: results.filter((r) => r.health === 'OK').length,
      // Detector planejado mas ainda não implementado também conta como sem dado —
      // caso contrário os números da UI não fecham com o denominador do score.
      noData:
        PLANNED_DETECTOR_COUNT -
        results.length +
        results.filter((r) => r.health === 'NO_DATA' || r.health === 'PARTIAL').length,
      error: results.filter((r) => r.health === 'ERROR').length,
    },
    findings: delta.findings,
    health,
    cost,
    layers,
    catalog,
    persistence: { grail: false, cache: false },
    baseline: {
      source: previous?.source ?? 'none',
      scanId: previous?.scanId ?? null,
      score: previous?.score.total ?? null,
    },
  };

  // Persistência é best-effort: um scan que mediu tudo e não conseguiu gravar
  // ainda vale para esta sessão. O que não vale é fingir que gravou — sem o
  // snapshot no Grail, o próximo scan não tem baseline e o delta não existe.
  try {
    await persistScan(snapshot);
    snapshot.persistence.grail = true;
  } catch (err) {
    snapshot.persistence.error = err instanceof Error ? err.message : String(err);
  }

  try {
    await writeStateCache(snapshot);
    await appendHistory(snapshot);
    snapshot.persistence.cache = true;
  } catch (err) {
    snapshot.persistence.error ??= err instanceof Error ? err.message : String(err);
  }

  return snapshot;
}

/** Pool com concorrência limitada; poda os restantes se o orçamento estourar. */
async function runDetectors(ctx: ScanContext): Promise<DetectorResult[]> {
  const queue = [...DETECTORS];
  const results: DetectorResult[] = [];

  async function worker() {
    for (;;) {
      const detector = queue.shift();
      if (!detector) return;

      if (ctx.budget.exceeded()) {
        // Scan degradado com cegueira declarada, não scan falho — ADR-006.
        results.push({
          detectorId: detector.id,
          health: 'ERROR',
          findings: [],
          error: 'Budget exceeded — detector skipped',
          scannedBytes: 0,
          durationMs: 0,
        });
        continue;
      }

      results.push(await withTimeout(detector.id, detector.run(ctx)));
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, DETECTORS.length) }, worker),
  );
  return results;
}

async function withTimeout(
  detectorId: string,
  work: Promise<DetectorResult>,
): Promise<DetectorResult> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<DetectorResult>((resolve) => {
    timer = setTimeout(
      () =>
        resolve({
          detectorId,
          health: 'ERROR',
          findings: [],
          error: `Timeout after ${DETECTOR_TIMEOUT_MS} ms`,
          scannedBytes: 0,
          durationMs: DETECTOR_TIMEOUT_MS,
        }),
      DETECTOR_TIMEOUT_MS,
    );
  });

  try {
    return await Promise.race([work, timeout]);
  } catch (err) {
    return {
      detectorId,
      health: 'ERROR',
      findings: [],
      error: err instanceof Error ? err.message : String(err),
      scannedBytes: 0,
      durationMs: 0,
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function round1(v: number | null): number | null {
  return v === null ? null : Math.round(v * 10) / 10;
}
