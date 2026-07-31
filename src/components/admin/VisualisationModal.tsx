'use client';

// Split-view authoring modal for a single visualisation: code on the left, a
// live preview (compiled by LiveViz, exactly as learners see it) on the right.
// Used from the slide editor's "Insert visualisation" menu.

import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { Visualisation } from '@/lib/content';
import LiveViz from '@/components/learn/visualisations/LiveViz';
import { VIZ_PRESETS, BLANK_VIZ } from '@/components/learn/visualisations/presets';

const inputClass =
  'w-full px-2.5 py-1.5 text-sm rounded-md border border-neutral-400 dark:border-neutral-600 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-blue-500';

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export function uniqueId(base: string, taken: Set<string>): string {
  const root = base || 'viz';
  if (!taken.has(root)) return root;
  let n = 2;
  while (taken.has(`${root}-${n}`)) n++;
  return `${root}-${n}`;
}

export type VisualisationEditing =
  | { mode: 'create' }
  | { mode: 'edit'; index: number; viz: Visualisation };

export default function VisualisationModal({
  editing,
  existingIds,
  onClose,
  onSave,
}: {
  editing: VisualisationEditing;
  existingIds: string[];
  onClose: () => void;
  onSave: (viz: Visualisation) => void;
}) {
  const isEdit = editing.mode === 'edit';
  const [label, setLabel] = useState(isEdit ? editing.viz.label : '');
  const [code, setCode] = useState(isEdit ? editing.viz.code : BLANK_VIZ);

  // Debounced copy so the preview doesn't recompile on every keystroke.
  const [previewCode, setPreviewCode] = useState(code);
  useEffect(() => {
    const t = setTimeout(() => setPreviewCode(code), 400);
    return () => clearTimeout(t);
  }, [code]);

  const labelRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    labelRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const canSave = label.trim().length > 0 && code.trim().length > 0;

  const handleSave = () => {
    if (!canSave) return;
    if (isEdit) {
      onSave({ ...editing.viz, label: label.trim(), code });
      return;
    }
    const id = uniqueId(slugify(label), new Set(existingIds));
    onSave({ id, label: label.trim(), code });
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isEdit ? 'Edit visualisation' : 'New visualisation'}
    >
      <div className="flex flex-col w-full max-w-6xl h-[85vh] rounded-lg border border-neutral-400 dark:border-neutral-600 bg-zinc-100 dark:bg-neutral-900 shadow-xl">
        {/* Header */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-neutral-300 dark:border-neutral-700 shrink-0">
          <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
            {isEdit ? 'Edit visualisation' : 'New visualisation'}
          </h3>
          <div className="ml-auto flex items-center gap-2">
            {!isEdit && (
              <select
                aria-label="Load a preset"
                defaultValue=""
                onChange={(e) => {
                  const preset = VIZ_PRESETS.find((p) => p.id === e.target.value);
                  if (preset) {
                    setCode(preset.code);
                    if (!label.trim()) setLabel(preset.label);
                  } else if (e.target.value === 'blank') {
                    setCode(BLANK_VIZ);
                  }
                  e.target.value = '';
                }}
                className="px-2 py-1 text-xs rounded border border-neutral-400 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200"
              >
                <option value="" disabled>
                  Load preset…
                </option>
                {VIZ_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
                <option value="blank">Blank template</option>
              </select>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="inline-flex items-center justify-center p-1.5 rounded-md text-neutral-500 dark:text-neutral-400 hover:bg-neutral-300 dark:hover:bg-neutral-700"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Split body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 gap-0 divide-y lg:divide-y-0 lg:divide-x divide-neutral-300 dark:divide-neutral-700">
          {/* Code (left) */}
          <div className="flex flex-col min-h-0 p-4 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400 mb-1">
                Label
              </label>
              <input
                ref={labelRef}
                className={inputClass}
                placeholder="e.g. Binary Search"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
              />
            </div>
            <div className="flex flex-col min-h-0 flex-1">
              <label className="block text-xs font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400 mb-1">
                Code (default-export a React component)
              </label>
              <textarea
                spellCheck={false}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="flex-1 min-h-0 w-full resize-none rounded-md border border-neutral-400 dark:border-neutral-600 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 font-mono text-xs leading-relaxed p-3 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          {/* Preview (right) */}
          <div className="flex flex-col min-h-0 p-4">
            <span className="block text-xs font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400 mb-1">
              Live preview
            </span>
            <div className="flex-1 min-h-0 overflow-auto rounded-md border border-neutral-300 dark:border-neutral-700 bg-zinc-100 dark:bg-neutral-900 p-4">
              <div className="prose prose-neutral dark:prose-invert max-w-none">
                <LiveViz key={previewCode} code={previewCode} />
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-neutral-300 dark:border-neutral-700 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm border rounded-md text-neutral-800 dark:text-neutral-200 border-neutral-400 dark:border-neutral-600 hover:bg-neutral-300 dark:hover:bg-neutral-700"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={!canSave}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm border rounded-md bg-blue-500 text-white border-blue-500 hover:bg-blue-600 disabled:opacity-40 disabled:pointer-events-none"
          >
            {isEdit ? 'Save changes' : 'Add visualisation'}
          </button>
        </div>
      </div>
    </div>
  );
}
