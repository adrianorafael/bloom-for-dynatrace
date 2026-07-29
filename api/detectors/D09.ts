/**
 * D09 — SLOs mais afetados.
 *
 * O ÚNICO detector que não usa DQL. SLOs não são consultáveis em Grail nesta
 * tenant: nenhum data object, zero métricas com `slo`/`budget`/`service_level`/
 * `sli`. Davis CoPilot chegou a propor `by:{dt.entity.standardised:slo}` com
 * target chumbado em 99.0 — executada, devolve null. Dimensão inexistente.
 *
 * A fonte real é o SDK, com scope próprio `slo:slos:read`. É por isso que o
 * contrato do detector é `run(ctx)` e não "executa DQL" (ADR-003).
 * Custo em Grail: 0 GB.
 */

import { serviceLevelObjectivesClient } from '@dynatrace-sdk/client-service-level-objectives';
import { impactFactor } from '../core/scoring';
import type { Detector, DetectorResult, ScanContext, Severity } from '../core/types';
import { TOP_N, build, failed, num, ok, str } from './kit';

/** `evidenceDql` do D09 não é DQL — é a chamada que reproduz o finding (DEC-020). */
export const D09_EVIDENCE =
  "serviceLevelObjectivesClient.getSlos({ pageSize: 100 })  // SLOs are not queryable via DQL";

export const D09: Detector = {
  id: 'D09',
  title: 'Most affected SLOs',
  layer: 'Applications',
  pillar: 'reliability',
  windowHours: 168,
  weight: 1.5,

  async run(ctx: ScanContext): Promise<DetectorResult> {
    const started = Date.now();
    try {
      const response = await serviceLevelObjectivesClient.getSlos({ pageSize: 100 });
      const slos = (response as { slos?: unknown[]; slo?: unknown[] }).slos ??
        (response as { slo?: unknown[] }).slo ??
        [];

      if (!Array.isArray(slos) || slos.length === 0) {
        // Sem SLO configurado não há o que medir. NO_DATA, não "tudo certo".
        return {
          detectorId: 'D09',
          health: 'NO_DATA',
          findings: [],
          error: 'No SLOs configured in this environment',
          scannedBytes: 0,
          durationMs: Date.now() - started,
        };
      }

      const burned = slos
        .map((raw) => {
          const s = raw as Record<string, unknown>;
          return {
            id: str(s['id'] ?? s['sloId'], 'unknown'),
            name: str(s['name'], 'Unnamed SLO'),
            target: num(s['target'], 99.9),
            value: num(s['evaluatedPercentage'] ?? s['value'], -1),
            errorBudget: num(s['errorBudget'], Number.NaN),
            status: str(s['status'], 'UNKNOWN'),
          };
        })
        .filter((s) => s.value >= 0)
        .map((s) => {
          const allowed = Math.max(0.0001, 100 - s.target);
          const used = Math.max(0, 100 - s.value);
          const consumed = Number.isFinite(s.errorBudget)
            ? 100 - s.errorBudget
            : (used / allowed) * 100;
          return { ...s, consumed, gap: s.target - s.value };
        })
        .filter((s) => s.consumed >= 50)
        .sort((a, b) => b.consumed - a.consumed)
        .slice(0, TOP_N);

      if (burned.length === 0) return ok('D09', [], 0, started);

      const findings = await Promise.all(
        burned.map((s) => {
          const breached = s.gap > 0;
          const severity: Severity = breached
            ? 'critical'
            : s.consumed >= 90
              ? 'high'
              : 'medium';

          return build({
            detectorId: 'D09',
            layer: 'Applications',
            pillar: 'reliability',
            entityId: s.id,
            entityName: s.name,
            entityType: 'SLO',
            discriminator: 'error_budget',
            title: breached
              ? `SLO "${s.name}" breached: ${s.value.toFixed(2)}% against ${s.target}% target`
              : `SLO "${s.name}" burned ${s.consumed.toFixed(0)}% of its error budget`,
            impact: breached
              ? `Currently at ${s.value.toFixed(2)}% against a ${s.target}% commitment — ${s.gap.toFixed(2)} percentage points below target, with the error budget already exhausted.`
              : `${s.consumed.toFixed(0)}% of the error budget is consumed at ${s.value.toFixed(2)}% against a ${s.target}% target — at this burn rate the commitment is at risk before the period closes.`,
            value: s.consumed,
            unit: '% budget consumed',
            threshold: 100,
            evidenceDql: D09_EVIDENCE,
            deeplink: `${ctx.environmentUrl}ui/apps/dynatrace.slo`,
            now: ctx.now,
            severity,
            impactFactor: impactFactor(s.consumed, 50, 100),
            detectorWeight: D09.weight,
          });
        }),
      );
      return ok('D09', findings, 0, started);
    } catch (err) {
      return failed('D09', err, started);
    }
  },
};
