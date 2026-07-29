/**
 * Persistência — ADR-001 (revisado).
 *
 * **App state é o system of record neste ambiente.** É o mesmo mecanismo que o
 * app Command Center usa na mesma tenant (`stateClient.setAppState`), e nenhum
 * nenhum app grava em Grail por padrão — `storage:events:write` não está
 * concedido a ninguém.
 *
 * A ingestão de bizevents continua sendo tentada a cada scan e é **melhoria
 * opcional**: se a permissão aparecer, o arquivamento auditável por DQL passa a
 * funcionar sozinho, sem mudança de código. Falhar nela não é erro de produto.
 *
 * Duas chaves:
 *   `bloom.lastScan`     — último snapshot (top 300 findings), baseline do delta
 *   `bloom.scoreHistory` — série do score (até 500 scans)
 *
 * ATENÇÃO (Anexo D): ao ingerir em Grail, objetos JSON aninhados viram STRING.
 * Schema plano, obrigatoriamente — um bizevent por finding.
 */

import { getAppVersion, getEnvironmentId } from '@dynatrace-sdk/app-environment';
import { businessEventsClient } from '@dynatrace-sdk/client-classic-environment-v2';
import { queryExecutionClient } from '@dynatrace-sdk/client-query';
import { stateClient } from '@dynatrace-sdk/client-state';
import type { Finding, ScanSnapshot } from './types';

export const STATE_KEY = 'bloom.lastScan';

/**
 * Série histórica do score (UC-07), em app state.
 *
 * Uma entrada compacta tem ~120 B e o limite da plataforma é 10 MB por chave:
 * 500 scans custam ~60 KB, 0,6 % do limite. Guardar o snapshot completo por
 * scan estouraria em poucas dezenas — por isso só os agregados vêm para cá,
 * e a lista de findings fica em `bloom.lastScan`, sempre do scan atual.
 */
export const HISTORY_KEY = 'bloom.scoreHistory';
const HISTORY_MAX = 500;

export interface HistoryEntry {
  scanId: string;
  timestamp: string;
  // Resultado
  total: number;
  reliability: number | null;
  efficiency: number | null;
  hygiene: number | null;
  delta: number | null;
  findings: number;
  new: number;
  resolved: number;
  persisting: number;
  unknown: number;
  // Como a execução correu — sem isto não dá para distinguir "score subiu
  // porque melhorou" de "score subiu porque metade dos detectores falhou".
  durationMs: number;
  scannedBytes: number;
  detectorsOk: number;
  detectorsNoData: number;
  detectorsError: number;
  /** Se o arquivamento opcional em Grail funcionou neste scan. */
  archivedToGrail: boolean;
}

export async function appendHistory(snapshot: ScanSnapshot): Promise<void> {
  const entry: HistoryEntry = {
    scanId: snapshot.scanId,
    timestamp: snapshot.timestamp,
    total: snapshot.score.total,
    reliability: snapshot.score.reliability,
    efficiency: snapshot.score.efficiency,
    hygiene: snapshot.score.hygiene,
    delta: snapshot.score.delta,
    findings: snapshot.counts.new + snapshot.counts.persisting,
    new: snapshot.counts.new,
    resolved: snapshot.counts.resolved,
    persisting: snapshot.counts.persisting,
    unknown: snapshot.counts.unknown,
    durationMs: snapshot.durationMs,
    scannedBytes: snapshot.scannedBytes,
    detectorsOk: snapshot.detectors.ok,
    detectorsNoData: snapshot.detectors.noData,
    detectorsError: snapshot.detectors.error,
    archivedToGrail: snapshot.persistence.grail,
  };

  const previous = await readHistory();
  // Mantém os mais recentes; a janela desliza pelo fim.
  const next = [...previous, entry].slice(-HISTORY_MAX);
  await stateClient.setAppState({
    key: HISTORY_KEY,
    body: { value: JSON.stringify(next) },
  });
}

export async function readHistory(): Promise<HistoryEntry[]> {
  try {
    const state = await stateClient.getAppState({ key: HISTORY_KEY });
    const parsed = state?.value ? JSON.parse(state.value) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizeEntry);
  } catch {
    return [];
  }
}

/**
 * O histórico é dado persistido: entradas gravadas por versões anteriores do app
 * não têm os campos de execução. Descartá-las perderia a série; deixá-las cruas
 * mostraria `undefined` na tela. Normalizamos na leitura, com `null` marcando
 * "não registrado" — que é diferente de zero.
 */
