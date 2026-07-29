/**
 * D01, D02 e D05 — os três consomem a MESMA query de `dt.davis.problems` (7d).
 *
 * Fato medido: essa fonte custa 0,67 GB por janela de 7d e filtro/limit NÃO
 * reduzem a varredura. Rodados separados custariam 2,01 GB — acima do teto de
 * 2 GB no caminho feliz. O `SourceCache` garante uma query só (ADR-002).
 *
 * DQL validated against a live Dynatrace environment before inclusion.
 */

import { shortHash } from '../core/fingerprint';
import { impactFactor } from '../core/scoring';
import { DAVIS_PROBLEMS_7D } from '../core/source-cache';
import type { Detector, DetectorResult, PendingFinding, ScanContext, Severity } from '../core/types';
import { TOP_N, build, failed, first, fmt, num, ok, str } from './kit';

const HOUR_MS = 3600_000;

interface Problem {
  eventId: string;
  displayId: string;
  name: string;
  status: string;
  start: number;
  severity: string;
  isDuplicate: boolean;
  underMaintenance: boolean;
  muted: boolean;
  entityId: string;
  entityName: string;
  entityType: string;
}

function parse(records: Record<string, unknown>[]): Problem[] {
  return records.map((r) => ({
    eventId: str(r['event.id'], ''),
    displayId: str(r['display_id'], ''),
    name: str(r['event.name'], 'Unnamed problem'),
    status: str(r['event.status'], ''),
    // event.start, NUNCA timestamp: `timestamp` é o instante do snapshot da view,
    // idêntico em todos os registros — daria ageHours ≈ 0 sempre (DEC-011).
    start: new Date(str(r['event.start'], '')).getTime(),
    severity: str(r['event.severity'], ''),
    isDuplicate: r['dt.davis.is_duplicate'] === true,
    underMaintenance: r['maintenance.is_under_maintenance'] === true,
    muted: str(r['dt.davis.mute.status'], 'NOT_MUTED') !== 'NOT_MUTED',
    entityId: first(r['smartscape.affected_entity.ids'], first(r['affected_entity_ids'], 'unknown')),
    entityName: first(r['affected_entity_names']),
    entityType: first(r['smartscape.affected_entity.types'], first(r['affected_entity_types'])),
  }));
}

function relevant(p: Problem): boolean {
  return !p.isDuplicate && !p.underMaintenance && !p.muted;
}

/**
 * Abre UM problem. O app usa `event.id`, não `display_id` — confirmado pelo Davis
 * Docs com duas referências de comunidade. Formato ainda não verificado em browser
 * (pendência P-01 do PROGRESS).
 */
function problemLink(ctx: ScanContext, eventId: string): string {
  return `${ctx.environmentUrl}ui/apps/dynatrace.davis.problems/problem/${encodeURIComponent(eventId)}`;
}

/** Abre a LISTA filtrada — todas as ocorrências de uma assinatura. */
function problemListLink(ctx: ScanContext, dqlFilter: string): string {
  return `${ctx.environmentUrl}ui/apps/dynatrace.davis.problems?filter=${encodeURIComponent(dqlFilter)}`;
}

/** DQL que lista todas as ocorrências de uma assinatura — evidência do D02. */
function recurrenceDql(name: string, entityName: string): string {
  return `fetch dt.davis.problems, from:now()-7d
| filter event.name == "${name.replace(/"/g, '\\"')}"
| filter matchesValue(affected_entity_names, "${entityName.replace(/"/g, '\\"')}")
| fields timestamp, display_id, event.id, event.status, event.start, affected_entity_names
| sort event.start desc`;
}

