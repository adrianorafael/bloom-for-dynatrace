/**
 * D12 — Pods com mais restarts
 * efficiency · Infrastructure · 24h · W = 1.0
 *
 * DQL validated against a live Dynatrace environment before inclusion.
 * Resultado real: sqs-demo 679 · aws-load-balancer-controller 554 · tier5-loan-finalizer 366
 */

import { fingerprint } from '../core/fingerprint';
import { impactFactor } from '../core/scoring';
import type {
  Detector,
  DetectorResult,
  PendingFinding,
  RawFinding,
  ScanContext,
  Severity,
} from '../core/types';

const TOP_N = 5;

export const D12_DQL = `timeseries restarts = sum(dt.kubernetes.container.restarts, scalar:true), by: {k8s.workload.name, k8s.cluster.name, k8s.namespace.name}, from: now()-24h
| filter restarts > 0
| sort restarts desc
| limit ${TOP_N}`;

function severityFor(restarts: number): Severity {
  if (restarts >= 100) return 'critical';
  if (restarts >= 50) return 'high';
  if (restarts >= 10) return 'medium';
  return 'low';
}

export const D12: Detector = {
  id: 'D12',
  title: 'Pods with most restarts',
  layer: 'Infrastructure',
  pillar: 'efficiency',
  windowHours: 24,
  weight: 1.0,

  async run(ctx: ScanContext): Promise<DetectorResult> {
    const started = Date.now();
    try {
      const result = await ctx.sources.dql(D12_DQL);

      if (result.records.length === 0) {
        // Distinção que importa: rodou e não achou nada = OK (o score pode subir).
        // Sem fonte de dado seria NO_DATA (o score não pode subir).
        return {
          detectorId: 'D12',
          health: 'OK',
          findings: [],
          scannedBytes: result.scannedBytes,
          durationMs: Date.now() - started,
        };
      }

      const findings: PendingFinding[] = await Promise.all(
        result.records.map(async (r): Promise<PendingFinding> => {
          const workload = String(r['k8s.workload.name'] ?? 'unknown');
          const cluster = String(r['k8s.cluster.name'] ?? 'unknown');
          const namespace = String(r['k8s.namespace.name'] ?? 'unknown');
          const restarts = Number(r['restarts'] ?? 0);

          const entityId = `${cluster}/${namespace}/${workload}`;
          const raw: RawFinding = {
            fingerprint: await fingerprint('D12', entityId, 'container_restarts'),
            detectorId: 'D12',
            layer: 'Infrastructure',
            pillar: 'efficiency',
            title: `${workload} restarted ${restarts.toLocaleString('en-US')} times in 24h`,
            entity: { id: entityId, name: workload, type: 'KUBERNETES_WORKLOAD' },
            metric: { value: restarts, unit: 'restarts/24h', threshold: 10 },
            impact: `${restarts.toLocaleString('en-US')} container restarts in namespace ${namespace} on cluster ${cluster} — each restart drops in-flight requests and re-warms the container.`,
            evidenceDql: D12_DQL,
            deeplink: `${ctx.environmentUrl}ui/apps/dynatrace.kubernetes`,
            lastSeen: ctx.now.toISOString(),
          };

          return {
            raw,
            severity: severityFor(restarts),
            // Calibrado contra dado real da tenant (2026-07-29): os 5 piores
            // workloads ficam entre 231 e 681 restarts/24h. Com o teto original
            // de 200 do 12-scoring §3, TODOS saturavam em I=1.5 e recebiam
            // penalidade idêntica — o detector deixava de priorizar dentro de si.
            impactFactor: impactFactor(restarts, 5, 700),
            detectorWeight: D12.weight,
          };
        }),
      );

      return {
        detectorId: 'D12',
        health: 'OK',
        findings,
        scannedBytes: result.scannedBytes,
        durationMs: Date.now() - started,
      };
    } catch (err) {
      return {
        detectorId: 'D12',
        health: 'ERROR',
        findings: [],
        error: err instanceof Error ? err.message : String(err),
        scannedBytes: 0,
        durationMs: Date.now() - started,
      };
    }
  },
};
