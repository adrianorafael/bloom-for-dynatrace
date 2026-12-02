/**
 * D04 (infra > 90%), D11 (rede degradada), D15 (testes sintéticos).
 * Todos sobre métricas — custo medido: 0,00 GB.
 * DQL validated against a live Dynatrace environment before inclusion.
 */

import { impactFactor } from '../core/scoring';
import type { Detector, DetectorResult, PendingFinding, ScanContext, Severity } from '../core/types';
import { TOP_N, build, failed, num, ok, str } from './kit';

// ─────────────────────────────────────────────────────────────────────────────
// D04 — Consumo de infraestrutura acima de 90%
// Exemplo: HOST-0000000000000000 → cpu 99,3% · disk 100%
// ─────────────────────────────────────────────────────────────────────────────
export const D04_DQL = `timeseries { cpu = max(dt.host.cpu.usage, scalar:true), mem = max(dt.host.memory.usage, scalar:true), disk = max(dt.host.disk.used.percent, scalar:true) }, by: {dt.smartscape.host}, from: now()-24h
| filter isNotNull(dt.smartscape.host)
| filter cpu > 90 or mem > 90 or disk > 90
| sort disk desc
| limit ${TOP_N}`;

const RESOURCES = [
  { key: 'cpu', label: 'CPU', metric: 'dt.host.cpu.usage' },
  { key: 'mem', label: 'memory', metric: 'dt.host.memory.usage' },
  { key: 'disk', label: 'disk', metric: 'dt.host.disk.used.percent' },
] as const;

