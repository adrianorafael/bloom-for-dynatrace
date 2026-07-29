/**
 * Tabela-verdade de docs/12-scoring.md §8 — critério S-07.
 * O score tem que reproduzir EXATAMENTE estes 10 cenários.
 */

import { ageFactor, bloomScore, impactFactor, penalty, pillarScore } from './scoring';
import type { DetectorHealth, Finding, Pillar, PillarScore, Severity } from './types';

/** Finding mínimo: só o que o cálculo do pilar usa. */
function f(pillar: Pillar, penaltyValue: number, status: Finding['status'] = 'NEW'): Finding {
  return {
    fingerprint: Math.random().toString(36),
    detectorId: 'DXX',
    layer: 'Applications',
    pillar,
    severity: 'critical',
    title: '',
    entity: { id: '', name: '', type: '' },
    metric: { value: 0, unit: '' },
    impact: '',
    evidenceDql: '',
    deeplink: '',
    firstSeen: '',
    lastSeen: '',
    ageHours: 0,
    status,
    penalty: penaltyValue,
  };
}

const ok = (n: number): DetectorHealth[] => Array<DetectorHealth>(n).fill('OK');
const clean: PillarScore = { value: 100, penaltySum: 0, healthyDetectors: 1, totalDetectors: 1 };

describe('fatores', () => {
  it('A satura aos 10 dias', () => {
    expect(ageFactor(0)).toBe(1);
    expect(ageFactor(24 * 10)).toBeCloseTo(1.5, 6);
    // 30 dias dói igual a 10 — intencional.
    expect(ageFactor(24 * 30)).toBeCloseTo(1.5, 6);
  });

  it('I faz clamp em [0.5, 1.5]', () => {
    expect(impactFactor(5, 5, 200)).toBeCloseTo(0.5, 6);
    expect(impactFactor(200, 5, 200)).toBeCloseTo(1.5, 6);
    expect(impactFactor(1000, 5, 200)).toBeCloseTo(1.5, 6); // satura, não extrapola
    expect(impactFactor(0, 5, 200)).toBeCloseTo(0.5, 6);
  });

  it('penalty = S × W × A × I', () => {
    expect(penalty('critical', 1.5, 0, 1)).toBeCloseTo(15, 6);
    expect(penalty('critical', 1.5, 24 * 30, 1)).toBeCloseTo(22.5, 6);
    expect(penalty('high', 1.0, 0, 1)).toBeCloseTo(6, 6);
    expect(penalty('low', 0.7, 0, 1)).toBeCloseTo(0.7, 6);
  });
});

