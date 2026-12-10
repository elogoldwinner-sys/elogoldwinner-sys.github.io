import type { ContentItem } from '../types';

/**
 * Default for "the picture alone is the question": a definition that names a thing
 * ("a white powder made from wheat", "a room where you cook") means the word is a
 * concrete noun whose picture is unambiguous. Fill-in-the-blank sentences and
 * opposite/abstract definitions keep the text under the picture.
 * Teachers can override per item (ContentItem.pictureOnly).
 */
export function pictureOnlyDefault(item: ContentItem): boolean {
  const c = (item.clue ?? '').trim().toLowerCase();
  if (!c || c.includes('___') || /opposite of/.test(c)) return false;
  return /^(a|an|the)\s+\w/.test(c);
}

/** True when this item's question should show the picture only (no text). Needs an image. */
export function pictureOnly(item: ContentItem): boolean {
  return !!item.imageUrl && (item.pictureOnly ?? pictureOnlyDefault(item));
}
