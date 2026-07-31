// Ready-to-insert visualisation sources for the /admin "Add visualisation"
// button. Each `code` string is the exact body of a ```viz slide block: it is
// pasted verbatim into the slide, compiled in the browser by LiveViz, and can
// be freely edited afterwards.
//
// IMPORTANT: keep these strings free of backticks and ${...} so they can live
// inside the template literals below without escaping. Use array .join(' ')
// for conditional classes and string concatenation for CSS values.
//
// Available imports inside a viz block: 'react', 'framer-motion', and './shared'
// (CELL_IDLE, cellCenter, usePrefersReducedMotion, useTicker). Anything else is
// rejected at compile time.

export interface VizPreset {
  id: string;
  label: string;
  code: string;
}

export const BLANK_VIZ = `'use client';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { CELL_IDLE, usePrefersReducedMotion, useTicker } from './shared';

// Return a React component as the default export. It renders live on the slide.
export default function MyVisualisation() {
  const reduced = usePrefersReducedMotion();
  const [step, setStep] = useState(0);

  useTicker(() => setStep((s) => (s + 1) % 8), 700, !reduced);

  return (
    <div className="flex gap-1">
      {Array.from({ length: 8 }).map((_, i) => (
        <motion.div
          key={i}
          className={[
            'flex items-center justify-center h-9 flex-1 rounded border text-sm',
            i === step ? 'bg-blue-500/80 border-blue-500 text-white' : CELL_IDLE,
          ].join(' ')}
          animate={{ scale: i === step ? 1.08 : 1 }}
        >
          {i}
        </motion.div>
      ))}
    </div>
  );
}
`;

const BINARY_SEARCH = `'use client';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { CELL_IDLE, cellCenter, usePrefersReducedMotion, useTicker } from './shared';

const CELL = 'flex items-center justify-center h-9 rounded border text-sm tabular-nums font-medium select-none';
const ARRAY = [2, 5, 8, 12, 16, 23, 38, 56, 72];

function newState() {
  const target = ARRAY[Math.floor(Math.random() * ARRAY.length)];
  return { lo: 0, hi: ARRAY.length - 1, target, found: false };
}

// Binary search: L / R brackets close in on the target; mid flashes emerald on a hit.
export default function BinarySearchViz() {
  const reduced = usePrefersReducedMotion();
  const [hover, setHover] = useState(false);
  const [state, setState] = useState(newState);

  const n = ARRAY.length;
  const mid = Math.floor((state.lo + state.hi) / 2);

  useTicker(
    () => {
      setState((s) => {
        if (s.found) return newState();
        const m = Math.floor((s.lo + s.hi) / 2);
        if (ARRAY[m] === s.target) return { ...s, found: true };
        if (ARRAY[m] < s.target) return { ...s, lo: m + 1 };
        return { ...s, hi: m - 1 };
      });
    },
    900,
    !reduced && !hover
  );

  const spring = { type: 'spring', stiffness: 320, damping: 26 };

  return (
    <button
      type="button"
      onClick={() => setState(newState())}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className="block w-full text-left"
      aria-label="Binary search visualisation. Click to pick a new target."
    >
      <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400 mb-2">
        <span>
          target ={' '}
          <span className="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {state.target}
          </span>
        </span>
        <span className="tabular-nums">lo {state.lo} / hi {state.hi}</span>
      </div>

      <div className="relative flex gap-1">
        {ARRAY.map((v, i) => {
          const inRange = i >= state.lo && i <= state.hi;
          const isMid = i === mid;
          const isFound = state.found && i === mid;
          const cls = [
            CELL,
            'flex-1 min-w-0 transition-colors',
            isFound
              ? 'bg-emerald-500/80 border-emerald-500 text-white'
              : isMid
              ? 'bg-amber-400/80 border-amber-500 text-neutral-900'
              : inRange
              ? CELL_IDLE
              : CELL_IDLE + ' opacity-40',
          ].join(' ');
          return (
            <div key={i} className={cls}>{v}</div>
          );
        })}
      </div>

      <div className="relative h-5 mt-1 text-xs font-semibold leading-none">
        <motion.span
          className="absolute -translate-x-1/2 text-blue-600 dark:text-blue-400"
          animate={{ left: cellCenter(state.lo, n) }}
          transition={spring}
        >
          L
        </motion.span>
        <motion.span
          className="absolute -translate-x-1/2 text-blue-600 dark:text-blue-400"
          animate={{ left: cellCenter(state.hi, n) }}
          transition={spring}
        >
          R
        </motion.span>
      </div>
    </button>
  );
}
`;

