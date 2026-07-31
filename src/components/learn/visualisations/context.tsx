'use client';

// Supplies the current week's visualisations (keyed by id) to whatever renders
// its slides, so a slide's <viz-ref id="..."> can resolve to real code. Scoping
// is per week: a week's provider only exposes that week's list, so one week's
// slides can never reference another week's visualisation.

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { Visualisation } from '@/lib/content';

export type VizRegistry = Record<string, Visualisation>;

const VizRegistryContext = createContext<VizRegistry>({});

export function VizRegistryProvider({
  visualisations,
  children,
}: {
  visualisations: Visualisation[] | undefined;
  children: ReactNode;
}) {
  const registry = useMemo<VizRegistry>(() => {
    const map: VizRegistry = {};
    for (const v of visualisations ?? []) map[v.id] = v;
    return map;
  }, [visualisations]);

  return (
    <VizRegistryContext.Provider value={registry}>
      {children}
    </VizRegistryContext.Provider>
  );
}

export function useVizRegistry(): VizRegistry {
  return useContext(VizRegistryContext);
}
