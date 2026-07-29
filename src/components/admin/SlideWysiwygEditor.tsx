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
} from 'lucide-react';
import type { Slide } from '@/lib/content';
import MarkdownPreview from '@/components/Markdown';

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
}: {
  slides: Slide[];
  onChange: (next: Slide[]) => void;
}) {
  const deck = ensureDeck(slides);
  const [index, setIndex] = useState(0);
  const safeIndex = Math.min(Math.max(index, 0), deck.length - 1);
  const rootRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const activeThumbRef = useRef<HTMLButtonElement>(null);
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
  HTMLButtonElement,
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
      <button
        ref={ref}
        type="button"
        onClick={onSelect}
        title={slideTitle(content, index)}
        aria-label={`Slide ${index + 1}`}
        aria-current={active ? 'true' : undefined}
        className={`relative block w-[7.5rem] h-[4.75rem] rounded-md border overflow-hidden text-left transition-colors ${
          active
            ? 'border-blue-500 ring-2 ring-blue-500/30'
            : 'border-neutral-300 dark:border-neutral-600 hover:border-neutral-400 dark:hover:border-neutral-500'
        } bg-zinc-100 dark:bg-neutral-900`}
      >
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
      </button>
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
  children,
}: {
  content: string;
  onChange: (md: string) => void;
  editorKey: number;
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

  const editor = useEditor(
    {
      immediatelyRender: false,
      shouldRerenderOnTransaction: true,
      extensions: [
        StarterKit.configure({
          codeBlock: false,
          horizontalRule: false,
          heading: { levels: [1, 2, 3] },
          code: {
            HTMLAttributes: { class: 'md-inline-code' },
          },
        }),
        CodeBlockLowlight.configure({
          lowlight,
          defaultLanguage: 'python',
          HTMLAttributes: {
            class: 'md-code-block not-prose',
          },
        }),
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
      </div>
      {children(editor)}
    </div>
  );
}
