/**
 * D03 (erros em logs), D07 (vulns críticas), D08 (workflows), D10 (views móveis),
 * D13 (APIs externas), D14 (banco de dados).
 * DQL validated against a live Dynatrace environment before inclusion.
 */

import { impactFactor } from '../core/scoring';
import type { Detector, DetectorResult, ScanContext, Severity } from '../core/types';
import { TOP_N, build, failed, fmt, num, ok, str } from './kit';

const HOUR_MS = 3600_000;

// ─────────────────────────────────────────────────────────────────────────────
// D03 — Erros mais recorrentes em logs
// Campo é `status`, NÃO `loglevel` — `loglevel` é o valor cru do emissor e
// devolve zero erros nesta tenant (DEC-013).
// Amostragem 1:100 mantém o custo em 0,02 GB; extrapolamos pelo fator.
// Real: dynatrace/main 32 · external-dns 22 · kube-system/cilium-agent 8
// ─────────────────────────────────────────────────────────────────────────────
const SAMPLING = 100;
export const D03_DQL = `fetch logs, from: now()-24h, samplingRatio:${SAMPLING}
| filter status == "ERROR"
| summarize errors = count(), by: {k8s.namespace.name, k8s.container.name}
| filter isNotNull(k8s.container.name)
| sort errors desc
| limit ${TOP_N}`;

