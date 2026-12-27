/**
 * What the pile knows on top of the cards the server sent: which ones the
 * person already accepted, which came back by undo, and the order they gave.
 * The server's list catches up on the next render, before or after an undo.
 */
export type PileState<C> = {
  accepted: string[];
  returned: C[];
  /** Lower goes first; a card not listed is 0. */
  rank: Record<string, number>;
  moves: number;
};

export type PileAction<C> = { type: 'accept' | 'skip'; id: string } | { type: 'from'; ids: string[] } | { type: 'return'; card: C };

export const emptyPile = { accepted: [], returned: [], rank: {}, moves: 0 };

export function pileReducer<C extends { id: string }>(s: PileState<C>, a: PileAction<C>): PileState<C> {
  const moves = s.moves + 1;
  switch (a.type) {
    case 'accept':
      return { ...s, moves, accepted: [...s.accepted.filter((id) => id !== a.id), a.id], returned: s.returned.filter((c) => c.id !== a.id) };
    case 'return':
      return {
        moves,
        accepted: s.accepted.filter((id) => id !== a.card.id),
        returned: [a.card, ...s.returned.filter((c) => c.id !== a.card.id)],
        rank: { ...s.rank, [a.card.id]: -moves },
      };
    case 'skip':
      return { ...s, moves, rank: { ...s.rank, [a.id]: moves } };
    // A picked row and everything after it in the list go on top, in that order.
    case 'from':
      return { ...s, moves, rank: { ...s.rank, ...Object.fromEntries(a.ids.map((id, i) => [id, -moves - 1 + (i + 1) / (a.ids.length + 1)])) } };
  }
}

/** The pile, top card first. */
export function pileCards<C extends { id: string }>(cards: C[], s: PileState<C>): C[] {
  const known = new Set(cards.map((c) => c.id));
  const all = [...s.returned.filter((c) => !known.has(c.id)), ...cards.filter((c) => !s.accepted.includes(c.id))];
  return all.map((c, i) => ({ c, i, r: s.rank[c.id] ?? 0 })).sort((a, b) => a.r - b.r || a.i - b.i).map((x) => x.c);
}

/** How many cards wait: the server's total, corrected for what it hasn't caught up with. */
export function pileCount<C extends { id: string }>(cards: C[], total: number, s: PileState<C>) {
  const known = new Set(cards.map((c) => c.id));
  return total - s.accepted.filter((id) => known.has(id)).length + s.returned.filter((c) => !known.has(c.id)).length;
}
