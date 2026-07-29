/**
 * Série histórica do Bloom Score (UC-07).
 *
 * Lê do app state, não do Grail: a ingestão de bizevents exige
 * `storage:events:write`, que não está concedido nesta tenant. Ver
 * `appendHistory` em core/persistence.ts para as limitações desse plano B.
 */

import { readHistory, type HistoryEntry } from './core/persistence';

export interface HistoryResponse {
  entries: HistoryEntry[];
  /** `cache` = app state (não auditável por DQL). `grail` seria o canônico. */
  source: 'cache';
  durable: boolean;
}

export default async function (): Promise<HistoryResponse> {
  return { entries: await readHistory(), source: 'cache', durable: false };
}
