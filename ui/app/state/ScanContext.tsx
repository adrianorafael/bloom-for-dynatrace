/**
 * Estado do scan compartilhado entre as telas e o painel de detalhe.
 *
 * - Abre a partir do cache (`get-last-scan`), sem custo de Grail.
 * - `runScan` agora checa `res.ok` e expõe o erro: antes uma falha de scan
 *   era silenciosa (Nielsen #1 e #9 — specs/ui-redesign.md, mudança 3).
 * - O achado selecionado vive aqui porque o painel de detalhe
 *   (`PageLayout.Details`) é do layout, não de uma tela.
 */

import { useAppFunction } from '@dynatrace-sdk/react-hooks';
import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { StatusFilter } from './selectors';
import type { FindingRow, LastScanResponse, Pillar, Snapshot } from './types';

/** Lente da lista: persiste ao trocar de escopo (o usuário descasca com a mesma lente). */
export interface ListFilters {
  status: StatusFilter;
  pillar: Pillar | 'all';
  query: string;
}
export const DEFAULT_FILTERS: ListFilters = { status: 'open', pillar: 'all', query: '' };

interface ScanState {
  snapshot: Snapshot | null;
  source: LastScanResponse['source'] | 'fresh';
  filters: ListFilters;
  setFilters: (f: ListFilters) => void;
  isLoading: boolean;
  loadError: Error | null;
  reload: () => void;
  scanning: boolean;
  scanError: string | null;
  runScan: () => Promise<void>;
  dismissScanError: () => void;
  selected: FindingRow | null;
  select: (f: FindingRow | null) => void;
}

const Ctx = createContext<ScanState | null>(null);

export const ScanProvider = ({ children }: { children: React.ReactNode }) => {
  const [fresh, setFresh] = useState<Snapshot | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [selected, setSelected] = useState<FindingRow | null>(null);
  const [filters, setFilters] = useState<ListFilters>(DEFAULT_FILTERS);

  const { data, isLoading, error, refetch } = useAppFunction<LastScanResponse>({
    name: 'get-last-scan',
    data: {},
  });

  const runScan = useCallback(async () => {
    setScanning(true);
    setScanError(null);
    try {
      const res = await fetch('/api/run-scan', { method: 'POST' });
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`${res.status} ${res.statusText}${body ? ` · ${body.slice(0, 200)}` : ''}`);
      }
      setFresh((await res.json()) as Snapshot);
      setSelected(null);
    } catch (e) {
      setScanError(e instanceof Error ? e.message : String(e));
    } finally {
      setScanning(false);
    }
  }, []);

  const value = useMemo<ScanState>(
    () => ({
      snapshot: fresh ?? data?.snapshot ?? null,
      source: fresh ? 'fresh' : (data?.source ?? 'none'),
      filters,
      setFilters,
      isLoading,
      loadError: (error as Error | null) ?? null,
      reload: () => void refetch(),
      scanning,
      scanError,
      runScan,
      dismissScanError: () => setScanError(null),
      selected,
      select: setSelected,
    }),
    [fresh, data, isLoading, error, refetch, scanning, scanError, runScan, selected, filters],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
};

export function useScan(): ScanState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useScan must be used inside <ScanProvider>');
  return v;
}
