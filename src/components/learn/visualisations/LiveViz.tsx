'use client';

// Renders a slide's ```viz code block as a live component. The pasted source is
// authored in the /admin editor (trusted, single-author site), TypeScript/JSX
// compiled in the browser with @babel/standalone, then evaluated against a
// small module shim that only exposes React, framer-motion, and the shared viz
// helpers. Compilation is cached by source string, and an error boundary keeps
// a bad paste from taking down the whole slide deck.

import * as React from 'react';
import { Component, useEffect, useState, type ReactNode } from 'react';
import * as JsxRuntime from 'react/jsx-runtime';
import * as FramerMotion from 'framer-motion';
import * as Shared from './shared';

type BabelStandalone = typeof import('@babel/standalone');

let babelPromise: Promise<BabelStandalone> | null = null;
function loadBabel(): Promise<BabelStandalone> {
  if (!babelPromise) babelPromise = import('@babel/standalone');
  return babelPromise;
}

// Compiled-component cache keyed by exact source, so re-mounting a slide (or the
// admin filmstrip) never re-compiles the same code.
const compiledCache = new Map<string, React.ComponentType>();

/** Module resolver for evaluated viz code. Only these specifiers are allowed. */
function resolveModule(spec: string): unknown {
  if (spec === 'react') return React;
  if (spec === 'react/jsx-runtime' || spec === 'react/jsx-dev-runtime') {
    return JsxRuntime;
  }
  if (spec === 'framer-motion' || spec === 'motion/react') return FramerMotion;
  // Any relative import ending in "shared" maps to the shared viz helpers.
  if (/(^|\/)shared$/.test(spec)) return Shared;
  throw new Error(`Import "${spec}" is not available inside a visualisation.`);
}

function compile(babel: BabelStandalone, source: string): React.ComponentType {
  const result = babel.transform(source, {
    filename: 'visualisation.tsx',
    presets: [
      ['env', { modules: 'commonjs', targets: { esmodules: false } }],
      ['react', { runtime: 'automatic', development: false }],
      ['typescript', { isTSX: true, allExtensions: true }],
    ],
  });

  const code = result?.code;
  if (!code) throw new Error('Visualisation produced no output.');

  const moduleObj: { exports: Record<string, unknown> } = { exports: {} };
  const factory = new Function('require', 'module', 'exports', code);
  factory(resolveModule, moduleObj, moduleObj.exports);

  const exported =
    (moduleObj.exports.default as React.ComponentType | undefined) ??
    (typeof moduleObj.exports === 'function'
      ? (moduleObj.exports as unknown as React.ComponentType)
      : undefined);

  if (typeof exported !== 'function') {
    throw new Error('Visualisation must `export default` a React component.');
  }
  return exported;
}

class VizErrorBoundary extends Component<
  { children: ReactNode; onError: (message: string) => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error) {
    this.props.onError(error.message);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function VizError({ message }: { message: string }) {
  return (
    <div className="rounded-md border border-rose-400/70 dark:border-rose-500/60 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">
      <p className="font-semibold mb-1">Visualisation error</p>
      <pre className="whitespace-pre-wrap break-words font-mono text-[11px] leading-snug">
        {message}
      </pre>
    </div>
  );
}

export default function LiveViz({ code }: { code: string }) {
  const source = code.trim();
  const [Comp, setComp] = useState<React.ComponentType | null>(
    () => compiledCache.get(source) ?? null
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setError(null);

    const cached = compiledCache.get(source);
    if (cached) {
      setComp(() => cached);
      return;
    }
    setComp(null);

    loadBabel()
      .then((babel) => {
        if (cancelled) return;
        const compiled = compile(babel, source);
        compiledCache.set(source, compiled);
        setComp(() => compiled);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      });

    return () => {
      cancelled = true;
    };
  }, [source]);

  // Fill the parent width — the slide / editor node owns sizing (and resize).
  return (
    <div className="not-prose w-full">
      {error ? (
        <VizError message={error} />
      ) : Comp ? (
        <VizErrorBoundary onError={setError}>
          <Comp />
        </VizErrorBoundary>
      ) : (
        <div className="h-16 w-full rounded-md bg-neutral-200/60 dark:bg-neutral-800/60 animate-pulse" />
      )}
    </div>
  );
}
