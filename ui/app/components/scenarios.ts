/**
 * Os três cenários — fonte única de ordem e texto (specs/ui-redesign-v3.md §1).
 * A ordem é a de `PILLARS` (types.ts): Entrega → Capacidade → Dívida,
 * ou seja, do que dói agora ao que vai doer com o tempo.
 * Só APRESENTAÇÃO: o mapa detector→pilar é o contrato do score (api/core/registry.ts).
 */

import type { MessageId } from '../i18n/messages';
import type { Pillar } from '../state/types';

export interface ScenarioText {
  title: MessageId;
  question: MessageId;
  horizon: MessageId;
}

export const SCENARIO_TEXT: Record<Pillar, ScenarioText> = {
  reliability: {
    title: 'scenario.reliability.title',
    question: 'scenario.reliability.question',
    horizon: 'scenario.reliability.horizon',
  },
  efficiency: {
    title: 'scenario.efficiency.title',
    question: 'scenario.efficiency.question',
    horizon: 'scenario.efficiency.horizon',
  },
  hygiene: {
    title: 'scenario.hygiene.title',
    question: 'scenario.hygiene.question',
    horizon: 'scenario.hygiene.horizon',
  },
};

export const scenarioAnchor = (pillar: Pillar | null) => `bloom-scenario-${pillar ?? 'orphan'}`;
