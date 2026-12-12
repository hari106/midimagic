/** True when a keyboard event comes from one of the given element types (e.g. a text field). */
export function isFromElement(e: KeyboardEvent, tags: string[], includeContentEditable = false): boolean {
  const t = e.target as HTMLElement | null;
  if (!t) return false;
  return tags.includes(t.tagName) || (includeContentEditable && t.isContentEditable);
}
