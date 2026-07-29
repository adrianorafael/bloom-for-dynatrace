/**
 * Registro de detectores — ADR-003.
 * Adicionar detector = adicionar um arquivo e uma linha aqui. Nada mais.
 *
 * O contrato é `run(ctx) → DetectorResult`, NÃO "executa DQL". O dql-runner é uma
 * ferramenta que o detector pode usar via ctx, nunca o caminho obrigatório —
 * D09 usa o SDK de SLO, que não é consultável em Grail.
 */

import { D09 } from '../detectors/D09';
import { D12 } from '../detectors/D12';
import { D03, D07, D08, D10, D13, D14 } from '../detectors/apps';
import { D04, D11, D15 } from '../detectors/infra';
import { D01, D02, D05 } from '../detectors/problems';
import type { Detector, Layer, Pillar } from './types';

/**
 * D06 é lacuna intencional do spec (a lista original pula de 5 para 7).
 * O slot fica reservado: NÃO renumerar D07–D15, sob pena de invalidar
 * fingerprints históricos.
 *
 * Ordem de execução: detectores de custo zero primeiro, para que uma eventual
 * poda por orçamento atinja só os caros (DEC-033).
 */
export const DETECTORS: Detector[] = [
  // Custo 0 GB primeiro — uma poda por orçamento atinge só os caros (DEC-033).
  D12, D04, D11, D15, D08, D10, D09,
  // Compartilham a query cara de dt.davis.problems (0,67 GB uma vez, não 3×).
  D05, D02, D01,
  // Amostrados: logs, security.events e spans.
  D03, D07, D13, D14,
];

/**
 * Os 14 detectores do produto, com seu pilar — inclusive os ainda não implementados.
 *
 * O score PRECISA conhecer os detectores que faltam. Sem isto, um pilar com 1 de 2
 * detectores implementados calcula K_eff = 60 × 1/1 e se apresenta como totalmente
 * medido: no Slice 0 o `efficiency` dava 39.5 (como se completo) em vez de 15.6,
 * enquanto a mesma tela dizia "13 de 14 detectores não mediram". Contradição direta
 * e violação da Regra 1.3.2 — ausência de dado não pode virar ambiente saudável.
 *
 * Ver docs/11-data-contract.md §7 para o mapa completo.
 */
export interface PlannedDetector {
  id: string;
  title: string;
  pillar: Pillar;
  layer: Layer;
}

export const PLANNED: PlannedDetector[] = [
  { id: 'D01', title: 'Top alert fatigue sources', pillar: 'hygiene', layer: 'Applications' },
  { id: 'D02', title: 'Recurring alerts', pillar: 'reliability', layer: 'Applications' },
  { id: 'D03', title: 'Most recurrent log errors', pillar: 'reliability', layer: 'Applications' },
  { id: 'D04', title: 'Infrastructure above 90%', pillar: 'efficiency', layer: 'Infrastructure' },
  { id: 'D05', title: 'Problems open for more than 24h', pillar: 'reliability', layer: 'Applications' },
  // D06 — lacuna intencional do spec, não existe. NÃO renumerar D07–D15:
  // isso invalidaria fingerprints históricos.
  { id: 'D07', title: 'Critical vulnerabilities open >7d', pillar: 'hygiene', layer: 'Applications' },
  { id: 'D08', title: 'Most failing workflows', pillar: 'hygiene', layer: 'Applications' },
  { id: 'D09', title: 'Most affected SLOs', pillar: 'reliability', layer: 'Applications' },
  { id: 'D10', title: 'Mobile views with worst experience', pillar: 'reliability', layer: 'User Experience' },
  { id: 'D11', title: 'Degraded network connections', pillar: 'reliability', layer: 'Network' },
  { id: 'D12', title: 'Pods with most restarts', pillar: 'efficiency', layer: 'Infrastructure' },
  { id: 'D13', title: 'Slowest external API calls', pillar: 'reliability', layer: 'Applications' },
  { id: 'D14', title: 'Worst database performance', pillar: 'reliability', layer: 'Data' },
  { id: 'D15', title: 'Worst synthetic test performance', pillar: 'reliability', layer: 'User Experience' },
];

export function plannedIdsByLayer(layer: Layer): string[] {
  return PLANNED.filter((d) => d.layer === layer).map((d) => d.id);
}

/** Total planejado do produto — 14, não 15 (D06 é lacuna). Denominador do score. */
export const PLANNED_DETECTOR_COUNT = PLANNED.length;

/** Ids planejados de um pilar, implementados ou não. */
export function plannedIdsByPillar(pillar: Pillar): string[] {
  return PLANNED.filter((d) => d.pillar === pillar).map((d) => d.id);
}

export function detectorsByPillar(pillar: Pillar): Detector[] {
  return DETECTORS.filter((d) => d.pillar === pillar);
}

export function getDetector(id: string): Detector | undefined {
  return DETECTORS.find((d) => d.id === id);
}
