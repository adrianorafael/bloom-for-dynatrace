/**
 * Motor de delta — ADR-004.
 * O valor do produto é a comparação entre scans.
 */

import { ageFactor, isBlind, penalty } from './scoring';
import type { DetectorHealth, Finding, PendingFinding } from './types';

export interface DeltaInput {
  now: Date;
  current: PendingFinding[];
  previous: Finding[];
  /** Saúde por detectorId neste scan. */
  health: Record<string, DetectorHealth>;
}

export interface DeltaOutput {
  findings: Finding[];
  counts: {
    total: number;
    new: number;
    persisting: number;
    resolved: number;
    unknown: number;
  };
}

const HOUR_MS = 3600_000;

export function computeDelta(input: DeltaInput): DeltaOutput {
  const previousByFp = new Map(input.previous.map((f) => [f.fingerprint, f]));
  const currentFps = new Set(input.current.map((c) => c.raw.fingerprint));
  const nowIso = input.now.toISOString();

  const findings: Finding[] = [];
  let countNew = 0;
  let countPersisting = 0;

  for (const item of input.current) {
    const prev = previousByFp.get(item.raw.fingerprint);
    // Herdar firstSeen é o que alimenta o fator A do score.
    const firstSeen = prev?.firstSeen ?? nowIso;
    const ageHours = Math.max(
      0,
      (input.now.getTime() - new Date(firstSeen).getTime()) / HOUR_MS,
    );
    const status = prev ? 'PERSISTING' : 'NEW';
    if (prev) countPersisting++;
    else countNew++;

    findings.push({
      ...item.raw,
      severity: item.severity,
      firstSeen,
      lastSeen: nowIso,
      ageHours,
      status,
      penalty: penalty(
        item.severity,
        item.detectorWeight,
        ageHours,
        item.impactFactor,
      ),
    });
  }

  // Fingerprints do snapshot anterior que sumiram.
  let countResolved = 0;
  let countUnknown = 0;

  for (const prev of input.previous) {
    if (currentFps.has(prev.fingerprint)) continue;

    const health = input.health[prev.detectorId];
    // RESOLVED exige as três condições: existia antes, o detector rodou com
    // sucesso agora, e o fingerprint não voltou. Faltando uma, não é resolvido.
    const detectorRanOk = health !== undefined && !isBlind(health);

    if (detectorRanOk) {
      countResolved++;
      findings.push({ ...prev, status: 'RESOLVED', lastSeen: nowIso, penalty: 0 });
    } else {
      // Detector cego: NUNCA RESOLVED. Cegueira não gera crédito.
      countUnknown++;
      findings.push({ ...prev, status: 'UNKNOWN', lastSeen: prev.lastSeen, penalty: 0 });
    }
  }

  return {
    findings,
    counts: {
      total: countNew + countPersisting,
      new: countNew,
      persisting: countPersisting,
      resolved: countResolved,
      unknown: countUnknown,
    },
  };
}

/** Invariante testável (S-05): resolved + persisting + unknown = total anterior. */
export function verifyDeltaInvariant(
  output: DeltaOutput,
  previousCount: number,
): boolean {
  const { persisting, resolved, unknown } = output.counts;
  return persisting + resolved + unknown === previousCount;
}

export { ageFactor };
