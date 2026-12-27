'use client';
import { useCallback, useRef, useState } from 'react';
import { toast } from '@/components/toast';
import { useI18n } from '@/lib/i18n/client';
import { SPRING_MS } from '@/lib/motion';
import { emptyPile, pileCards, pileCount, pileReducer, type PileState } from './pileState';

export type PileExit = { id: string; how: 'accept' | 'skip' };

/**
 * A pile of cards to accept or skip, one at a time. Accepting saves straight
 * away and offers Undo; skipping moves the card to the back and saves nothing.
 * The screen changes at once and goes back if the save fails.
 */
export function usePile<C extends { id: string }>({
  cards,
  total,
  accept,
  undo,
  acceptedMessage,
}: {
  cards: C[];
  /** All cards waiting, which can be more than were loaded. */
  total: number;
  /** Resolves to a message when the card can't be accepted. */
  accept: (card: C) => Promise<string | void>;
  /** Resolves to a message when it is too late to undo. */
  undo: (card: C) => Promise<string | void>;
  acceptedMessage: (card: C) => string;
}) {
  const { t } = useI18n();
  const [state, setState] = useState<PileState<C>>(emptyPile);
  const [exits, setExits] = useState<(PileExit & { card: C })[]>([]);
  const [entering, setEntering] = useState<string | null>(null);
  const last = useRef<C | null>(null);
  const saving = useRef(new Map<string, Promise<unknown>>());

  const pile = pileCards(cards, state);
  const top = pile[0] as C | undefined;

  const leave = useCallback((card: C, how: PileExit['how']) => {
    setExits((x) => [...x.filter((e) => e.id !== card.id), { id: card.id, how, card }]);
    setTimeout(() => setExits((x) => x.filter((e) => e.id !== card.id)), SPRING_MS);
  }, []);

  const putBack = useCallback((card: C) => {
    setExits((x) => x.filter((e) => e.id !== card.id));
    setState((s) => pileReducer(s, { type: 'return', card }));
    setEntering(card.id);
    setTimeout(() => setEntering((id) => (id === card.id ? null : id)), SPRING_MS);
  }, []);

  const undoCard = async (card: C) => {
    if (last.current?.id === card.id) last.current = null;
    putBack(card);
    try {
      // The approval may still be on its way.
      await saving.current.get(card.id);
      const refused = await undo(card);
      if (!refused) return;
      setState((s) => pileReducer(s, { type: 'accept', id: card.id }));
      toast(refused);
    } catch {
      setState((s) => pileReducer(s, { type: 'accept', id: card.id }));
      toast(t('common.notSaved'), { label: t('common.tryAgain'), onClick: () => void undoCard(card) });
    }
  };

  const acceptCard = async (card: C) => {
    leave(card, 'accept');
    last.current = card;
    setState((s) => pileReducer(s, { type: 'accept', id: card.id }));
    toast(acceptedMessage(card), { label: t('common.undo'), onClick: () => void undoCard(card) });
    const save = accept(card);
    saving.current.set(card.id, save.catch(() => undefined));
    try {
      const refused = await save;
      if (!refused) return;
      putBack(card);
      toast(refused);
    } catch {
      putBack(card);
      toast(t('common.notSaved'), { label: t('common.tryAgain'), onClick: () => void acceptCard(card) });
    } finally {
      saving.current.delete(card.id);
    }
  };

  const skipCard = (card: C) => {
    if (pile.length < 2) return;
    leave(card, 'skip');
    setState((s) => pileReducer(s, { type: 'skip', id: card.id }));
  };

  /** Goes on from a picked row: it and the cards after it in the list, then the rest. */
  const goTo = (id: string, order: string[]) => setState((s) => pileReducer(s, { type: 'from', ids: order.slice(order.indexOf(id)) }));

  /** Ctrl or Cmd Z: the last card accepted, for as long as this page is open. */
  const undoLast = () => {
    const card = last.current;
    last.current = null;
    if (card) void undoCard(card);
  };

  return {
    pile,
    top,
    count: pileCount(cards, total, state),
    exits,
    entering,
    accept: () => top && void acceptCard(top),
    skip: () => top && skipCard(top),
    acceptCard,
    undoCard,
    goTo,
    undoLast,
  };
}