describe('tabela-verdade', () => {
  it('1 — tudo limpo, 14 detectores OK', () => {
    const p = pillarScore({ pillar: 'reliability', findings: [], detectorHealth: ok(9) });
    expect(p.value).toBeCloseTo(100, 6);
    expect(
      bloomScore({ reliability: p, efficiency: clean, hygiene: clean } as Record<Pillar, PillarScore>),
    ).toBe(100);
  });

  it('2 — 1 crítico novo (D05)', () => {
    const rel = pillarScore({
      pillar: 'reliability',
      findings: [f('reliability', penalty('critical', 1.5, 0, 1))],
      detectorHealth: ok(9),
    });
    expect(rel.penaltySum).toBeCloseTo(15, 6);
    expect(rel.value).toBeCloseTo(97.26, 2);
    expect(bloomScore({ reliability: rel, efficiency: clean, hygiene: clean } as Record<Pillar, PillarScore>)).toBe(99);
  });

  it('3 — 1 crítico persistente há 30 d', () => {
    const rel = pillarScore({
      pillar: 'reliability',
      findings: [f('reliability', penalty('critical', 1.5, 24 * 30, 1))],
      detectorHealth: ok(9),
    });
    expect(rel.penaltySum).toBeCloseTo(22.5, 6);
    expect(rel.value).toBeCloseTo(95.92, 2);
    expect(bloomScore({ reliability: rel, efficiency: clean, hygiene: clean } as Record<Pillar, PillarScore>)).toBe(98);
  });

  it('4 — 3 resolvidos e 1 novo melhora o score', () => {
    const before = pillarScore({
      pillar: 'reliability',
      findings: [1, 2, 3].map(() => f('reliability', 15)),
      detectorHealth: ok(9),
    });
    const after = pillarScore({
      pillar: 'reliability',
      findings: [f('reliability', 15)],
      detectorHealth: ok(9),
    });
    const bloomBefore = bloomScore({ reliability: before, efficiency: clean, hygiene: clean } as Record<Pillar, PillarScore>);
    const bloomAfter = bloomScore({ reliability: after, efficiency: clean, hygiene: clean } as Record<Pillar, PillarScore>);
    expect(before.value).toBeCloseTo(92.0, 2);
    expect(bloomBefore).toBe(96);
    expect(bloomAfter).toBe(99);
    expect(bloomAfter - bloomBefore).toBe(3);
  });

  it('5 — detector NO_DATA NÃO pode subir o score (trava anti-cegueira)', () => {
    const health: DetectorHealth[] = [...ok(8), 'NO_DATA'];
    // O finding do detector cego virou UNKNOWN e sumiu da soma: Σ = 0.
    const rel = pillarScore({
      pillar: 'reliability',
      findings: [f('reliability', 15, 'UNKNOWN')],
      detectorHealth: health,
      previousScore: 97.26,
    });

    // Sem a trava seria 100 — exp(0) = 1 qualquer que seja K.
    expect(rel.penaltySum).toBe(0);
    expect(rel.value).toBeCloseTo(97.26, 2);
    expect(bloomScore({ reliability: rel, efficiency: clean, hygiene: clean } as Record<Pillar, PillarScore>)).toBe(99);
  });

  it('5b — a normalização de K sozinha NÃO resolveria', () => {
    // Prova de que a trava é necessária: mesma entrada, sem baseline.
    const semTrava = pillarScore({
      pillar: 'reliability',
      findings: [],
      detectorHealth: [...ok(8), 'NO_DATA'],
    });
    expect(semTrava.value).toBeCloseTo(100, 6);
  });

  it('6 — primeiro scan, sem baseline', () => {
    const rel = pillarScore({
      pillar: 'reliability',
      findings: [f('reliability', 6), f('reliability', 6)],
      detectorHealth: ok(9),
    });
    expect(rel.value).toBeCloseTo(97.80, 2);
    expect(bloomScore({ reliability: rel, efficiency: clean, hygiene: clean } as Record<Pillar, PillarScore>)).toBe(99);
  });

  it('7 — pilar inteiro cego vira null e os pesos são renormalizados', () => {
    const eff = pillarScore({
      pillar: 'efficiency',
      findings: [],
      detectorHealth: ['NO_DATA', 'NO_DATA'],
    });
    expect(eff.value).toBeNull();

    const rel = pillarScore({
      pillar: 'reliability',
      findings: [f('reliability', 15)],
      detectorHealth: ok(9),
    });
    expect(bloomScore({ reliability: rel, efficiency: eff, hygiene: clean } as Record<Pillar, PillarScore>)).toBe(98);
  });

  it('8 — misto com ERROR', () => {
    const rel = pillarScore({
      pillar: 'reliability',
      findings: [
        f('reliability', penalty('critical', 1.5, 24 * 10, 1.2)), // 27
        f('reliability', penalty('high', 1.0, 0, 1)), // 6
      ],
      detectorHealth: ok(9),
    });
    const eff = pillarScore({
      pillar: 'efficiency',
      findings: [f('efficiency', penalty('medium', 1.2, 24 * 3, 1))], // 4.14
      detectorHealth: ok(2),
    });
    const hyg = pillarScore({
      pillar: 'hygiene',
      findings: [],
      detectorHealth: [...ok(2), 'ERROR'],
      previousScore: 95,
    });

    expect(rel.penaltySum).toBeCloseTo(33, 6);
    expect(rel.value).toBeCloseTo(94.07, 2);
    expect(eff.penaltySum).toBeCloseTo(4.14, 6);
    expect(eff.value).toBeCloseTo(96.61, 2);
    expect(hyg.value).toBeCloseTo(95, 6); // travado, não 100
    expect(bloomScore({ reliability: rel, efficiency: eff, hygiene: hyg } as Record<Pillar, PillarScore>)).toBe(95);
  });

  it('9 — 20 low equivalem a 1 critical (limitação documentada §9.1)', () => {
    const muitosLow = pillarScore({
      pillar: 'hygiene',
      findings: Array.from({ length: 20 }, () => f('hygiene', penalty('low', 0.7, 0, 1))),
      detectorHealth: ok(3),
    });
    const umCritico = pillarScore({
      pillar: 'hygiene',
      findings: [f('hygiene', penalty('critical', 1.4, 0, 1))],
      detectorHealth: ok(3),
    });
    expect(muitosLow.penaltySum).toBeCloseTo(14, 6);
    expect(umCritico.penaltySum).toBeCloseTo(14, 6);
    expect(muitosLow.value).toBeCloseTo(umCritico.value as number, 6);
    expect(muitosLow.value).toBeCloseTo(92.52, 2);
  });

  it('10 — degradação extrema distingue no sub-score E no Bloom', () => {
    const ruim = pillarScore({ pillar: 'reliability', findings: [f('reliability', 300)], detectorHealth: ok(9) });
    const pior = pillarScore({ pillar: 'reliability', findings: [f('reliability', 600)], detectorHealth: ok(9) });

    expect(ruim.value).toBeCloseTo(57.38, 2);
    expect(pior.value).toBeCloseTo(32.92, 2);
    expect(ruim.value).toBeGreaterThan(pior.value as number);
    // Com K por detector a limitação §9.2 desaparece: antes ambos davam Bloom 50
    // (0.67 vs 0.0045 no sub-score, indistinguíveis após arredondar).
    const b1 = bloomScore({ reliability: ruim, efficiency: clean, hygiene: clean } as Record<Pillar, PillarScore>);
    const b2 = bloomScore({ reliability: pior, efficiency: clean, hygiene: clean } as Record<Pillar, PillarScore>);
    expect(b1).toBe(79);
    expect(b2).toBe(66);
    expect(b1).toBeGreaterThan(b2);
  });
});

describe('severidade e limiar de duration (DEC-018)', () => {
  const LIMIAR_MS = 5000;
  const p75Ns = 7_394_000_000; // 7.394 ms — valor real de natura_appsize

  it('comparar duration com número cru classifica errado', () => {
    // Reproduz o bug: duration / número continua duration.
    const quebrado = p75Ns / 1_000_000 > LIMIAR_MS * 1000; // unidades misturadas
    expect(quebrado).toBe(false); // "good" — errado
  });

  it('comparar em unidade explícita classifica certo', () => {
    const ms = p75Ns / 1_000_000;
    expect(ms).toBeCloseTo(7394, 0);
    expect(ms > LIMIAR_MS).toBe(true); // "poor" — correto
  });

  it('a classificação vira acima e abaixo do limiar', () => {
    const classify = (ms: number): Severity => (ms > LIMIAR_MS ? 'high' : 'low');
    expect(classify(4999)).toBe('low');
    expect(classify(5001)).toBe('high');
  });
});
