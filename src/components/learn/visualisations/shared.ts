'use client';

// Small shared helpers for the inline week visualisations: a reduced-motion
// hook, a self-cleaning ticker, and the cell class strings so every viz stays
// visually consistent with the Learn page.

import { useEffect, useRef, useState } from 'react';

/** True when the user has asked the OS to minimise motion. */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  return reduced;
}

/**
 * Calls `tick` every `intervalMs` while `active`. The latest `tick` is always
 * used (no stale closures) and the interval is torn down on unmount / when
 * paused, so nothing leaks when a card scrolls out or a topic is switched.
 */
export function useTicker(tick: () => void, intervalMs: number, active: boolean): void {
  const saved = useRef(tick);
  saved.current = tick;
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => saved.current(), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs, active]);
}

/** Centre of cell `i` in an equal-width row of `n` cells, as a CSS percentage. */
export function cellCenter(i: number, n: number): string {
  if (n <= 0) return '0%';
  return `${((i + 0.5) / n) * 100}%`;
}

export const CELL_BASE =
  'flex items-center justify-center h-6 rounded border text-[10px] tabular-nums font-medium select-none';

export const CELL_IDLE =
  'bg-neutral-200 dark:bg-neutral-700 border-neutral-400 dark:border-neutral-500 text-neutral-700 dark:text-neutral-200';
