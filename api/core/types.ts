/**
 * Contrato central do BLOOM — congelado na Fase 1.
 * Mudar `Finding` invalida fingerprints históricos e quebra a comparação entre scans.
 * Ver docs/11-data-contract.md
 */

export type Severity = 'critical' | 'high' | 'medium' | 'low';
export type FindingStatus = 'NEW' | 'PERSISTING' | 'RESOLVED' | 'UNKNOWN';
export type DetectorHealth = 'OK' | 'NO_DATA' | 'PARTIAL' | 'ERROR';
export type Pillar = 'reliability' | 'efficiency' | 'hygiene';

export type Layer =
  | 'User Experience'
  | 'Applications'
  | 'Data'
  | 'Network'
  | 'Infrastructure';

/** Ordem fixa, de fora para dentro — Anexo A do spec. */
export const LAYER_ORDER: Layer[] = [
  'User Experience',
  'Applications',
  'Data',
  'Network',
  'Infrastructure',
];

export interface Finding {
  fingerprint: string;
  detectorId: string;
  layer: Layer;
  pillar: Pillar;
  severity: Severity;
  title: string;
  entity: { id: string; name: string; type: string };
  metric: { value: number; unit: string; threshold?: number };
  impact: string;
  evidenceDql: string;
  deeplink: string;
  firstSeen: string;
  lastSeen: string;
  ageHours: number;
  status: FindingStatus;
  penalty: number;
}

export interface DetectorResult {
  detectorId: string;
  health: DetectorHealth;
  findings: PendingFinding[];
  error?: string;
  /** Custo medido. Obrigatório — detector não-DQL reporta 0. Regra 1.3.5. */
  scannedBytes: number;
  durationMs: number;
}

/**
 * Campos que o detector consegue preencher sozinho.
 * `status`, `penalty`, `firstSeen` e `ageHours` dependem do snapshot anterior,
 * então só o motor de delta pode completá-los.
 */
export type RawFinding = Omit<
  Finding,
  'status' | 'penalty' | 'firstSeen' | 'ageHours' | 'severity'
>;

/** O que um detector devolve: finding cru + os fatores da penalidade. */
export interface PendingFinding {
  raw: RawFinding;
  severity: Severity;
  /** Fator I ∈ [0.5, 1.5] — ver 12-scoring §3. */
  impactFactor: number;
  /** Fator W do detector — ver 12-scoring §2. */
  detectorWeight: number;
}

export interface Detector {
  id: string;
  layer: Layer;
  pillar: Pillar;
  /** Janela em horas — documentada em 11-data-contract §3. */
  windowHours: number;
  /** W de 12-scoring §2, entre 0.5 e 1.5. */
  weight: number;
  title: string;
  run(ctx: ScanContext): Promise<DetectorResult>;
}

export interface ScanContext {
  scanId: string;
  now: Date;
  sources: SourceCache;
  budget: BudgetTracker;
  environmentUrl: string;
}

export interface SourceCache {
  /** Uma única query de 7d serve D01, D02 e D05 — ADR-002. */
  davisProblems7d(): Promise<QueryResult>;
  /** Executa DQL arbitrária, contabilizando custo no orçamento. */
  dql(query: string): Promise<QueryResult>;
}

export interface QueryResult {
  records: Record<string, unknown>[];
  scannedBytes: number;
}

export interface BudgetTracker {
  add(bytes: number): void;
  used(): number;
  remaining(): number;
  exceeded(): boolean;
  nearLimit(): boolean;
}

export interface PillarScore {
  /** null = todos os detectores do pilar estão cegos. */
  value: number | null;
  penaltySum: number;
  healthyDetectors: number;
  totalDetectors: number;
}

export interface ScanSnapshot {
  scanId: string;
  previousScanId: string | null;
  timestamp: string;
  durationMs: number;
  scannedBytes: number;
  score: {
    total: number;
    reliability: number | null;
    efficiency: number | null;
    hygiene: number | null;
    delta: number | null;
  };
  counts: {
    total: number;
    new: number;
    resolved: number;
    persisting: number;
    unknown: number;
  };
  detectors: {
    total: number;
    ok: number;
    noData: number;
    error: number;
  };
  findings: Finding[];
  health: Record<string, DetectorHealth>;
  /** Custo e duração por detector — exigido pela Regra 1.3.5 e pelo runbook. */
  cost: Record<string, { bytes: number; ms: number }>;
  /**
   * Estado por camada, calculado aqui e não na UI: a UI não deve reimplementar
   * o mapa detector→camada, senão as duas visões divergem.
   */
  layers: Record<
    Layer,
    {
      measured: boolean;
      healthyDetectors: number;
      totalDetectors: number;
      findings: number;
      criticals: number;
    }
  >;
  /**
   * Os 14 detectores do produto com nome, camada, pilar e saúde deste scan.
   * A UI precisa disso para dizer de QUAL detector cada finding veio, e para
   * mostrar os que não reportaram. Vem do registry, não é redigitado na UI.
   */
  catalog: Array<{
    id: string;
    title: string;
    layer: Layer;
    pillar: Pillar;
    health: DetectorHealth;
    findings: number;
  }>;
  /**
   * Persistência é best-effort e declarada, nunca silenciosa.
   * Sem gravação no Grail não há delta no próximo scan — o usuário precisa saber.
   */
  persistence: {
    grail: boolean;
    cache: boolean;
    error?: string;
  };
  /** Contra o quê o delta foi calculado. A UI precisa poder declarar isso. */
  baseline: {
    source: 'grail' | 'cache' | 'none';
    scanId: string | null;
    score: number | null;
  };
}
