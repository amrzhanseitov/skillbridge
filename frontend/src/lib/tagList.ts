export interface ListLimits {
  readonly max: number;
  readonly maxLength: number;
}

export type AddItemResult =
  | { readonly ok: true; readonly items: readonly string[] }
  | { readonly ok: false; readonly reason: 'empty' | 'too-long' | 'limit' }
  | { readonly ok: false; readonly reason: 'duplicate'; readonly existing: string };

/** Trims and collapses inner whitespace: "  React   Native " → "React Native". */
export function normalizeEntry(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

/**
 * Adds one entry to a tag-like list (skills, deliverables): normalised, unique ignoring case,
 * length- and count-limited. Never mutates `items`.
 */
export function addUniqueItem(items: readonly string[], raw: string, limits: ListLimits): AddItemResult {
  const entry = normalizeEntry(raw);
  if (!entry) return { ok: false, reason: 'empty' };
  if (entry.length > limits.maxLength) return { ok: false, reason: 'too-long' };
  const existing = items.find((item) => item.toLowerCase() === entry.toLowerCase());
  if (existing) return { ok: false, reason: 'duplicate', existing };
  if (items.length >= limits.max) return { ok: false, reason: 'limit' };
  return { ok: true, items: [...items, entry] };
}
