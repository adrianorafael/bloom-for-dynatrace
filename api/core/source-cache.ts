/**
 * Fetch compartilhado por scan — ADR-002 / DEC-030.
 *
 * Fato medido na Fase 0: `dt.davis.problems` custa 0,67 GB por janela de 7d, e
 * filtro e `limit` NÃO reduzem a varredura — só a janela reduz. D01, D02 e D05
 * usam essa mesma fonte.
 *
 * Sem memoização o scan custa 2,01 GB só em problems, acima do teto de 2 GB no
 * caminho feliz. Com memoização: 0,67 GB.
 */

import { queryExecutionClient } from '@dynatrace-sdk/client-query';
import type { BudgetTracker, QueryResult, SourceCache } from './types';

/** Query única compartilhada por D01, D02 e D05. */
export const DAVIS_PROBLEMS_7D = `fetch dt.davis.problems, from:now()-7d
| fields event.id, event.name, event.status, event.start, event.category, event.severity,
         display_id, dt.davis.is_duplicate, dt.davis.is_frequent_event, dt.davis.mute.status,
         maintenance.is_under_maintenance, affected_entity_ids, affected_entity_names,
         affected_entity_types, smartscape.affected_entity.ids, smartscape.affected_entity.types`;

export function createSourceCache(budget: BudgetTracker): SourceCache {
  // Dedup de chamada em voo: chamadas concorrentes compartilham UMA promise.
  const inFlight = new Map<string, Promise<QueryResult>>();

  async function run(query: string): Promise<QueryResult> {
    if (budget.exceeded()) {
      throw new Error(
        `Budget exceeded (${budget.used()} bytes) — query aborted before execution`,
      );
    }

    const response = await queryExecutionClient.queryExecute({
      body: {
        query,
        requestTimeoutMilliseconds: 30_000,
        fetchTimeoutSeconds: 30,
        // Explícito de propósito: D01/D02/D05 agregam no cliente sobre TODOS os
        // problems da janela (1578 nesta tenant). Confiar no default do SDK
        // truncaria silenciosamente e as contagens ficariam erradas sem aviso.
        maxResultRecords: 20_000,
      },
    });

    const records = (response.result?.records ?? []) as Record<string, unknown>[];
    const scannedBytes = Number(
      (response.result?.metadata?.grail as { scannedBytes?: number } | undefined)
        ?.scannedBytes ?? 0,
    );

    budget.add(scannedBytes);
    return { records, scannedBytes };
  }

  // Custo de fonte compartilhada é atribuído a QUEM PAGOU — o primeiro chamador.
  // Sem isto, D01, D02 e D05 reportavam 0,62 GB cada e o scan aparecia como
  // 2,03 GB quando de fato custou 0,62 GB. O orçamento sempre esteve correto
  // (`budget.add` roda dentro da promise memoizada); errada era a atribuição.
  const paid = new Set<string>();

  async function memoized(key: string, query: string): Promise<QueryResult> {
    let promise = inFlight.get(key);
    if (!promise) {
      promise = run(query).catch((err) => {
        // Erro não fica cacheado: um retry pode ter sucesso.
        inFlight.delete(key);
        throw err;
      });
      inFlight.set(key, promise);
    }

    const result = await promise;
    if (paid.has(key)) return { ...result, scannedBytes: 0 };
    paid.add(key);
    return result;
  }

  return {
    davisProblems7d: () => memoized('davis-problems-7d', DAVIS_PROBLEMS_7D),
    dql: (query: string) => memoized(`dql:${query}`, query),
  };
}