function normalizeEntry(raw: unknown): HistoryEntry {
  const e = (raw ?? {}) as Partial<HistoryEntry>;
  const n = (v: unknown, fallback = 0): number =>
    typeof v === 'number' && Number.isFinite(v) ? v : fallback;

  return {
    scanId: typeof e.scanId === 'string' ? e.scanId : '',
    timestamp: typeof e.timestamp === 'string' ? e.timestamp : new Date(0).toISOString(),
    total: n(e.total),
    reliability: typeof e.reliability === 'number' ? e.reliability : null,
    efficiency: typeof e.efficiency === 'number' ? e.efficiency : null,
    hygiene: typeof e.hygiene === 'number' ? e.hygiene : null,
    delta: typeof e.delta === 'number' ? e.delta : null,
    findings: n(e.findings),
    new: n(e.new),
    resolved: n(e.resolved),
    persisting: n(e.persisting),
    unknown: n(e.unknown),
    durationMs: n(e.durationMs, -1),
    scannedBytes: n(e.scannedBytes, -1),
    detectorsOk: n(e.detectorsOk),
    detectorsNoData: n(e.detectorsNoData),
    detectorsError: n(e.detectorsError),
    archivedToGrail: e.archivedToGrail === true,
  };
}
/**
 * App state é cache. Limite da plataforma: 10 MB por chave.
 *
 * Estava em 20 e produzia contradição visível na tela: os contadores vinham do
 * scan inteiro (29 novos + 19 persistindo) e a lista vinha do cache truncado
 * ("20 opportunities"). Com ~600 B por finding, 300 cabem em ~180 KB — muito
 * abaixo do limite — e cobrem 14 detectores × top 5 com folga.
 */
const STATE_TOP_FINDINGS = 300;

const SCAN_EVENT = 'bloom.scan.completed';
const FINDING_EVENT = 'bloom.finding.state';
const PROVIDER = 'bloom.app';

export async function persistScan(snapshot: ScanSnapshot): Promise<void> {
  const scanEvent = {
    'event.type': SCAN_EVENT,
    'event.provider': PROVIDER,
    'scan.id': snapshot.scanId,
    'scan.trigger': 'manual',
    'scan.duration_ms': snapshot.durationMs,
    'scan.previous_id': snapshot.previousScanId ?? '',
    'scan.scanned_bytes': snapshot.scannedBytes,
    'environment.id': getEnvironmentId(),
    'app.version': '0.3.0',
    'score.total': snapshot.score.total,
    'score.reliability': snapshot.score.reliability ?? -1,
    'score.efficiency': snapshot.score.efficiency ?? -1,
    'score.hygiene': snapshot.score.hygiene ?? -1,
    'score.delta': snapshot.score.delta ?? 0,
    'findings.total': snapshot.counts.total,
    'findings.new': snapshot.counts.new,
    'findings.resolved': snapshot.counts.resolved,
    'findings.persisting': snapshot.counts.persisting,
    'findings.unknown': snapshot.counts.unknown,
    'detectors.total': snapshot.detectors.total,
    'detectors.ok': snapshot.detectors.ok,
    'detectors.no_data': snapshot.detectors.noData,
    'detectors.error': snapshot.detectors.error,
  };

  // Findings RESOLVED/UNKNOWN também são persistidos: o histórico do fingerprint
  // é o que permite reconstruir a trajetória sem depender do app state.
  const findingEvents = snapshot.findings.map((f) => flattenFinding(f, snapshot.scanId));

  await businessEventsClient.ingest({
    body: [scanEvent, ...findingEvents],
    type: 'application/json; charset=utf-8',
  });
}

/** Schema plano — nenhum objeto aninhado sobrevive à ingestão. */
function flattenFinding(f: Finding, scanId: string) {
  return {
    'event.type': FINDING_EVENT,
    'event.provider': PROVIDER,
    'scan.id': scanId,
    'finding.fingerprint': f.fingerprint,
    'finding.detector_id': f.detectorId,
    'finding.layer': f.layer,
    'finding.pillar': f.pillar,
    'finding.severity': f.severity,
    'finding.status': f.status,
    'finding.title': f.title,
    'finding.entity_id': f.entity.id,
    'finding.entity_name': f.entity.name,
    'finding.entity_type': f.entity.type,
    'finding.metric_value': f.metric.value,
    'finding.metric_unit': f.metric.unit,
    'finding.threshold': f.metric.threshold ?? -1,
    'finding.first_seen': f.firstSeen,
    'finding.last_seen': f.lastSeen,
    'finding.age_hours': Math.round(f.ageHours * 10) / 10,
    'finding.penalty': Math.round(f.penalty * 1000) / 1000,
    'finding.impact': f.impact,
  };
}

/** Cache para o dashboard abrir em < 1 s (critério S-02). */
export async function writeStateCache(snapshot: ScanSnapshot): Promise<void> {
  const compact = {
    ...snapshot,
    findings: [...snapshot.findings]
      .sort((a, b) => b.penalty - a.penalty)
      .slice(0, STATE_TOP_FINDINGS),
  };
  await stateClient.setAppState({
    key: STATE_KEY,
    body: { value: JSON.stringify(compact) },
  });
}

/**
 * Baseline para o delta: cache primeiro (custo), Grail como fonte da verdade.
 *
 * Sem a reserva do cache, um ambiente sem `storage:events:write` nunca teria
 * baseline e todo scan nasceria sem delta — o produto perderia sua principal
 * razão de ser por causa de uma permissão ausente.
 */