const TWO_POINTERS = `'use client';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { CELL_IDLE, cellCenter, usePrefersReducedMotion, useTicker } from './shared';

const CELL = 'flex items-center justify-center h-9 rounded border text-sm tabular-nums font-medium select-none';
const ARRAY = [1, 3, 4, 6, 8, 10, 13, 17];

function newState() {
  const i = Math.floor(Math.random() * (ARRAY.length - 1));
  const j = i + 1 + Math.floor(Math.random() * (ARRAY.length - 1 - i));
  return { l: 0, r: ARRAY.length - 1, target: ARRAY[i] + ARRAY[j], found: false };
}

// Two pointers: L and R close in on a pair that sums to the target.
export default function TwoPointersViz() {
  const reduced = usePrefersReducedMotion();
  const [hover, setHover] = useState(false);
  const [state, setState] = useState(newState);

  const n = ARRAY.length;
  const sum = ARRAY[state.l] + ARRAY[state.r];

  useTicker(
    () => {
      setState((s) => {
        if (s.found || s.l >= s.r) return newState();
        const cur = ARRAY[s.l] + ARRAY[s.r];
        if (cur === s.target) return { ...s, found: true };
        if (cur < s.target) return { ...s, l: s.l + 1 };
        return { ...s, r: s.r - 1 };
      });
    },
    900,
    !reduced && !hover
  );

  const spring = { type: 'spring', stiffness: 320, damping: 26 };

  return (
    <button
      type="button"
      onClick={() => setState(newState())}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className="block w-full text-left"
      aria-label="Two pointers visualisation. Click for a new target."
    >
      <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400 mb-2">
        <span>
          target ={' '}
          <span className="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {state.target}
          </span>
        </span>
        <span className="tabular-nums">
          sum ={' '}
          <span className={state.found ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : ''}>
            {sum}
          </span>
        </span>
      </div>

      <div className="relative flex gap-1">
        {ARRAY.map((v, i) => {
          const active = i === state.l || i === state.r;
          const isFound = state.found && active;
          const cls = [
            CELL,
            'flex-1 min-w-0 transition-colors',
            isFound
              ? 'bg-emerald-500/80 border-emerald-500 text-white'
              : active
              ? 'bg-blue-500/80 border-blue-500 text-white'
              : CELL_IDLE,
          ].join(' ');
          return (
            <div key={i} className={cls}>{v}</div>
          );
        })}
      </div>

      <div className="relative h-5 mt-1 text-xs font-semibold leading-none">
        <motion.span
          className="absolute -translate-x-1/2 text-blue-600 dark:text-blue-400"
          animate={{ left: cellCenter(state.l, n) }}
          transition={spring}
        >
          L
        </motion.span>
        <motion.span
          className="absolute -translate-x-1/2 text-blue-600 dark:text-blue-400"
          animate={{ left: cellCenter(state.r, n) }}
          transition={spring}
        >
          R
        </motion.span>
      </div>
    </button>
  );
}
`;

const SLIDING_WINDOW = `'use client';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { CELL_IDLE, usePrefersReducedMotion, useTicker } from './shared';

const CELL = 'flex items-center justify-center h-9 rounded border text-sm tabular-nums font-medium select-none';
const ARRAY = [4, 2, 7, 1, 3, 6, 2, 5];
const SIZES = [2, 3, 4];

// Sliding window: a fixed-width window glides across, tracking its running sum.
export default function SlidingWindowViz() {
  const reduced = usePrefersReducedMotion();
  const [hover, setHover] = useState(false);
  const [k, setK] = useState(3);
  const [start, setStart] = useState(0);

  const n = ARRAY.length;
  const maxStart = n - k;
  const clampedStart = Math.min(start, maxStart);
  const sum = ARRAY.slice(clampedStart, clampedStart + k).reduce((a, b) => a + b, 0);

  useTicker(() => setStart((s) => (s >= maxStart ? 0 : s + 1)), 850, !reduced && !hover);

  const cycleSize = () => {
    const next = SIZES[(SIZES.indexOf(k) + 1) % SIZES.length];
    setK(next);
    setStart(0);
  };

  const spring = { type: 'spring', stiffness: 300, damping: 28 };

  return (
    <button
      type="button"
      onClick={cycleSize}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className="block w-full text-left"
      aria-label="Sliding window visualisation. Click to change the window size."
    >
      <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400 mb-2">
        <span>
          window k ={' '}
          <span className="font-semibold text-blue-600 dark:text-blue-400 tabular-nums">{k}</span>
        </span>
        <span className="tabular-nums">
          sum ={' '}
          <span className="font-semibold text-amber-600 dark:text-amber-400">{sum}</span>
        </span>
      </div>

      <div className="relative flex gap-1">
        <motion.div
          className="absolute top-0 bottom-0 rounded bg-amber-400/25 border border-amber-500 pointer-events-none"
          animate={{ left: (clampedStart / n) * 100 + '%', width: (k / n) * 100 + '%' }}
          transition={spring}
        />
        {ARRAY.map((v, i) => {
          const inWindow = i >= clampedStart && i < clampedStart + k;
          const cls = [
            CELL,
            'flex-1 min-w-0 transition-colors',
            inWindow
              ? 'bg-transparent border-amber-500 text-amber-700 dark:text-amber-300 font-semibold'
              : CELL_IDLE,
          ].join(' ');
          return (
            <div key={i} className={cls}>{v}</div>
          );
        })}
      </div>
    </button>
  );
}
`;

