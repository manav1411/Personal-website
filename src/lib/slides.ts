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
