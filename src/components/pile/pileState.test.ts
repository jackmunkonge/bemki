import { describe, expect, it } from 'vitest';
import { emptyPile, pileCards, pileCount, pileReducer, type PileAction, type PileState } from './pileState';

type C = { id: string };
const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
const run = (...actions: PileAction<C>[]) => actions.reduce<PileState<C>>(pileReducer, emptyPile);
const ids = (cards: C[], s: PileState<C>) => pileCards(cards, s).map((x) => x.id).join('');

describe('the pile', () => {
  it('drops an accepted card before and after the server catches up', () => {
    const s = run({ type: 'accept', id: 'a' });
    expect([ids([a, b, c], s), pileCount([a, b, c], 21, s)]).toEqual(['bc', 20]);
    expect([ids([b, c], s), pileCount([b, c], 20, s)]).toEqual(['bc', 20]);
  });

  it('puts an undone card back on top, whichever list the server has sent', () => {
    const s = run({ type: 'accept', id: 'a' }, { type: 'return', card: a });
    expect([ids([a, b, c], s), pileCount([a, b, c], 21, s)]).toEqual(['abc', 21]);
    expect([ids([b, c], s), pileCount([b, c], 20, s)]).toEqual(['abc', 21]);
  });

  it('can accept a card again after an undo', () => {
    const s = run({ type: 'accept', id: 'a' }, { type: 'return', card: a }, { type: 'accept', id: 'a' });
    expect([ids([b, c], s), pileCount([b, c], 20, s)]).toEqual(['bc', 20]);
  });

  it('skips to the back, in the order skipped', () => {
    const s = run({ type: 'skip', id: 'a' }, { type: 'skip', id: 'b' });
    expect([ids([a, b, c, d], s), pileCount([a, b, c, d], 4, s)]).toEqual(['cdab', 4]);
  });

  it('goes on from a picked card, in list order', () => {
    expect(ids([a, b, c, d], run({ type: 'skip', id: 'a' }, { type: 'from', ids: ['c', 'd'] }))).toBe('cdba');
    expect(ids([a, b, c, d], run({ type: 'from', ids: ['c', 'd'] }, { type: 'from', ids: ['b', 'c', 'd'] }, { type: 'accept', id: 'b' }))).toBe('cda');
    expect(ids([a, b, c], run({ type: 'from', ids: ['b', 'c'] }, { type: 'accept', id: 'b' }, { type: 'return', card: b }))).toBe('bca');
  });
});