const PREFIX_SUMS = `'use client';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { CELL_IDLE, cellCenter, usePrefersReducedMotion, useTicker } from './shared';

const CELL = 'flex items-center justify-center h-9 rounded border text-sm tabular-nums font-medium select-none';
const ARRAY = [3, 1, 4, 1, 5, 9, 2];

function prefixUpTo(count) {
  const out = [];
  let running = 0;
  for (let i = 0; i < count; i++) {
    running += ARRAY[i];
    out.push(running);
  }
  return out;
}

// Prefix sums: the bottom row fills cell-by-cell as i sweeps across the array.
export default function PrefixSumViz() {
  const reduced = usePrefersReducedMotion();
  const [hover, setHover] = useState(false);
  const [filled, setFilled] = useState(0);

  const n = ARRAY.length;
  const prefix = prefixUpTo(filled);
  const cursor = filled < n ? filled : n - 1;

  useTicker(() => setFilled((f) => (f >= n ? 0 : f + 1)), 750, !reduced && !hover);

  const spring = { type: 'spring', stiffness: 320, damping: 26 };

  return (
    <button
      type="button"
      onClick={() => setFilled(0)}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className="block w-full text-left"
      aria-label="Prefix sums visualisation. Click to replay."
    >
      <div className="text-xs text-neutral-500 dark:text-neutral-400 mb-2">
        prefix[i] = prefix[i-1] + arr[i]
      </div>

      <div className="relative">
        <div className="flex gap-1">
          {ARRAY.map((v, i) => {
            const cls = [
              CELL,
              'flex-1 min-w-0 transition-colors',
              filled < n && i === cursor
                ? 'bg-amber-400/80 border-amber-500 text-neutral-900'
                : CELL_IDLE,
            ].join(' ');
            return (
              <div key={i} className={cls}>{v}</div>
            );
          })}
        </div>

        <div className="flex gap-1 mt-1">
          {ARRAY.map((_, i) => {
            const set = i < filled;
            const cls = [
              CELL,
              'flex-1 min-w-0 transition-colors',
              set
                ? 'bg-emerald-500/80 border-emerald-500 text-white'
                : 'border-dashed border-neutral-400/60 dark:border-neutral-500/60 text-transparent',
            ].join(' ');
            return (
              <div key={i} className={cls}>{set ? prefix[i] : 0}</div>
            );
          })}
        </div>

        {filled < n && (
          <motion.span
            className="absolute -bottom-4 -translate-x-1/2 text-xs font-semibold leading-none text-amber-600 dark:text-amber-400"
            animate={{ left: cellCenter(cursor, n) }}
            transition={spring}
          >
            i
          </motion.span>
        )}
      </div>

      <div className="h-4 mt-1" />
    </button>
  );
}
`;

export const VIZ_PRESETS: VizPreset[] = [
  { id: 'binary-search', label: 'Binary Search', code: BINARY_SEARCH },
  { id: 'two-pointers', label: 'Two Pointers', code: TWO_POINTERS },
  { id: 'sliding-window', label: 'Sliding Window', code: SLIDING_WINDOW },
  { id: 'prefix-sums', label: 'Prefix Sums', code: PREFIX_SUMS },
];
