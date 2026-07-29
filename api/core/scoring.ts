/**
 * Modelo de score — determinístico, monotônico, reprodutível.
 * Nada de LLM decidindo número. Ver docs/12-scoring.md
 */

import type {
  DetectorHealth,
  Finding,
  Pillar,
  PillarScore,
  Severity,
} from './types';

export const K_BASE = 60;

const SEVERITY_WEIGHT: Record<Severity, number> = {
  critical: 10,
  high: 6,
  medium: 3,
  low: 1,
};

const PILLAR_WEIGHT: Record<Pillar, number> = {
  reliability: 0.5,
  efficiency: 0.3,
  hygiene: 0.2,
};

/** Fator de idade: 1 + min(0.5, 0.05 × dias). Satura aos 10 dias. */
export function ageFactor(ageHours: number): number {
  const days = Math.max(0, ageHours) / 24;
  return 1 + Math.min(0.5, 0.05 * days);
}

/** Normaliza uma métrica para o fator de impacto I ∈ [0.5, 1.5], com clamp. */
export function impactFactor(value: number, atHalf: number, atMax: number): number {
  if (atMax === atHalf) return 1;
  const t = (value - atHalf) / (atMax - atHalf);
  return Math.min(1.5, Math.max(0.5, 0.5 + t));
}

/** penalty = S(severity) × W(detector) × A(idade) × I(impacto) */
export function penalty(
  severity: Severity,
  detectorWeight: number,
  ageHours: number,
  impact: number,
): number {
  return (
    SEVERITY_WEIGHT[severity] * detectorWeight * ageFactor(ageHours) * impact
  );
}

/** Detector cego não mede — e cegueira nunca vira crédito. */
export function isBlind(health: DetectorHealth): boolean {
  return health !== 'OK';
}

export interface PillarInput {
  pillar: Pillar;
  findings: Finding[];
  /** Saúde de cada detector do pilar, incluindo os que não geraram findings. */
  detectorHealth: DetectorHealth[];
  /** Score do mesmo pilar no scan anterior, se houver baseline. */
  previousScore?: number | null;
}

/**
 * score(pilar):
 *   K_eff = K_base × detectores_saudáveis        ⬅ K é POR DETECTOR
 *   raw   = 100 × exp(−Σ penalty / K_eff)
 *   com detector cego E baseline → min(raw, anterior)   ⬅ trava anti-cegueira
 *   todos cegos → null
 *
 * K é por detector, não por pilar. Com K fixo em 60 por pilar, medido na tenant:
 *
 *   pilar         detectores  findings  Σpenalty   score
 *   reliability        9         28      301.2      0.7
 *   efficiency         2          7       90.9     22.0
 *   hygiene            3         13       97.1     19.8
 *
 * `reliability` tem 4,5× mais detectores e pontuava 31× pior. O pilar com mais
 * sensores era estruturalmente punido: o score media tamanho de pilar, não
 * saúde. Escalar K pelos detectores saudáveis corrige e ainda subsume a
 * normalização de cegueira — menos sensores saudáveis, menor K, score menor.
 *
 * A trava continua necessária porque, quando o detector cego era o único com
 * findings, Σ penalty = 0 e exp(0) = 1 devolve 100 qualquer que seja K —
 * o score subiria por cegueira, que a Regra 1.3.2 proíbe.
 */
export function pillarScore(input: PillarInput): PillarScore {
  const total = input.detectorHealth.length;
  const healthy = input.detectorHealth.filter((h) => !isBlind(h)).length;
  const penaltySum = input.findings
    // Findings UNKNOWN não somam penalidade: eles são a cegueira, não a medida.
    .filter((f) => f.status !== 'UNKNOWN' && f.status !== 'RESOLVED')
    .reduce((acc, f) => acc + f.penalty, 0);

  if (total === 0 || healthy === 0) {
    return { value: null, penaltySum, healthyDetectors: healthy, totalDetectors: total };
  }

  const kEff = K_BASE * healthy;
  const raw = 100 * Math.exp(-penaltySum / kEff);

  const hasBlind = healthy < total;
  const previous = input.previousScore;
  const value =
    hasBlind && previous !== null && previous !== undefined
      ? Math.min(raw, previous)
      : raw;

  return { value, penaltySum, healthyDetectors: healthy, totalDetectors: total };
}

/**
 * Bloom = round(0.50 × reliability + 0.30 × efficiency + 0.20 × hygiene)
 * Pilar null é excluído e os pesos são renormalizados entre os restantes.
 */
export function bloomScore(pillars: Record<Pillar, PillarScore>): number {
  const present = (Object.keys(PILLAR_WEIGHT) as Pillar[]).filter(
    (p) => pillars[p]?.value !== null && pillars[p]?.value !== undefined,
  );
  if (present.length === 0) return 0;

  const weightSum = present.reduce((acc, p) => acc + PILLAR_WEIGHT[p], 0);
  const weighted = present.reduce(
    (acc, p) => acc + (PILLAR_WEIGHT[p] / weightSum) * (pillars[p].value as number),
    0,
  );
  return Math.round(weighted);
}
