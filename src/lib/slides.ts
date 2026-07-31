// Helpers for joining/splitting slide markdown with `---` (legacy deck text).
// The admin filmstrip edits Slide[] directly; these remain for any text round-trip.

import type { Slide } from '@/lib/content';

export const SLIDE_DIVIDER = /\n[ \t]*---[ \t]*\n/;

export function slidesToText(slides: Slide[]): string {
  return slides.map((s) => s.content).join('\n---\n');
}

export function textToSlides(text: string): Slide[] {
  return text.split(SLIDE_DIVIDER).map((content) => ({ content }));
}

/** True if the slide has an H1 (`# …`, not `##`). */
export function slideHasH1(content: string): boolean {
  return content.split('\n').some((line) => /^#\s+/.test(line.trim()));
}

/**
 * Index of the second slide that opens with / contains an H1 — used as the
 * default Topic 2 jump target. Returns null if fewer than two H1 slides exist.
 */
export function findSecondH1SlideIndex(slides: Slide[]): number | null {
  let seen = 0;
  for (let i = 0; i < slides.length; i++) {
    if (!slideHasH1(slides[i].content)) continue;
    seen += 1;
    if (seen === 2) return i;
  }
  return null;
}

/**
 * Parse a ```viz fence body. Bodies are normally `id` or `id 75` (width %).
 * Anything else is treated as a legacy inline source string (width unused).
 */
export function parseVizFenceBody(body: string): {
  id: string;
  width: number;
  isRef: boolean;
} {
  const trimmed = body.trim();
  const m = /^([a-z0-9-]+)(?:\s+(\d{1,3}))?$/i.exec(trimmed);
  if (m) {
    const width = m[2]
      ? Math.min(100, Math.max(15, Number.parseInt(m[2], 10)))
      : 100;
    return { id: m[1], width, isRef: true };
  }
  return { id: trimmed, width: 100, isRef: false };
}

/** Serialise a viz fence body from id + optional width percent. */
export function formatVizFenceBody(id: string, width = 100): string {
  const w = Math.min(100, Math.max(15, Math.round(width)));
  return w === 100 ? id : `${id} ${w}`;
}

/**
 * Remove any ```viz fences referencing `id` from a slide's markdown. Used when
 * a visualisation is deleted so no slide is left pointing at a dead reference.
 */
export function removeVisualisationRef(content: string, id: string): string {
  const fence = /```viz[^\S\n]*\n([\s\S]*?)\n```/g;
  const stripped = content.replace(fence, (match, body: string) => {
    const { id: refId, isRef } = parseVizFenceBody(body);
    return isRef && refId === id ? '' : match;
  });
  return stripped.replace(/\n{3,}/g, '\n\n').replace(/^\n+|\n+$/g, '');
}

/**
 * Flatten a deck into plain text with explicit slide markers — handy for
 * pasting into an AI chat. Empty trailing slides are omitted.
 */
export function slidesToAgentText(slides: Slide[]): string {
  const parts = slides
    .map((s) => s.content.trim())
    .filter((content) => content.length > 0);
  if (parts.length === 0) return '';
  return parts
    .map((content, i) => `--- Slide ${i + 1} of ${parts.length} ---\n\n${content}`)
    .join('\n\n');
}