export const D03: Detector = {
  id: 'D03',
  title: 'Most recurrent log errors',
  layer: 'Applications',
  pillar: 'reliability',
  windowHours: 24,
  weight: 1.0,

  async run(ctx: ScanContext): Promise<DetectorResult> {
    const started = Date.now();
    try {
      const res = await ctx.sources.dql(D03_DQL);
      if (res.records.length === 0) return ok('D03', [], res.scannedBytes, started);

      const findings = await Promise.all(
        res.records.slice(0, TOP_N).map((r) => {
          const ns = str(r['k8s.namespace.name']);
          const container = str(r['k8s.container.name']);
          // Contagem amostrada: extrapolar é honesto, mas o número é estimativa.
          const estimated = num(r['errors']) * SAMPLING;
          const severity: Severity =
            estimated >= 5000 ? 'high' : estimated >= 1000 ? 'medium' : 'low';

          return build({
            detectorId: 'D03',
            layer: 'Applications',
            pillar: 'reliability',
            entityId: `${ns}/${container}`,
            entityName: container,
            entityType: 'KUBERNETES_CONTAINER',
            discriminator: 'error_logs',
            title: `${container} logged ~${fmt(estimated)} errors in 24h`,
            impact: `Roughly ${fmt(estimated)} ERROR-level entries from container ${container} in namespace ${ns} (sampled 1:${SAMPLING}) — sustained error output usually means a failure loop, not isolated incidents.`,
            value: estimated,
            unit: 'errors/24h (est.)',
            threshold: 1000,
            evidenceDql: D03_DQL,
            deeplink: `${ctx.environmentUrl}ui/apps/dynatrace.logs`,
            now: ctx.now,
            severity,
            impactFactor: impactFactor(estimated, 100, 10000),
            detectorWeight: D03.weight,
          });
        }),
      );
      return ok('D03', findings, res.scannedBytes, started);
    } catch (err) {
      return failed('D03', err, started);
    }
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// D07 — Vulnerabilidades críticas abertas há mais de 7 dias
// Janela de 6h, NÃO 7d: o estado é re-reportado a cada ~6h e a janela de 7d
// varria 21,7 M registros / 2,84 GB — sozinha estouraria o teto de 2 GB do scan.
// Com 6h: 0,13 GB, mesmos resultados. Real: S-407, S-408, S-409, S-672.
// ─────────────────────────────────────────────────────────────────────────────
export const D07_DQL = `fetch security.events, from: now()-6h
| filter event.provider == "Dynatrace" and event.type == "VULNERABILITY_STATE_REPORT_EVENT" and event.level == "ENTITY"
| filter vulnerability.risk.level == "CRITICAL" and vulnerability.resolution.status == "OPEN" and vulnerability.mute.status == "NOT_MUTED"
| dedup {vulnerability.id, affected_entity.id}, sort: {timestamp desc}
| fields vulnerability.id, vulnerability.display_id, vulnerability.risk.score, vulnerability.external_id, affected_entity.id, affected_entity.name, vulnerability.parent.first_seen
| sort vulnerability.risk.score desc
| limit 50`;

export const D07: Detector = {
  id: 'D07',
  title: 'Critical vulnerabilities open for more than 7 days',
  layer: 'Applications',
  pillar: 'hygiene',
  windowHours: 6,
  weight: 1.4,

  async run(ctx: ScanContext): Promise<DetectorResult> {
    const started = Date.now();
    try {
      const res = await ctx.sources.dql(D07_DQL);
      if (res.records.length === 0) return ok('D07', [], res.scannedBytes, started);

      const cutoff = ctx.now.getTime() - 7 * 24 * HOUR_MS;
      const aged = res.records
        .map((r) => ({
          id: str(r['vulnerability.id']),
          displayId: str(r['vulnerability.display_id']),
          score: num(r['vulnerability.risk.score']),
          cve: str(r['vulnerability.external_id']),
          entityId: str(r['affected_entity.id']),
          entityName: str(r['affected_entity.name']),
          firstSeen: new Date(str(r['vulnerability.parent.first_seen'], '')).getTime(),
        }))
        .filter((v) => Number.isFinite(v.firstSeen) && v.firstSeen < cutoff)
        .sort((a, b) => b.score - a.score || a.firstSeen - b.firstSeen)
        .slice(0, TOP_N);

      if (aged.length === 0) return ok('D07', [], res.scannedBytes, started);

      const findings = await Promise.all(
        aged.map((v) => {
          const days = Math.floor((ctx.now.getTime() - v.firstSeen) / (24 * HOUR_MS));
          const severity: Severity = v.score >= 9 ? 'critical' : 'high';
          return build({
            detectorId: 'D07',
            layer: 'Applications',
            pillar: 'hygiene',
            // Mesma CVE em 2 entidades = 2 findings — confirmado pelo dedup da tenant.
            entityId: v.entityId,
            entityName: v.entityName,
            entityType: 'PROCESS_GROUP',
            discriminator: v.id,
            title: `${v.displayId} (CVSS ${v.score}) open ${days}d on ${v.entityName.split(' ')[0]}`,
            impact: `${v.cve} has been exploitable on ${v.entityName} for ${days} days without remediation — CVSS ${v.score} means network-reachable exploitation with no privileges required.`,
            value: v.score,
            unit: 'CVSS',
            threshold: 9,
            evidenceDql: D07_DQL,
            deeplink: `${ctx.environmentUrl}ui/apps/dynatrace.security.vulnerabilities/vulnerabilities/${v.id}`,
            now: ctx.now,
            severity,
            impactFactor: impactFactor(v.score, 7, 10),
            detectorWeight: D07.weight,
          });
        }),
      );
      return ok('D07', findings, res.scannedBytes, started);
    } catch (err) {
      return failed('D07', err, started);
    }
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// D08 — Workflows que mais falham
// Custo 0,00 GB — dt.system.events não consome orçamento.
// Real: 6.232 ERROR em 52.810 execuções finais = 11,8%
// ─────────────────────────────────────────────────────────────────────────────
export const D08_DQL = `fetch dt.system.events, from: now()-7d
| filter event.kind == "WORKFLOW_EVENT" and event.type == "WORKFLOW_EXECUTION" and dt.automation_engine.state.is_final == true
| summarize total = count(), failures = countIf(dt.automation_engine.state == "ERROR"), by: {dt.automation_engine.workflow.id, dt.automation_engine.workflow.title}
| filter total >= 10 and failures > 0
| fieldsAdd failure_rate = failures * 100.0 / total
| sort failure_rate desc
| limit ${TOP_N}`;

export const D08: Detector = {
  id: 'D08',
  title: 'Most failing workflows',
  layer: 'Applications',
  pillar: 'hygiene',
  windowHours: 168,
  weight: 0.7,

  async run(ctx: ScanContext): Promise<DetectorResult> {
    const started = Date.now();
    try {
      const res = await ctx.sources.dql(D08_DQL);
      if (res.records.length === 0) return ok('D08', [], res.scannedBytes, started);

      const findings = await Promise.all(
        res.records.slice(0, TOP_N).map((r) => {
          const rate = num(r['failure_rate']);
          const total = num(r['total']);
          const failures = num(r['failures']);
          const id = str(r['dt.automation_engine.workflow.id']);
          const title = str(r['dt.automation_engine.workflow.title']);
          const severity: Severity =
            rate >= 50 ? 'high' : rate >= 20 ? 'medium' : 'low';

          return build({
            detectorId: 'D08',
            layer: 'Applications',
            pillar: 'hygiene',
            entityId: id,
            entityName: title,
            entityType: 'WORKFLOW',
            discriminator: 'failure_rate',
            // Dois workflows distintos podem ter o MESMO título (confirmado na
            // tenant: "Business Data Generator - Template - Retail" aparece 2×).
            // O volume de execuções desambigua sem expor o UUID na cara do usuário.
            title: `Workflow "${title}" failing ${rate.toFixed(1)}% of ${fmt(total)} runs`,
            impact: `${fmt(failures)} of ${fmt(total)} executions ended in ERROR over 7 days — the automation is running but not delivering its outcome. Workflow id ${id.slice(0, 8)}.`,
            value: rate,
            unit: '% failed',
            threshold: 5,
            evidenceDql: D08_DQL,
            deeplink: `${ctx.environmentUrl}ui/apps/dynatrace.automations/workflows/${id}`,
            now: ctx.now,
            severity,
            impactFactor: impactFactor(rate, 5, 50),
            detectorWeight: D08.weight,
          });
        }),
      );
      return ok('D08', findings, res.scannedBytes, started);
    } catch (err) {
      return failed('D08', err, started);
    }
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// D10 — Views móveis com pior experiência
// REENQUADRADO (DEC-017): o Anexo B pedia "páginas", mas não há páginas nesta
// tenant — `page.url` e `user_action.duration` são 100% nulos e o tráfego real é
// um app Android. Chamar Activity de "página" violaria a voz do produto.
// Janela de 7d, não 24h: em 24h a amostra fica abaixo do mínimo (DEC-023).
// Real: natura_appsize/MainActivity p75 7.394 ms
// ─────────────────────────────────────────────────────────────────────────────
const MIN_SAMPLES = 30;
const P75_THRESHOLD_MS = 2500;

export const D10_DQL = `fetch user.events, from: now()-7d
| filter characteristics.has_view_summary == true or characteristics.has_app_start == true
| summarize events = count(), p75 = percentile(duration, 75), cold_starts = countIf(characteristics.has_app_start == true and app_start.type == "cold"), by: {frontend.name, view.name, os.name}
| fieldsAdd p75_ms = toDouble(p75) / 1000000.0
| filter p75_ms > ${P75_THRESHOLD_MS}
| sort p75_ms desc
| limit ${TOP_N}`;

export const D10: Detector = {
  id: 'D10',
  title: 'Mobile views with worst experience',
  layer: 'User Experience',
  pillar: 'reliability',
  windowHours: 168,
  weight: 0.8,

  async run(ctx: ScanContext): Promise<DetectorResult> {
    const started = Date.now();
    try {
      const res = await ctx.sources.dql(D10_DQL);
      if (res.records.length === 0) return ok('D10', [], res.scannedBytes, started);

      const findings = await Promise.all(
        res.records.slice(0, TOP_N).map((r) => {
          const p75 = num(r['p75_ms']);
          const events = num(r['events']);
          const frontend = str(r['frontend.name']);
          const view = str(r['view.name'], frontend);
          const coldStarts = num(r['cold_starts']);
          const ratio = p75 / P75_THRESHOLD_MS;

          // Amostra pequena vira ruído: rebaixa a severidade e fixa I em 0.5 (DEC-019).
          const thin = events < MIN_SAMPLES;
          const base: Severity = ratio >= 3 ? 'critical' : ratio >= 2 ? 'high' : 'medium';
          const severity: Severity = thin
            ? base === 'critical'
              ? 'high'
              : base === 'high'
                ? 'medium'
                : 'low'
            : base;

          return build({
            detectorId: 'D10',
            layer: 'User Experience',
            pillar: 'reliability',
            entityId: `${frontend}/${view}`,
            entityName: view,
            entityType: 'MOBILE_VIEW',
            discriminator: 'view_duration',
            title: `${view} p75 at ${fmt(p75)} ms (${ratio.toFixed(1)}× threshold)`,
            impact: `${fmt(events)} view loads in 7d with a 75th-percentile duration of ${fmt(p75)} ms against a ${fmt(P75_THRESHOLD_MS)} ms target${coldStarts > 0 ? `, including ${fmt(coldStarts)} cold starts` : ''} — one in four users waits at least this long.${thin ? ` Severity lowered: only ${fmt(events)} samples, below the ${MIN_SAMPLES}-sample floor.` : ''}`,
            value: p75,
            unit: 'ms',
            threshold: P75_THRESHOLD_MS,
            evidenceDql: D10_DQL,
            deeplink: `${ctx.environmentUrl}ui/apps/dynatrace.frontend.observability`,
            now: ctx.now,
            severity,
            impactFactor: thin ? 0.5 : impactFactor(ratio, 1, 4),
            detectorWeight: D10.weight,
          });
        }),
      );
      return ok('D10', findings, res.scannedBytes, started);
    } catch (err) {
      return failed('D10', err, started);
    }
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// D13 — Piores performances de APIs externas
// Spans com amostragem 1:100 e janela de 3h. Retenção do bucket é 10 d.
// ─────────────────────────────────────────────────────────────────────────────
const SPAN_SAMPLING = 100;
const EXT_THRESHOLD_MS = 500;

export const D13_DQL = `fetch spans, from: now()-3h, samplingRatio:${SPAN_SAMPLING}
| filter span.kind == "client" and isNotNull(http.request.method) and isNotNull(server.address)
| summarize calls = count(), errors = countIf(request.is_failed == true), p95 = percentile(duration, 95), by: {server.address}
| fieldsAdd p95_ms = toDouble(p95) / 1000000.0
| filter calls > 5 and p95_ms > ${EXT_THRESHOLD_MS}
| sort p95_ms desc
| limit ${TOP_N}`;

export const D13: Detector = {
  id: 'D13',
  title: 'Slowest external API calls',
  layer: 'Applications',
  pillar: 'reliability',
  windowHours: 3,
  weight: 1.1,

  async run(ctx: ScanContext): Promise<DetectorResult> {
    const started = Date.now();
    try {
      const res = await ctx.sources.dql(D13_DQL);
      if (res.records.length === 0) return ok('D13', [], res.scannedBytes, started);

      const findings = await Promise.all(
        res.records.slice(0, TOP_N).map((r) => {
          const p95 = num(r['p95_ms']);
          const calls = num(r['calls']) * SPAN_SAMPLING;
          const errors = num(r['errors']) * SPAN_SAMPLING;
          const target = str(r['server.address']);
          const ratio = p95 / EXT_THRESHOLD_MS;
          const errorRate = calls > 0 ? (errors / calls) * 100 : 0;
          const severity: Severity = ratio >= 4 ? 'critical' : ratio >= 2 ? 'high' : 'medium';

          return build({
            detectorId: 'D13',
            layer: 'Applications',
            pillar: 'reliability',
            entityId: target,
            entityName: target,
            entityType: 'EXTERNAL_SERVICE',
            discriminator: 'external_latency',
            title: `${target} p95 at ${fmt(p95)} ms`,
            impact: `~${fmt(calls)} outbound calls in 3h with a 95th-percentile of ${fmt(p95)} ms against a ${fmt(EXT_THRESHOLD_MS)} ms target${errorRate > 1 ? ` and ${errorRate.toFixed(1)}% failing` : ''} — this latency lands directly in the caller's response time.`,
            value: p95,
            unit: 'ms',
            threshold: EXT_THRESHOLD_MS,
            evidenceDql: D13_DQL,
            deeplink: `${ctx.environmentUrl}ui/apps/dynatrace.services`,
            now: ctx.now,
            severity,
            impactFactor: impactFactor(ratio, 1, 4),
            detectorWeight: D13.weight,
          });
        }),
      );
      return ok('D13', findings, res.scannedBytes, started);
    } catch (err) {
      return failed('D13', err, started);
    }
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// D14 — Pior desempenho de banco de dados
// Real: mssql TradeManagement em "db" → p95 103,9 ms sobre 1.546 chamadas
// ─────────────────────────────────────────────────────────────────────────────
const DB_THRESHOLD_MS = 50;

export const D14_DQL = `fetch spans, from: now()-3h, samplingRatio:${SPAN_SAMPLING}
| filter span.kind == "client" and isNotNull(db.system)
| summarize calls = count(), errors = countIf(request.is_failed == true), p95 = percentile(duration, 95), total_time = sum(duration), by: {db.system, db.namespace, server.address}
| fieldsAdd p95_ms = toDouble(p95) / 1000000.0
| filter calls > 5 and p95_ms > ${DB_THRESHOLD_MS}
| sort p95_ms desc
| limit ${TOP_N}`;

export const D14: Detector = {
  id: 'D14',
  title: 'Worst database performance',
  layer: 'Data',
  pillar: 'reliability',
  windowHours: 3,
  weight: 1.2,

  async run(ctx: ScanContext): Promise<DetectorResult> {
    const started = Date.now();
    try {
      const res = await ctx.sources.dql(D14_DQL);
      if (res.records.length === 0) return ok('D14', [], res.scannedBytes, started);

      const findings = await Promise.all(
        res.records.slice(0, TOP_N).map((r) => {
          const p95 = num(r['p95_ms']);
          const calls = num(r['calls']) * SPAN_SAMPLING;
          const system = str(r['db.system']);
          const database = str(r['db.namespace'], system);
          const host = str(r['server.address'], 'unknown');
          const ratio = p95 / DB_THRESHOLD_MS;
          const severity: Severity = ratio >= 4 ? 'critical' : ratio >= 2 ? 'high' : 'medium';

          return build({
            detectorId: 'D14',
            layer: 'Data',
            pillar: 'reliability',
            entityId: `${host}/${database}`,
            entityName: database,
            entityType: 'DATABASE',
            discriminator: 'db_latency',
            title: `${database} on ${host} p95 at ${fmt(p95)} ms`,
            impact: `~${fmt(calls)} ${system} statements in 3h with a 95th-percentile of ${fmt(p95)} ms against a ${fmt(DB_THRESHOLD_MS)} ms target — database latency propagates to every service above it.`,
            value: p95,
            unit: 'ms',
            threshold: DB_THRESHOLD_MS,
            evidenceDql: D14_DQL,
            deeplink: `${ctx.environmentUrl}ui/apps/dynatrace.databases`,
            now: ctx.now,
            severity,
            impactFactor: impactFactor(ratio, 1, 4),
            detectorWeight: D14.weight,
          });
        }),
      );
      return ok('D14', findings, res.scannedBytes, started);
    } catch (err) {
      return failed('D14', err, started);
    }
  },
};
