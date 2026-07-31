'use client';

// Per-slide WYSIWYG authoring. One TipTap doc per slide; a horizontal filmstrip
// manages order/insert/delete. The stage is a scaled miniature of the Learn
// fullscreen deck (full-width prose + prose-xl) so wrap/overflow match presentation.

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  forwardRef,
  type ReactNode,
} from 'react';
import { useEditor, EditorContent, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from '@tiptap/markdown';
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import { common, createLowlight } from 'lowlight';
import python from 'highlight.js/lib/languages/python';
import {
  Bold,
  Italic,
  Heading1,
  Heading2,
  List,
  ListOrdered,
  Code2,
  Undo2,
  Redo2,
  ChevronLeft,
  ChevronRight,
  Plus,
  X,
  ChevronDown,
  Pencil,
  Trash2,
  AlignLeft,
  AlignCenter,
  AlignRight,
} from 'lucide-react';
import type { Slide, Visualisation } from '@/lib/content';
import MarkdownPreview from '@/components/Markdown';
import { Visualisation as VisualisationNode } from '@/components/admin/VisualisationNode';
import VisualisationModal, {
  type VisualisationEditing,
} from '@/components/admin/VisualisationModal';
import {
  AlignableHeading,
  AlignableParagraph,
  slideTextAlign,
} from '@/components/admin/alignableBlocks';
import { VizRegistryProvider } from '@/components/learn/visualisations/context';

const lowlight = createLowlight(common);
lowlight.register('python', python);
lowlight.register('py', python);

/**
 * Chrome subtracted from screen size to match Learn fullscreen SlideDeck.
 * Keep in sync with Modal.tsx + SlideDeck.tsx.
 *
 * Design surface = full screen width × (screen − header − footer).
 * Modal `p-6` lives *inside* that surface so L/R margins match Learn
 * (24px pad; content is full-bleed within that, same as SlideDeck).
 */
const LEARN_MODAL_HEADER_PX = 53;
const LEARN_BODY_PAD_Y_PX = 48; // p-6 top + bottom
const LEARN_DECK_FOOTER_PX = 80; // mt-6 + pt-4 + controls + border

function getLearnScrollViewport(): { width: number; height: number } {
  if (typeof window === 'undefined') {
    return { width: 1512, height: 820 };
  }
  const sw = window.screen.width;
  const sh = window.screen.height;
  return {
    // Full display width — same as the fullscreen modal.
    width: sw,
    // Scroll viewport height under header, body pad, and Learn's prev/next bar.
    height: Math.max(
      480,
      sh - LEARN_MODAL_HEADER_PX - LEARN_BODY_PAD_Y_PX - LEARN_DECK_FOOTER_PX
    ),
  };
}

const toolbarBtn =
  'inline-flex items-center justify-center p-1.5 rounded text-neutral-600 dark:text-neutral-300 hover:bg-neutral-300 dark:hover:bg-neutral-700 disabled:opacity-30 disabled:pointer-events-none';
const toolbarBtnActive =
  'bg-neutral-300 dark:bg-neutral-700 text-neutral-900 dark:text-neutral-100';

const EMPTY_SLIDE: Slide = { content: '' };

function ensureDeck(slides: Slide[]): Slide[] {
  return slides.length > 0 ? slides : [EMPTY_SLIDE];
}

function slideTitle(content: string, index: number): string {
  const line = content
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l.length > 0 && !l.startsWith('```'));
  if (!line) return `Slide ${index + 1}`;
  return line.replace(/^#{1,6}\s*/, '').replace(/[*_`]/g, '').slice(0, 48);
}

export default function SlideWysiwygEditor({
  slides,
  onChange,
  visualisations,
  onVisualisationsChange,
  onDeleteVisualisation,
}: {
  slides: Slide[];
  onChange: (next: Slide[]) => void;
  visualisations: Visualisation[];
  onVisualisationsChange: (fn: (draft: Visualisation[]) => void) => void;
  onDeleteVisualisation: (id: string) => void;
}) {
  const deck = ensureDeck(slides);
  const [index, setIndex] = useState(0);
  const safeIndex = Math.min(Math.max(index, 0), deck.length - 1);
  const rootRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const activeThumbRef = useRef<HTMLDivElement>(null);
  const slidesRef = useRef(slides);
  const indexRef = useRef(safeIndex);
  slidesRef.current = slides;
  indexRef.current = safeIndex;

  const [presentation, setPresentation] = useState(getLearnScrollViewport);
  const [scale, setScale] = useState(0);

  useEffect(() => {
    if (index > deck.length - 1) setIndex(Math.max(0, deck.length - 1));
  }, [deck.length, index]);

  useEffect(() => {
    activeThumbRef.current?.scrollIntoView({
      behavior: 'smooth',
      inline: 'nearest',
      block: 'nearest',
    });
  }, [safeIndex]);

  // Keep design size locked to this Mac's fullscreen Learn viewport.
  useEffect(() => {
    const sync = () => setPresentation(getLearnScrollViewport());
    sync();
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, []);

  // Fill the stage width (avoid side letterboxing that looks like extra margins).
  // Height follows from uniform scale so scroll-fit still matches Learn.
  useLayoutEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      if (w <= 0) return;
      const next = w / presentation.width;
      setScale(Number.isFinite(next) && next > 0 ? next : 1);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [presentation.width]);

  const commitDeck = useCallback(
    (next: Slide[], focusIndex?: number) => {
      onChange(next);
      if (focusIndex !== undefined) setIndex(focusIndex);
    },
    [onChange]
  );

  const updateCurrentContent = useCallback(
    (md: string) => {
      const current = ensureDeck(slidesRef.current);
      const i = indexRef.current;
      onChange(current.map((s, j) => (j === i ? { content: md } : s)));
    },
    [onChange]
  );

  const insertAt = useCallback(
    (at: number) => {
      const next = [...ensureDeck(slides)];
      next.splice(at, 0, { content: '' });
      commitDeck(next, at);
    },
    [commitDeck, slides]
  );

  const deleteAt = useCallback(
    (at: number) => {
      const current = ensureDeck(slides);
      if (current.length <= 1) {
        commitDeck([{ content: '' }], 0);
        return;
      }
      const next = current.filter((_, i) => i !== at);
      let focus = safeIndex;
      if (at < safeIndex) focus = safeIndex - 1;
      else if (at === safeIndex) focus = Math.min(safeIndex, next.length - 1);
      commitDeck(next, focus);
    },
    [commitDeck, safeIndex, slides]
  );

  const go = useCallback(
    (delta: number) => {
      setIndex((i) => Math.min(Math.max(i + delta, 0), deck.length - 1));
    },
    [deck.length]
  );

  const frameW = presentation.width * scale;
  const frameH = presentation.height * scale;
  const stageReady = scale > 0;

  return (
    <VizRegistryProvider visualisations={visualisations}>
    <div
      ref={rootRef}
      tabIndex={-1}
      className="flex flex-col rounded-md border border-neutral-400 dark:border-neutral-600 overflow-hidden outline-none"
    >
      {/* Filmstrip */}
      <div className="flex items-stretch gap-0 overflow-x-auto px-2 py-2 border-b border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 shrink-0">
        {deck.map((slide, i) => (
          <div key={i} className="flex items-stretch shrink-0">
            {i > 0 && <InsertGap onInsert={() => insertAt(i)} />}
            <FilmstripThumb
              ref={i === safeIndex ? activeThumbRef : undefined}
              index={i}
              content={slide.content}
              active={i === safeIndex}
              canDelete={deck.length > 1 || slide.content.trim().length > 0}
              onSelect={() => setIndex(i)}
              onDelete={() => deleteAt(i)}
            />
          </div>
        ))}
        <InsertGap onInsert={() => insertAt(deck.length)} emphasize />
      </div>

      <SlideToolbar
        content={deck[safeIndex]?.content ?? ''}
        onChange={updateCurrentContent}
        editorKey={safeIndex}
        visualisations={visualisations}
        onVisualisationsChange={onVisualisationsChange}
        onDeleteVisualisation={onDeleteVisualisation}
      >
        {(editor) => (
          <>
            <div
              ref={viewportRef}
              className="w-full overflow-hidden bg-zinc-100 dark:bg-neutral-900"
              style={{ height: stageReady ? frameH : '20rem' }}
            >
              {stageReady && (
                <div
                  className="relative overflow-hidden"
                  style={{ width: frameW, height: frameH }}
                >
                  <div
                    className="overflow-y-auto absolute top-0 left-0"
                    style={{
                      width: presentation.width,
                      height: presentation.height,
                      transform: `scale(${scale})`,
                      transformOrigin: 'top left',
                    }}
                  >
                    {/*
                      Match Learn: Modal body p-6, then full-width prose
                      (Markdown uses max-w-none which overrides max-w-4xl).
                    */}
                    <div className="min-h-full flex flex-col justify-center py-2 px-6">
                      {editor ? (
                        <EditorContent editor={editor} />
                      ) : (
                        <div className="w-full min-h-[12rem] animate-pulse rounded-md bg-neutral-200/60 dark:bg-neutral-800/60" />
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between px-4 py-3 border-t border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 shrink-0">
              <button
                type="button"
                onClick={() => go(-1)}
                disabled={safeIndex === 0}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-sm border rounded-md text-neutral-900 dark:text-neutral-100 border-neutral-400 dark:border-neutral-500 hover:bg-neutral-300 dark:hover:bg-neutral-700 disabled:opacity-40 disabled:pointer-events-none"
              >
                <ChevronLeft size={15} />
                Prev
              </button>
              <span className="text-sm tabular-nums text-neutral-500 dark:text-neutral-400">
                {safeIndex + 1} / {deck.length}
              </span>
              <button
                type="button"
                onClick={() => go(1)}
                disabled={safeIndex === deck.length - 1}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-sm border rounded-md text-neutral-900 dark:text-neutral-100 border-neutral-400 dark:border-neutral-500 hover:bg-neutral-300 dark:hover:bg-neutral-700 disabled:opacity-40 disabled:pointer-events-none"
              >
                Next
                <ChevronRight size={15} />
              </button>
            </div>
          </>
        )}
      </SlideToolbar>
    </div>
    </VizRegistryProvider>
  );
}

/* ----------------------------- Filmstrip bits ----------------------------- */

function InsertGap({
  onInsert,
  emphasize = false,
}: {
  onInsert: () => void;
  emphasize?: boolean;
}) {
  return (
    <div
      className={`group relative flex items-center justify-center shrink-0 ${
        emphasize ? 'w-8' : 'w-4'
      }`}
    >
      <button
        type="button"
        aria-label="Insert slide here"
        title="Insert slide"
        onClick={onInsert}
        className={`z-10 inline-flex items-center justify-center rounded-full border bg-white dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 border-neutral-400 dark:border-neutral-500 shadow-sm transition-opacity hover:bg-blue-500 hover:text-white hover:border-blue-500 ${
          emphasize
            ? 'opacity-70 w-6 h-6'
            : 'opacity-0 group-hover:opacity-100 w-5 h-5 absolute'
        }`}
      >
        <Plus size={12} />
      </button>
    </div>
  );
}

const FilmstripThumb = forwardRef<
  HTMLDivElement,
  {
    index: number;
    content: string;
    active: boolean;
    canDelete: boolean;
    onSelect: () => void;
    onDelete: () => void;
  }
>(function FilmstripThumb(
  { index, content, active, canDelete, onSelect, onDelete },
  ref
) {
  return (
    <div className="group/thumb relative shrink-0">
      {/*
        A div (not a button): the scaled preview can contain live visualisations
        which render their own <button>s, and a button-in-button is invalid HTML
        that breaks hydration. role/tabIndex keep it keyboard-operable.
      */}
      <div
        ref={ref}
        role="button"
        tabIndex={0}
        onClick={onSelect}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect();
          }
        }}
        title={slideTitle(content, index)}
        aria-label={`Slide ${index + 1}`}
        aria-current={active ? 'true' : undefined}
        className={`relative block w-[7.5rem] h-[4.75rem] rounded-md border overflow-hidden text-left cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
          active
            ? 'border-blue-500 ring-2 ring-blue-500/30'
            : 'border-neutral-300 dark:border-neutral-600 hover:border-neutral-400 dark:hover:border-neutral-500'
        } bg-zinc-100 dark:bg-neutral-900`}
      >
        {/* Non-interactive miniature: block pointer events so nested viz
            controls can't steal clicks from the thumbnail. */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none p-1.5">
          <div className="origin-top-left scale-[0.28] w-[357%] h-[357%]">
            {content.trim() ? (
              <MarkdownPreview className="prose-sm !max-w-none">
                {content}
              </MarkdownPreview>
            ) : (
              <p className="text-xs text-neutral-400 italic">Empty</p>
            )}
          </div>
        </div>
        <span className="absolute bottom-1 left-1.5 text-[10px] font-semibold tabular-nums text-neutral-500 dark:text-neutral-400 bg-zinc-100/90 dark:bg-neutral-900/90 px-1 rounded">
          {index + 1}
        </span>
      </div>
      {canDelete && (
        <button
          type="button"
          aria-label={`Delete slide ${index + 1}`}
          title="Delete slide"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          className="absolute -top-1.5 -right-1.5 z-10 inline-flex items-center justify-center w-5 h-5 rounded-full bg-neutral-800 text-white dark:bg-neutral-200 dark:text-neutral-900 opacity-0 group-hover/thumb:opacity-100 hover:bg-rose-500 hover:text-white dark:hover:bg-rose-500 dark:hover:text-white transition-opacity shadow"
        >
          <X size={11} strokeWidth={2.5} />
        </button>
      )}
    </div>
  );
});

/* -------------------------- Editor + format bar --------------------------- */

function SlideToolbar({
  content,
  onChange,
  editorKey,
  visualisations,
  onVisualisationsChange,
  onDeleteVisualisation,
  children,
}: {
  content: string;
  onChange: (md: string) => void;
  editorKey: number;
  visualisations: Visualisation[];
  onVisualisationsChange: (fn: (draft: Visualisation[]) => void) => void;
  onDeleteVisualisation: (id: string) => void;
  children: (editor: Editor | null) => ReactNode;
}) {
  const lastEmittedRef = useRef(content);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const prevKeyRef = useRef(editorKey);
  if (prevKeyRef.current !== editorKey) {
    prevKeyRef.current = editorKey;
    lastEmittedRef.current = content;
  }

  const [vizOpen, setVizOpen] = useState(false);
  const [editing, setEditing] = useState<VisualisationEditing | null>(null);

  const editor = useEditor(
    {
      immediatelyRender: false,
      shouldRerenderOnTransaction: true,
      extensions: [
        StarterKit.configure({
          codeBlock: false,
          horizontalRule: false,
          // Replaced by Alignable* so text-align survives markdown round-trips.
          heading: false,
          paragraph: false,
          code: {
            HTMLAttributes: { class: 'md-inline-code' },
          },
        }),
        AlignableParagraph,
        AlignableHeading,
        slideTextAlign,
        CodeBlockLowlight.configure({
          lowlight,
          defaultLanguage: 'python',
          HTMLAttributes: {
            class: 'md-code-block not-prose',
          },
        }),
        VisualisationNode,
        Markdown,
      ],
      content: content || '',
      contentType: 'markdown',
      editorProps: {
        attributes: {
          // Match Learn Markdown: max-w-none so prose doesn't shrink to 65ch /
          // max-w-4xl — content uses the modal body width (screen − p-6).
          class:
            'outline-none w-full max-w-none prose prose-neutral dark:prose-invert prose-lg sm:prose-xl prose-code:before:content-none prose-code:after:content-none focus:outline-none',
        },
      },
      onUpdate: ({ editor: ed }) => {
        const md = ed.getMarkdown();
        lastEmittedRef.current = md;
        onChangeRef.current(md);
      },
    },
    [editorKey]
  );

  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    if (content === lastEmittedRef.current) return;
    lastEmittedRef.current = content;
    editor?.commands?.setContent(content || '', { contentType: 'markdown' });
  }, [editor, content]);

  // Insert a reference to one of the week's visualisations. It renders live as
  // a card in the editor and in the deck.
  const insertViz = (viz: Visualisation) => {
    setVizOpen(false);
    if (!editor) return;
    editor
      .chain()
      .focus()
      .insertContent({
        type: 'visualisation',
        attrs: { refId: viz.id, label: viz.label, width: 100 },
      })
      .run();
  };

  const handleSaveViz = (viz: Visualisation) => {
    const mode = editing?.mode;
    onVisualisationsChange((draft) => {
      const i = draft.findIndex((v) => v.id === viz.id);
      if (i >= 0) draft[i] = viz;
      else draft.push(viz);
    });
    setEditing(null);
    // Auto-insert brand-new visualisations so the point is immediate.
    if (mode === 'create') insertViz(viz);
  };

  return (
    <div className="flex flex-col">
      <div className="flex flex-wrap items-center gap-0.5 px-2 py-1.5 border-b border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 shrink-0">
        <button
          type="button"
          aria-label="Undo"
          className={toolbarBtn}
          disabled={!editor?.can().undo()}
          onClick={() => editor?.chain().focus().undo().run()}
        >
          <Undo2 size={15} />
        </button>
        <button
          type="button"
          aria-label="Redo"
          className={toolbarBtn}
          disabled={!editor?.can().redo()}
          onClick={() => editor?.chain().focus().redo().run()}
        >
          <Redo2 size={15} />
        </button>
        <span className="w-px h-4 mx-1 bg-neutral-300 dark:bg-neutral-600" />
        <button
          type="button"
          aria-label="Heading 1"
          className={`${toolbarBtn} ${editor?.isActive('heading', { level: 1 }) ? toolbarBtnActive : ''}`}
          onClick={() =>
            editor?.chain().focus().toggleHeading({ level: 1 }).run()
          }
        >
          <Heading1 size={15} />
        </button>
        <button
          type="button"
          aria-label="Heading 2"
          className={`${toolbarBtn} ${editor?.isActive('heading', { level: 2 }) ? toolbarBtnActive : ''}`}
          onClick={() =>
            editor?.chain().focus().toggleHeading({ level: 2 }).run()
          }
        >
          <Heading2 size={15} />
        </button>
        <button
          type="button"
          aria-label="Bold"
          className={`${toolbarBtn} ${editor?.isActive('bold') ? toolbarBtnActive : ''}`}
          onClick={() => editor?.chain().focus().toggleBold().run()}
        >
          <Bold size={15} />
        </button>
        <button
          type="button"
          aria-label="Italic"
          className={`${toolbarBtn} ${editor?.isActive('italic') ? toolbarBtnActive : ''}`}
          onClick={() => editor?.chain().focus().toggleItalic().run()}
        >
          <Italic size={15} />
        </button>
        <button
          type="button"
          aria-label="Bullet list"
          className={`${toolbarBtn} ${editor?.isActive('bulletList') ? toolbarBtnActive : ''}`}
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
        >
          <List size={15} />
        </button>
        <button
          type="button"
          aria-label="Numbered list"
          className={`${toolbarBtn} ${editor?.isActive('orderedList') ? toolbarBtnActive : ''}`}
          onClick={() => editor?.chain().focus().toggleOrderedList().run()}
        >
          <ListOrdered size={15} />
        </button>
        <button
          type="button"
          aria-label="Code block"
          className={`${toolbarBtn} ${editor?.isActive('codeBlock') ? toolbarBtnActive : ''}`}
          onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
        >
          <Code2 size={15} />
        </button>
        <span className="w-px h-4 mx-1 bg-neutral-300 dark:bg-neutral-600" />
        <button
          type="button"
          aria-label="Align left"
          className={`${toolbarBtn} ${editor?.isActive({ textAlign: 'left' }) ? toolbarBtnActive : ''}`}
          onClick={() => editor?.chain().focus().setTextAlign('left').run()}
        >
          <AlignLeft size={15} />
        </button>
        <button
          type="button"
          aria-label="Align center"
          className={`${toolbarBtn} ${editor?.isActive({ textAlign: 'center' }) ? toolbarBtnActive : ''}`}
          onClick={() => editor?.chain().focus().setTextAlign('center').run()}
        >
          <AlignCenter size={15} />
        </button>
        <button
          type="button"
          aria-label="Align right"
          className={`${toolbarBtn} ${editor?.isActive({ textAlign: 'right' }) ? toolbarBtnActive : ''}`}
          onClick={() => editor?.chain().focus().setTextAlign('right').run()}
        >
          <AlignRight size={15} />
        </button>

        <span className="flex-1" />

        <div className="relative">
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={vizOpen}
            disabled={!editor}
            onClick={() => setVizOpen((o) => !o)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium text-neutral-700 dark:text-neutral-200 border border-neutral-400 dark:border-neutral-500 hover:bg-neutral-300 dark:hover:bg-neutral-700 disabled:opacity-30 disabled:pointer-events-none"
          >
            Insert visualisation
            <ChevronDown size={13} className="opacity-70" />
          </button>

          {vizOpen && (
            <>
              <button
                type="button"
                aria-label="Close menu"
                className="fixed inset-0 z-20 cursor-default"
                onClick={() => setVizOpen(false)}
              />
              <div
                role="menu"
                className="absolute right-0 top-full mt-1 z-30 w-72 rounded-md border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 shadow-lg py-1"
              >
                <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-neutral-400 dark:text-neutral-500">
                  This week&apos;s visualisations
                </p>
                {visualisations.length === 0 ? (
                  <p className="px-3 py-2 text-xs text-neutral-500 dark:text-neutral-400">
                    None yet — add one below.
                  </p>
                ) : (
                  visualisations.map((viz, i) => (
                    <div
                      key={viz.id}
                      className="group/vizrow flex items-center gap-1 pl-3 pr-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-700"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => insertViz(viz)}
                        title="Insert into slide"
                        className="flex-1 min-w-0 text-left py-1.5 text-sm text-neutral-800 dark:text-neutral-100"
                      >
                        <span className="block truncate">{viz.label}</span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Edit ${viz.label}`}
                        title="Edit"
                        onClick={() => {
                          setVizOpen(false);
                          setEditing({ mode: 'edit', index: i, viz });
                        }}
                        className="shrink-0 p-1.5 rounded text-neutral-500 dark:text-neutral-400 hover:bg-neutral-200 dark:hover:bg-neutral-600 hover:text-neutral-800 dark:hover:text-neutral-100"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${viz.label}`}
                        title="Delete (also removes it from all slides)"
                        onClick={() => {
                          if (
                            window.confirm(
                              `Delete "${viz.label}"? It will also be removed from any slides that use it.`
                            )
                          ) {
                            onDeleteVisualisation(viz.id);
                          }
                        }}
                        className="shrink-0 p-1.5 rounded text-neutral-500 dark:text-neutral-400 hover:bg-rose-100 dark:hover:bg-rose-900/40 hover:text-rose-600 dark:hover:text-rose-400"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))
                )}
                <div className="mt-1 pt-1 border-t border-neutral-200 dark:border-neutral-700">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setVizOpen(false);
                      setEditing({ mode: 'create' });
                    }}
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-sm font-medium text-blue-600 dark:text-blue-400 hover:bg-neutral-100 dark:hover:bg-neutral-700"
                  >
                    <Plus size={14} />
                    Add visualisation…
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
      {children(editor)}

      {editing && (
        <VisualisationModal
          editing={editing}
          existingIds={visualisations.map((v) => v.id)}
          onClose={() => setEditing(null)}
          onSave={handleSaveViz}
        />
      )}
    </div>
  );
}