// ─────────────────────────────────────────────────────────────────────────────
// D01 — Principais causas de fadiga de alertas
// ─────────────────────────────────────────────────────────────────────────────
export const D01: Detector = {
  id: 'D01',
  title: 'Top alert fatigue sources',
  layer: 'Applications',
  pillar: 'hygiene',
  windowHours: 168,
  weight: 0.8,

  async run(ctx: ScanContext): Promise<DetectorResult> {
    const started = Date.now();
    try {
      const res = await ctx.sources.davisProblems7d();
      const problems = parse(res.records).filter(relevant);
      if (problems.length === 0) return ok('D01', [], res.scannedBytes, started);

      // dt.davis.is_frequent_event é `false` em 100% dos problems desta tenant —
      // inutilizável. Ranqueamos por volume × entidades distintas (DEC do Gate 0).
      const groups = new Map<string, { count: number; entities: Set<string> }>();
      for (const p of problems) {
        const g = groups.get(p.name) ?? { count: 0, entities: new Set<string>() };
        g.count += 1;
        g.entities.add(p.entityId);
        groups.set(p.name, g);
      }

      const ranked = [...groups.entries()]
        .map(([name, g]) => ({ name, count: g.count, entities: g.entities.size }))
        .filter((g) => g.count >= 5)
        .sort((a, b) => b.count * b.entities - a.count * a.entities)
        .slice(0, TOP_N);

      const findings = await Promise.all(
        ranked.map(async (g) => {
          const severity: Severity = g.count >= 200 ? 'high' : g.count >= 50 ? 'medium' : 'low';
          return build({
            detectorId: 'D01',
            layer: 'Applications',
            pillar: 'hygiene',
            entityId: `ALERT_PATTERN-${await shortHash(g.name)}`,
            entityName: g.name,
            entityType: 'ALERT_PATTERN',
            discriminator: g.name,
            title: `"${g.name}" fired ${fmt(g.count)} times across ${g.entities} entities in 7d`,
            impact: `${fmt(g.count)} alerts from a single signature across ${g.entities} ${g.entities === 1 ? 'entity' : 'entities'} — this pattern alone is ${Math.round((g.count / problems.length) * 100)}% of all problems in the window.`,
            value: g.count,
            unit: 'alerts/7d',
            threshold: 5,
            evidenceDql: DAVIS_PROBLEMS_7D,
            deeplink: `${ctx.environmentUrl}ui/apps/dynatrace.davis.problems`,
            now: ctx.now,
            severity,
            impactFactor: impactFactor(g.entities, 1, 20),
            detectorWeight: D01.weight,
          });
        }),
      );
      return ok('D01', findings, res.scannedBytes, started);
    } catch (err) {
      return failed('D01', err, started);
    }
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// D02 — Alertas repetitivos
// ─────────────────────────────────────────────────────────────────────────────
export const D02: Detector = {
  id: 'D02',
  title: 'Recurring alerts',
  layer: 'Applications',
  pillar: 'reliability',
  windowHours: 168,
  weight: 1.2,

  async run(ctx: ScanContext): Promise<DetectorResult> {
    const started = Date.now();
    try {
      const res = await ctx.sources.davisProblems7d();
      const problems = parse(res.records).filter(relevant);
      if (problems.length === 0) return ok('D02', [], res.scannedBytes, started);

      const dayAgo = ctx.now.getTime() - 24 * HOUR_MS;

      // Assinatura = event.name + entidade afetada.
      // NUNCA event.id: cada reincidência gera um id novo, então usá-lo faria todo
      // item nascer NEW — exatamente o fenômeno que D02 existe para detectar (DEC-022).
      const groups = new Map<string, { name: string; p: Problem; total: number; today: number }>();
      for (const p of problems) {
        const key = `${p.name}|${p.entityId}`;
        const g = groups.get(key) ?? { name: p.name, p, total: 0, today: 0 };
        g.total += 1;
        if (p.start >= dayAgo) g.today += 1;
        // O representante do grupo é sempre a ocorrência MAIS RECENTE: é para ela
        // que o deeplink aponta, e é a que o usuário quer abrir primeiro.
        if (p.start > g.p.start) g.p = p;
        groups.set(key, g);
      }

      const ranked = [...groups.values()]
        .filter((g) => g.today > 0 && g.total >= 2)
        .sort((a, b) => b.total - a.total)
        .slice(0, TOP_N);

      const findings = await Promise.all(
        ranked.map(async (g) => {
          const severity: Severity = g.total >= 10 ? 'high' : g.total >= 5 ? 'medium' : 'low';
          return build({
            detectorId: 'D02',
            layer: 'Applications',
            pillar: 'reliability',
            entityId: g.p.entityId,
            entityName: g.p.entityName,
            entityType: g.p.entityType,
            discriminator: g.name,
            title: `${g.p.entityName}: "${g.name}" recurred ${g.total}× in 7d`,
            impact: `Most recent: ${g.p.displayId} on ${new Date(g.p.start).toISOString().slice(0, 16).replace('T', ' ')} UTC, after ${g.total - g.today} earlier ${g.total - g.today === 1 ? 'occurrence' : 'occurrences'} this week — the root cause was never addressed, only the symptom cleared. Open the link to list all ${g.total} occurrences.`,
            value: g.total,
            unit: 'recurrences/7d',
            threshold: 2,
            // Evidência = a query que lista TODAS as ocorrências desta assinatura,
            // não a query bruta da fonte compartilhada.
            evidenceDql: recurrenceDql(g.name, g.p.entityName),
            // Link vai para a LISTA filtrada, não para uma ocorrência isolada:
            // o finding é a recorrência, não um problem específico.
            deeplink: problemListLink(
              ctx,
              `event.name == "${g.name}" and matchesValue(affected_entity_names, "${g.p.entityName}")`,
            ),
            now: ctx.now,
            severity,
            impactFactor: impactFactor(g.total, 2, 10),
            detectorWeight: D02.weight,
          });
        }),
      );
      return ok('D02', findings, res.scannedBytes, started);
    } catch (err) {
      return failed('D02', err, started);
    }
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// D05 — Problems abertos há mais de 24h
// ─────────────────────────────────────────────────────────────────────────────
export const D05: Detector = {
  id: 'D05',
  title: 'Problems open for more than 24h',
  layer: 'Applications',
  pillar: 'reliability',
  windowHours: 168,
  weight: 1.5,

  async run(ctx: ScanContext): Promise<DetectorResult> {
    const started = Date.now();
    try {
      const res = await ctx.sources.davisProblems7d();
      const problems = parse(res.records).filter(relevant);
      const cutoff = ctx.now.getTime() - 24 * HOUR_MS;

      const open = problems
        .filter((p) => p.status === 'ACTIVE' && Number.isFinite(p.start) && p.start < cutoff)
        .sort((a, b) => a.start - b.start)
        .slice(0, TOP_N);

      if (open.length === 0) return ok('D05', [], res.scannedBytes, started);

      const findings = await Promise.all(
        open.map(async (p) => {
          const hours = (ctx.now.getTime() - p.start) / HOUR_MS;
          const days = hours / 24;
          const severity: Severity =
            days >= 7 ? 'critical' : days >= 3 ? 'high' : 'medium';
          return build({
            detectorId: 'D05',
            layer: 'Applications',
            pillar: 'reliability',
            entityId: p.entityId,
            entityName: p.entityName,
            entityType: p.entityType,
            discriminator: p.eventId,
            title: `${p.entityName}: "${p.name}" open for ${days >= 1 ? `${Math.floor(days)}d` : `${Math.floor(hours)}h`}`,
            impact: `${p.displayId} has been ACTIVE since ${new Date(p.start).toISOString().slice(0, 10)} — ${Math.floor(hours)} hours without resolution.`,
            value: Math.round(hours),
            unit: 'hours open',
            threshold: 24,
            evidenceDql: DAVIS_PROBLEMS_7D,
            deeplink: problemLink(ctx, p.eventId),
            now: ctx.now,
            severity,
            impactFactor: impactFactor(days, 1, 10),
            detectorWeight: D05.weight,
          });
        }),
      );
      return ok('D05', findings, res.scannedBytes, started);
    } catch (err) {
      return failed('D05', err, started);
    }
  },
};

export const _internal = { parse, num };
