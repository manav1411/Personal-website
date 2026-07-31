// Paragraph / heading extensions that round-trip text-align through markdown.
// Left-aligned content stays pure markdown; center/right emit HTML so TipTap
// (via its HTML token path) and the Learn renderer (rehype-raw) both preserve
// alignment including inline marks.

import { generateHTML, type JSONContent } from '@tiptap/core';
import Paragraph from '@tiptap/extension-paragraph';
import Heading from '@tiptap/extension-heading';
import StarterKit from '@tiptap/starter-kit';
import TextAlign from '@tiptap/extension-text-align';

const EMPTY_PARAGRAPH_MARKDOWN = '&nbsp;';

/** Minimal extension set for serialising a single aligned block to HTML. */
const HTML_EXTENSIONS = [
  StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
  TextAlign.configure({
    types: ['heading', 'paragraph'],
    alignments: ['left', 'center', 'right'],
    defaultAlignment: 'left',
  }),
];

function needsAlignHtml(attrs?: Record<string, unknown> | null): boolean {
  const align = attrs?.textAlign;
  return typeof align === 'string' && align !== 'left';
}

function toAlignedHtml(node: JSONContent): string {
  return generateHTML({ type: 'doc', content: [node] }, HTML_EXTENSIONS).trim();
}

export const AlignableParagraph = Paragraph.extend({
  renderMarkdown: (node, h, ctx) => {
    if (!node) return '';

    const content = Array.isArray(node.content) ? node.content : [];

    if (content.length === 0) {
      const previousContent = Array.isArray(ctx?.previousNode?.content)
        ? ctx.previousNode.content
        : [];
      const previousNodeIsEmptyParagraph =
        ctx?.previousNode?.type === 'paragraph' && previousContent.length === 0;
      return previousNodeIsEmptyParagraph ? EMPTY_PARAGRAPH_MARKDOWN : '';
    }

    if (needsAlignHtml(node.attrs)) {
      return toAlignedHtml(node);
    }

    return h.renderChildren(content);
  },
});

export const AlignableHeading = Heading.extend({
  addOptions() {
    return {
      HTMLAttributes: {},
      levels: [1, 2, 3],
    };
  },

  renderMarkdown: (node, h) => {
    if (!node?.content) return '';

    if (needsAlignHtml(node.attrs)) {
      return toAlignedHtml(node);
    }

    const level = node.attrs?.level ? parseInt(String(node.attrs.level), 10) : 1;
    return `${'#'.repeat(level)} ${h.renderChildren(node.content)}`;
  },
});

export const slideTextAlign = TextAlign.configure({
  types: ['heading', 'paragraph'],
  alignments: ['left', 'center', 'right'],
  defaultAlignment: 'left',
});
