/**
 * Orçamento de custo como componente de runtime — ADR-006.
 *
 * Sem isto o custo é uma intenção escrita na doc: um detector com janela errada
 * estoura o orçamento em produção sem aviso.
 */

import type { BudgetTracker } from './types';

/** Teto aprovado pelo stakeholder: 2 GB por scan. */
export const BUDGET_LIMIT_BYTES = 2 * 1024 * 1024 * 1024;
const WARN_RATIO = 0.8;

export function createBudget(limitBytes = BUDGET_LIMIT_BYTES): BudgetTracker {
  let used = 0;
  return {
    add(bytes: number) {
      used += Math.max(0, bytes || 0);
    },
    used: () => used,
    remaining: () => Math.max(0, limitBytes - used),
    exceeded: () => used >= limitBytes,
    nearLimit: () => used >= limitBytes * WARN_RATIO,
  };
}

export function formatBytes(bytes: number): string {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${bytes} B`;
}