export async function readBaseline(): Promise<{
  scanId: string;
  findings: Finding[];
  score: { reliability: number | null; efficiency: number | null; hygiene: number | null; total: number };
  source: 'grail' | 'cache';
} | null> {
  // CACHE PRIMEIRO, por custo. `fetch bizevents, from: now()-30d` sobre um bucket
  // de 35 M registros custava mais de 1 GB por scan — e passava FORA do
  // BudgetTracker, porque a persistência chama o client direto. Era o maior
  // consumidor do scan e não aparecia em lugar nenhum.
  // O cache é reescrito a cada scan, então quase sempre é o baseline correto;
  // o Grail continua sendo a fonte da verdade e entra quando o cache falta.
  const cached = await readStateCache();
  if (cached) {
    return {
      scanId: cached.scanId,
      findings: cached.findings.filter(
        (f) => f.status === 'NEW' || f.status === 'PERSISTING',
      ),
      score: {
        total: cached.score.total,
        reliability: cached.score.reliability,
        efficiency: cached.score.efficiency,
        hygiene: cached.score.hygiene,
      },
      source: 'cache',
    };
  }

  try {
    const grail = await readLastScanFromGrail();
    if (grail) return { ...grail, source: 'grail' };
  } catch {
    // Sem baseline: o próximo scan estabelece a linha de base.
  }
  return null;
}

export async function readStateCache(): Promise<ScanSnapshot | null> {
  try {
    const state = await stateClient.getAppState({ key: STATE_KEY });
    return state?.value ? (JSON.parse(state.value) as ScanSnapshot) : null;
  } catch {
    // Ausente na primeira execução — não é erro.
    return null;
  }
}

/**
 * Fonte da verdade. O app state pode estar dessincronizado; o Grail vence sempre.
 * Retenção real do bucket default_bizevents: 45 d (medido na Fase 0).
 */
export async function readLastScanFromGrail(): Promise<{
  scanId: string;
  findings: Finding[];
  score: { reliability: number | null; efficiency: number | null; hygiene: number | null; total: number };
} | null> {
  const scanQuery = `fetch bizevents, from: now() - 30d
| filter event.type == "${SCAN_EVENT}" and event.provider == "${PROVIDER}"
| sort timestamp desc
| limit 1`;

  const scanResp = await queryExecutionClient.queryExecute({
    body: { query: scanQuery, requestTimeoutMilliseconds: 30_000 },
  });
  const scanRec = scanResp.result?.records?.[0] as Record<string, unknown> | undefined;
  if (!scanRec) return null;

  const scanId = String(scanRec['scan.id'] ?? '');
  if (!scanId) return null;

  const findingsQuery = `fetch bizevents, from: now() - 30d
| filter event.type == "${FINDING_EVENT}" and event.provider == "${PROVIDER}"
| filter scan.id == "${scanId}"
| limit 1000`;

  const fResp = await queryExecutionClient.queryExecute({
    body: { query: findingsQuery, requestTimeoutMilliseconds: 30_000 },
  });

  const findings = (fResp.result?.records ?? [])
    .map((r) => rehydrateFinding(r as Record<string, unknown>))
    // UNKNOWN e RESOLVED não entram na baseline de comparação: já foram contados.
    .filter((f) => f.status === 'NEW' || f.status === 'PERSISTING');

  const num = (k: string) => {
    const v = Number(scanRec[k] ?? -1);
    return v < 0 ? null : v;
  };

  return {
    scanId,
    findings,
    score: {
      total: Number(scanRec['score.total'] ?? 0),
      reliability: num('score.reliability'),
      efficiency: num('score.efficiency'),
      hygiene: num('score.hygiene'),
    },
  };
}

function rehydrateFinding(r: Record<string, unknown>): Finding {
  const threshold = Number(r['finding.threshold'] ?? -1);
  return {
    fingerprint: String(r['finding.fingerprint'] ?? ''),
    detectorId: String(r['finding.detector_id'] ?? ''),
    layer: r['finding.layer'] as Finding['layer'],
    pillar: r['finding.pillar'] as Finding['pillar'],
    severity: r['finding.severity'] as Finding['severity'],
    status: r['finding.status'] as Finding['status'],
    title: String(r['finding.title'] ?? ''),
    entity: {
      id: String(r['finding.entity_id'] ?? ''),
      name: String(r['finding.entity_name'] ?? ''),
      type: String(r['finding.entity_type'] ?? ''),
    },
    metric: {
      value: Number(r['finding.metric_value'] ?? 0),
      unit: String(r['finding.metric_unit'] ?? ''),
      threshold: threshold < 0 ? undefined : threshold,
    },
    impact: String(r['finding.impact'] ?? ''),
    evidenceDql: '',
    deeplink: '',
    firstSeen: String(r['finding.first_seen'] ?? ''),
    lastSeen: String(r['finding.last_seen'] ?? ''),
    ageHours: Number(r['finding.age_hours'] ?? 0),
    penalty: Number(r['finding.penalty'] ?? 0),
  };
}
