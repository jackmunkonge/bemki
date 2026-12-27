'use client';
import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react';
import { dragOutcome, dragTilt } from '@/lib/motion';
import classes from './pile.module.css';
import type { usePile } from './usePile';

type Pile<C extends { id: string }> = ReturnType<typeof usePile<C>>;

/** Arrow keys act on the pile only when nothing else on the page wants them. */
export function keysAreFree(e: KeyboardEvent) {
  if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.repeat) return false;
  // Selects keep their closed lists in the page, so only count what is on screen.
  if ([...document.querySelectorAll('[role="dialog"], [role="menu"], [role="listbox"]')].some((x) => x.getClientRects().length)) return false;
  const el = e.target as HTMLElement | null;
  return !el?.closest?.('input, textarea, select, [contenteditable], [role="radiogroup"], [role="tablist"], [role="slider"]');
}

/**
 * The review tray's stack of three. The top card can be dragged: past 96 px,
 * letting go right accepts it and left skips it. Arrow keys do the same.
 */
export function CardPile<C extends { id: string }>({ pile, render, label, keys = true, canAccept = true, gather = false }: { pile: Pile<C>; render: (card: C) => ReactNode; label: string; keys?: boolean; canAccept?: boolean; /** Slides the pile together, as when duplicates are merged. */ gather?: boolean }) {
  const drag = useRef<{ x: number; el: HTMLElement } | null>(null);
  const act = useRef(pile);
  useEffect(() => {
    act.current = pile;
  });

  useEffect(() => {
    if (!keys) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || !keysAreFree(e)) return;
      if (e.key === 'ArrowRight' ? !canAccept : false) return;
      e.preventDefault();
      if (e.key === 'ArrowRight') act.current.accept();
      else act.current.skip();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [keys, canAccept]);

  const place = (el: HTMLElement, dx: number | null) => {
    el.style.transform = dx === null ? '' : `translateX(${dx}px) rotate(${dragTilt(dx)}deg)`;
    el.style.transition = dx === null ? '' : 'none';
  };
  const down = (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('a, button')) return;
    drag.current = { x: e.clientX, el: e.currentTarget };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d) return;
    place(d.el, e.clientX - d.x);
  };
  const up = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    const outcome = e.type === 'pointercancel' ? null : dragOutcome(e.clientX - d.x);
    // Cleared after the state change, so the card leaves from where it was let go.
    requestAnimationFrame(() => place(d.el, null));
    if (outcome === 'approve' && canAccept) pile.accept();
    if (outcome === 'skip') pile.skip();
  };

  const shown = pile.pile.slice(0, 3);
  // Later in the list is painted on top, so the pile goes back to front.
  const drawn: { card: C; pos: number }[] = shown.map((card, pos) => ({ card, pos })).reverse();
  for (const e of pile.exits) if (!shown.some((c) => c.id === e.id)) drawn.push({ card: e.card, pos: -1 });

  return (
    <div className={classes.pile} data-gather={gather || undefined} role="group" aria-label={label}>
      {drawn.map(({ card, pos }) => {
        const exit = pile.exits.find((e) => e.id === card.id);
        const top = pos === 0 && !exit;
        return (
          <div
            key={card.id}
            className={classes.card}
            data-pos={pos}
            data-exit={exit?.how}
            data-entering={pile.entering === card.id || undefined}
            aria-hidden={!top}
            inert={!top}
            {...(top ? { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up } : {})}
          >
            {render(card)}
          </div>
        );
      })}
    </div>
  );
}
