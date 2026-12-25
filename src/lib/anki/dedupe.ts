// Finding and merging duplicate cards. Two cards are duplicates when they are in
// the same course and their fronts match once case, spacing, punctuation at the
// ends and cloze markup are set aside. Accents count: "avó" and "avô" differ.

export function dedupeKey(front: string): string {
  return front
    .replace(/\{\{c\d+::(.*?)(::.*?)?\}\}/g, '$1')
    .normalize('NFC')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[\s.,;:!?¡¿"“”'‘’()-]+|[\s.,;:!?¡¿"“”'‘’()-]+$/g, '');
}

/** Groups of two or more card IDs whose course and front match. */
export function duplicateGroups<T extends { id: string; courseId: string; front: string }>(cards: T[]): string[][] {
  const groups = new Map<string, string[]>();
  for (const c of cards) {
    const key = `${c.courseId}\u0000${dedupeKey(c.front)}`;
    if (!dedupeKey(c.front)) continue;
    groups.set(key, [...(groups.get(key) ?? []), c.id]);
  }
  return [...groups.values()].filter((g) => g.length > 1);
}

/** Joins text from merged cards, keeping each distinct line once, in order. */
export function mergeText(...parts: string[]): string {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of parts) {
    for (const line of part.split(/\r?\n/)) {
      const t = line.trim();
      if (!t || seen.has(t.toLowerCase())) continue;
      seen.add(t.toLowerCase());
      out.push(t);
    }
  }
  return out.join('\n');
}

/** Which card survives a merge: one already in Anki first (its GUID is there), then the oldest. */
export function mergeSurvivor<T extends { id: string; status: string; createdAt: Date }>(cards: T[]): T {
  return [...cards].sort((a, b) => {
    const ae = a.status === 'exported' ? 0 : 1;
    const be = b.status === 'exported' ? 0 : 1;
    return ae - be || a.createdAt.getTime() - b.createdAt.getTime();
  })[0];
}
