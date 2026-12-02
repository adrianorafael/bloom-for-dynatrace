/** Contrato de dados que a UI recebe de `get-last-scan` / `run-scan`. */

export type LayerName =
  | 'User Experience'
  | 'Applications'
  | 'Data'
  | 'Network'
  | 'Infrastructure';

/** Ordem fixa, de fora para dentro. */
export const LAYER_ORDER: LayerName[] = [
  'User Experience',
  'Applications',
  'Data',
  'Network',
  'Infrastructure',
];

/** Slug de URL ↔ camada (rota /camadas/:slug). */
export const LAYER_SLUG: Record<LayerName, string> = {
  'User Experience': 'user-experience',
  Applications: 'applications',
  Data: 'data',
  Network: 'network',
  Infrastructure: 'infrastructure',
};

export type Severity = 'critical' | 'high' | 'medium' | 'low';
export type Pillar = 'reliability' | 'efficiency' | 'hygiene';
export const PILLARS: Pillar[] = ['reliability', 'efficiency', 'hygiene'];
export type FindingStatus = 'NEW' | 'PERSISTING' | 'RESOLVED' | 'UNKNOWN';
export type DetectorHealth = 'OK' | 'NO_DATA' | 'PARTIAL' | 'ERROR';

export interface LayerState {
  measured: boolean;
  healthyDetectors: number;
  totalDetectors: number;
  findings: number;
  criticals: number;
}

export interface CatalogEntry {
  id: string;
  title: string;
  layer: LayerName;
  pillar: Pillar;
  health: DetectorHealth;
  findings: number;
}

export interface FindingRow {
  fingerprint: string;
  detectorId: string;
  layer: LayerName;
  /** A API manda (api/core/types.ts); opcional por snapshots antigos. */
  pillar?: Pillar;
  severity: Severity;
  status: FindingStatus;
  title: string;
  impact: string;
  entity: { id?: string; name: string; type?: string };
  metric: { value: number; unit: string; threshold?: number };
  penalty: number;
  /** Presentes no cache e no Grail; opcionais por compatibilidade com snapshots antigos. */
  evidenceDql?: string;
  deeplink?: string;
  firstSeen?: string;
  ageHours?: number;
}

export interface Snapshot {
  scanId: string;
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
  counts: { total: number; new: number; resolved: number; persisting: number; unknown: number };
  detectors: { total: number; ok: number; noData: number; error: number };
  findings: FindingRow[];
  health: Record<string, string>;
  layers: Record<LayerName, LayerState>;
  catalog: CatalogEntry[];
  persistence: { grail: boolean; cache: boolean; error?: string };
  baseline: { source: string; scanId: string | null; score: number | null };
}

export interface LastScanResponse {
  snapshot: Snapshot | null;
  source: 'cache' | 'grail' | 'none';
}

export const isOpen = (f: FindingRow) => f.status === 'NEW' || f.status === 'PERSISTING';
