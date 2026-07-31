'use client';

// A Tiptap block node representing a reference to one of the week's
// visualisations. In the editor it renders as a distinct card (clearly not a
// code block); in stored markdown it serialises to a ```viz fence whose body is
// the visualisation id (optionally with a width %), which parses back into this
// node. The public deck renders the same fence live (VizRef).

import { useCallback, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { Node, type JSONContent } from '@tiptap/core';
import {
  ReactNodeViewRenderer,
  NodeViewWrapper,
  type NodeViewProps,
} from '@tiptap/react';
import LiveViz from '@/components/learn/visualisations/LiveViz';
import { useVizRegistry } from '@/components/learn/visualisations/context';
import { formatVizFenceBody, parseVizFenceBody } from '@/lib/slides';

function clampWidth(n: number): number {
  return Math.min(100, Math.max(15, Math.round(n)));
}

function VisualisationCard({
  node,
  selected,
  updateAttributes,
  editor,
}: NodeViewProps) {
  const refId = (node.attrs.refId as string) || '';
  const width = clampWidth(Number(node.attrs.width) || 100);
  const registry = useVizRegistry();
  const viz = registry[refId];
  const code = viz?.code;
  const boxRef = useRef<HTMLDivElement>(null);
  const editable = editor?.isEditable ?? false;

  const startResize = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      // NodeViewWrapper is the percentage-width shell; its parent is the full
      // prose column — measure that so drag deltas map to % of slide width.
      const shell = boxRef.current?.parentElement;
      const column = shell?.parentElement;
      if (!column) return;

      const columnW = column.getBoundingClientRect().width || 1;
      const startX = e.clientX;
      const startWidth = width;
      const target = e.currentTarget;
      target.setPointerCapture(e.pointerId);

      const onMove = (ev: PointerEvent) => {
        const dx = ev.clientX - startX;
        updateAttributes({
          width: clampWidth(startWidth + (dx / columnW) * 100),
        });
      };
      const onUp = (ev: PointerEvent) => {
        target.releasePointerCapture(ev.pointerId);
        target.removeEventListener('pointermove', onMove);
        target.removeEventListener('pointerup', onUp);
        target.removeEventListener('pointercancel', onUp);
      };
      target.addEventListener('pointermove', onMove);
      target.addEventListener('pointerup', onUp);
      target.addEventListener('pointercancel', onUp);
    },
    [updateAttributes, width]
  );

  return (
    <NodeViewWrapper
      className="not-prose my-4 mx-auto"
      data-viz-ref={refId}
      style={{ width: `${width}%` }}
    >
      {/*
        Size the block to the chosen width and let the visualisation fill it
        (presets use w-full / flex-1). Resize handles appear when selected.
      */}
      <div
        ref={boxRef}
        contentEditable={false}
        className={`relative w-full rounded-md transition-shadow ${
          selected ? 'ring-2 ring-blue-500/40' : ''
        }`}
      >
        {code ? (
          <LiveViz code={code} />
        ) : (
          <p className="text-xs text-amber-600 dark:text-amber-400">
            Visualisation <span className="font-mono">{refId}</span> not found in
            this week.
          </p>
        )}

        {selected && editable && (
          <>
            <div
              role="presentation"
              aria-hidden
              title="Drag to resize"
              onPointerDown={startResize}
              className="absolute top-1/2 -right-1.5 z-10 h-8 w-3 -translate-y-1/2 cursor-ew-resize rounded-sm border border-blue-500 bg-white dark:bg-neutral-800 shadow"
            />
            <div
              role="presentation"
              aria-hidden
              title="Drag to resize"
              onPointerDown={startResize}
              className="absolute -bottom-1.5 -right-1.5 z-10 h-3.5 w-3.5 cursor-nwse-resize rounded-sm border border-blue-500 bg-white dark:bg-neutral-800 shadow"
            />
          </>
        )}
      </div>
    </NodeViewWrapper>
  );
}

// @tiptap/markdown augments node config with markdownTokenName/parseMarkdown/
// renderMarkdown, which the installed core types don't declare on NodeConfig,
// so the config object is built loosely and cast on create.
const config = {
  name: 'visualisation',
  group: 'block',
  atom: true,
  selectable: true,
  draggable: true,
  // Claim the code token before the code-block handler so ```viz fences become
  // this node; other languages fall through (parseMarkdown returns undefined).
  priority: 1000,

  addAttributes() {
    return {
      refId: { default: '' },
      label: { default: '' },
      width: {
        default: 100,
        parseHTML: (el: HTMLElement) => {
          const raw = el.getAttribute('data-width');
          const n = raw ? Number.parseInt(raw, 10) : 100;
          return Number.isFinite(n) ? clampWidth(n) : 100;
        },
        renderHTML: (attrs: Record<string, unknown>) => {
          const w = clampWidth(Number(attrs.width) || 100);
          return w === 100 ? {} : { 'data-width': String(w) };
        },
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-visualisation]' }];
  },

  renderHTML({ HTMLAttributes }: { HTMLAttributes: Record<string, unknown> }) {
    const refId = (HTMLAttributes.refId as string) || '';
    const width = clampWidth(Number(HTMLAttributes.width) || 100);
    return [
      'div',
      {
        'data-visualisation': refId,
        ...(width !== 100 ? { 'data-width': String(width) } : {}),
      },
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(VisualisationCard);
  },

  markdownTokenName: 'code',
  parseMarkdown(token: { lang?: string; text?: string }) {
    if (token?.lang !== 'viz') return undefined;
    const parsed = parseVizFenceBody(token.text || '');
    return {
      type: 'visualisation',
      attrs: { refId: parsed.id, label: '', width: parsed.width },
    };
  },
  renderMarkdown(node: JSONContent) {
    const refId = (node.attrs?.refId as string) || '';
    const width = clampWidth(Number(node.attrs?.width) || 100);
    return '```viz\n' + formatVizFenceBody(refId, width) + '\n```';
  },
};

export const Visualisation = Node.create(
  config as unknown as Parameters<typeof Node.create>[0]
);