export const D04: Detector = {
  id: 'D04',
  title: 'Infrastructure above 90%',
  layer: 'Infrastructure',
  pillar: 'efficiency',
  windowHours: 24,
  weight: 1.2,

  async run(ctx: ScanContext): Promise<DetectorResult> {
    const started = Date.now();
    try {
      const res = await ctx.sources.dql(D04_DQL);
      if (res.records.length === 0) return ok('D04', [], res.scannedBytes, started);

      const findings: PendingFinding[] = [];
      for (const r of res.records) {
        const host = str(r['dt.smartscape.host']);
        // Um host pode violar CPU e disco ao mesmo tempo: são dois findings,
        // com discriminators distintos (11-data-contract §2).
        for (const resource of RESOURCES) {
          const value = num(r[resource.key], -1);
          if (value <= 90) continue;

          const severity: Severity = value >= 99 ? 'critical' : value >= 95 ? 'high' : 'medium';
          findings.push(
            await build({
              detectorId: 'D04',
              layer: 'Infrastructure',
              pillar: 'efficiency',
              entityId: host,
              entityName: host,
              entityType: 'HOST',
              discriminator: resource.metric,
              title: `${host} ${resource.label} peaked at ${value.toFixed(1)}%`,
              impact: `${resource.label} reached ${value.toFixed(1)}% in the last 24h — above the 90% saturation threshold, leaving no headroom for load spikes.`,
              value,
              unit: '%',
              threshold: 90,
              evidenceDql: D04_DQL,
              deeplink: `${ctx.environmentUrl}ui/apps/dynatrace.infraops/hosts`,
              now: ctx.now,
              severity,
              impactFactor: impactFactor(value, 90, 100),
              detectorWeight: D04.weight,
            }),
          );
        }
      }
      return ok('D04', findings.slice(0, TOP_N), res.scannedBytes, started);
    } catch (err) {
      return failed('D04', err, started);
    }
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// D11 — Conexões de rede degradadas
// Exemplo: HOST-0000000000000000 → 54.046 erros de DNS em 162.163 queries (33%)
//
// PROXY DECLARADO: não existe métrica de retransmissão TCP nesta tenant. Usamos
// pacotes descartados/erros de NIC e taxa de erro de DNS. Correlaciona com
// degradação, não é medida direta dela (12-scoring §7).
// ─────────────────────────────────────────────────────────────────────────────
export const D11_DQL = `timeseries { drop_rx = sum(dt.host.net.nic.packets.dropped_rx, scalar:true), drop_tx = sum(dt.host.net.nic.packets.dropped_tx, scalar:true), err_rx = sum(dt.host.net.nic.packets.errors_rx, scalar:true), rx = sum(dt.host.net.nic.packets.rx, scalar:true), dns_err = sum(dt.host.dns.errors, scalar:true), dns_q = sum(dt.host.dns.queries, scalar:true) }, by: {dt.smartscape.host}, from: now()-24h
| filter isNotNull(dt.smartscape.host)`;

export const D11: Detector = {
  id: 'D11',
  title: 'Degraded network connections',
  layer: 'Network',
  pillar: 'reliability',
  windowHours: 24,
  weight: 0.9,

  async run(ctx: ScanContext): Promise<DetectorResult> {
    const started = Date.now();
    try {
      const res = await ctx.sources.dql(D11_DQL);
      // Sem nenhum host reportando métrica de rede, não medimos — é NO_DATA,
      // não "tudo limpo". A distinção é a razão de ser da Regra 1.3.2.
      if (res.records.length === 0) {
        return {
          detectorId: 'D11',
          health: 'NO_DATA',
          findings: [],
          error: 'No host reported network metrics in the window',
          scannedBytes: res.scannedBytes,
          durationMs: Date.now() - started,
        };
      }

      const scored = res.records
        .map((r) => {
          const dnsQ = num(r['dns_q']);
          const dnsErr = num(r['dns_err']);
          const packets = num(r['rx']);
          const dropped = num(r['drop_rx']) + num(r['drop_tx']) + num(r['err_rx']);
          return {
            host: str(r['dt.smartscape.host']),
            dnsRate: dnsQ > 0 ? (dnsErr / dnsQ) * 100 : 0,
            dnsErr,
            dnsQ,
            dropRate: packets > 0 ? (dropped / packets) * 100 : 0,
            dropped,
          };
        })
        .filter((h) => h.dnsRate >= 1 || h.dropRate >= 0.1)
        .sort((a, b) => Math.max(b.dnsRate, b.dropRate) - Math.max(a.dnsRate, a.dropRate))
        .slice(0, TOP_N);

      const findings = await Promise.all(
        scored.map((h) => {
          const dnsWorse = h.dnsRate >= h.dropRate;
          const rate = dnsWorse ? h.dnsRate : h.dropRate;
          const severity: Severity = rate >= 25 ? 'critical' : rate >= 10 ? 'high' : rate >= 2 ? 'medium' : 'low';

          return build({
            detectorId: 'D11',
            layer: 'Network',
            pillar: 'reliability',
            entityId: h.host,
            entityName: h.host,
            entityType: 'HOST',
            discriminator: dnsWorse ? 'dt.host.dns.errors' : 'dt.host.net.nic.packets.dropped',
            title: dnsWorse
              ? `${h.host} DNS error rate at ${h.dnsRate.toFixed(1)}%`
              : `${h.host} dropping ${h.dropRate.toFixed(2)}% of packets`,
            impact: dnsWorse
              ? `${Math.round(h.dnsErr).toLocaleString('en-US')} failed DNS queries out of ${Math.round(h.dnsQ).toLocaleString('en-US')} in 24h — every failure adds a resolution timeout to whatever request triggered it.`
              : `${Math.round(h.dropped).toLocaleString('en-US')} dropped or errored packets in 24h — each drop forces a retransmit and adds round-trip latency.`,
            value: rate,
            unit: '%',
            threshold: dnsWorse ? 1 : 0.1,
            evidenceDql: D11_DQL,
            deeplink: `${ctx.environmentUrl}ui/apps/dynatrace.infraops/hosts`,
            now: ctx.now,
            severity,
            impactFactor: dnsWorse ? impactFactor(h.dnsRate, 1, 30) : impactFactor(h.dropRate, 0.1, 5),
            detectorWeight: D11.weight,
          });
        }),
      );
      return ok('D11', findings, res.scannedBytes, started);
    } catch (err) {
      return failed('D11', err, started);
    }
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// D15 — Piores performances de testes sintéticos
// Real: SYNTHETIC_TEST-07F8B7818DD4376C → 45,7% de disponibilidade
//
// PROXY DECLARADO: jornada controlada de local fixo. Mede se a página responde
// no SLA, não a experiência de usuário real.
// ─────────────────────────────────────────────────────────────────────────────
export const D15_DQL = `timeseries { avail = avg(dt.synthetic.browser.availability, scalar:true), dur = avg(dt.synthetic.browser.step.duration, scalar:true) }, by: {dt.entity.synthetic_test}, from: now()-24h
| sort avail asc
| limit 20`;

export const D15: Detector = {
  id: 'D15',
  title: 'Worst synthetic test performance',
  layer: 'User Experience',
  pillar: 'reliability',
  windowHours: 24,
  weight: 1.0,

  async run(ctx: ScanContext): Promise<DetectorResult> {
    const started = Date.now();
    try {
      const res = await ctx.sources.dql(D15_DQL);
      if (res.records.length === 0) {
        return {
          detectorId: 'D15',
          health: 'NO_DATA',
          findings: [],
          error: 'No synthetic browser monitor reported in the window',
          scannedBytes: res.scannedBytes,
          durationMs: Date.now() - started,
        };
      }

      const degraded = res.records
        .map((r) => ({
          id: str(r['dt.entity.synthetic_test']),
          avail: num(r['avail'], 100),
          dur: num(r['dur'], 0),
        }))
        .filter((t) => t.avail < 99.5)
        .slice(0, TOP_N);

      const findings = await Promise.all(
        degraded.map((t) => {
          const severity: Severity =
            t.avail < 50 ? 'critical' : t.avail < 90 ? 'high' : t.avail < 99 ? 'medium' : 'low';
          return build({
            detectorId: 'D15',
            layer: 'User Experience',
            pillar: 'reliability',
            entityId: t.id,
            entityName: t.id,
            entityType: 'SYNTHETIC_TEST',
            discriminator: 'availability',
            title: `Synthetic monitor ${t.id.slice(-8)} at ${t.avail.toFixed(1)}% availability`,
            impact: `The scripted journey failed ${(100 - t.avail).toFixed(1)}% of executions in 24h, averaging ${Math.round(t.dur).toLocaleString('en-US')} ms per step — users hitting this path during those windows saw errors.`,
            value: t.avail,
            unit: '% available',
            threshold: 99.5,
            evidenceDql: D15_DQL,
            deeplink: `${ctx.environmentUrl}ui/apps/dynatrace.synthetic`,
            now: ctx.now,
            severity,
            impactFactor: impactFactor(100 - t.avail, 1, 20),
            detectorWeight: D15.weight,
          });
        }),
      );
      return ok('D15', findings, res.scannedBytes, started);
    } catch (err) {
      return failed('D15', err, started);
    }
  },
};
