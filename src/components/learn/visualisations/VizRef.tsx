'use client';

// Resolves a slide's ```viz body to a live visualisation. The body is normally
// a visualisation id (optionally with a width %) looked up in the current week's
// registry; for backward compatibility a body that is clearly inline source
// (multi-line / not an id) is compiled directly.

import type { ReactNode } from 'react';
import LiveViz from './LiveViz';
import { useVizRegistry } from './context';
import { parseVizFenceBody } from '@/lib/slides';

export default function VizRef({ body }: { body: string }) {
  const registry = useVizRegistry();
  const { id, width, isRef } = parseVizFenceBody(body);
  const found = isRef ? registry[id] : undefined;

  const frame = (child: ReactNode) => (
    <div className="not-prose my-6 mx-auto" style={{ width: `${width}%` }}>
      {child}
    </div>
  );

  if (found) return frame(<LiveViz code={found.code} />);

  // A bare id that isn't in the registry means the visualisation was removed
  // or renamed — surface that instead of trying to compile the id as code.
  if (isRef) {
    return frame(
      <div className="rounded-md border border-amber-400/70 dark:border-amber-500/60 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-700 dark:text-amber-300">
        Visualisation <span className="font-mono">{id}</span> not found in this
        week.
      </div>
    );
  }

  // Legacy inline source.
  if (!body.trim()) return null;
  return frame(<LiveViz code={body} />);
}
