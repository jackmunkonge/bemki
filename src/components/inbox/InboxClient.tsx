'use client';
import { Anchor, Badge, Button, Checkbox, Paper, SegmentedControl, Text, TextInput, UnstyledButton } from '@mantine/core';
import { Check, ChevronRight, Search } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { addTagsToCards, approveCards, deleteCards, mergeCards, setCardsDeck, setCardsNoteType, unapproveCards, updateCard, type CardEdit } from '@/app/actions/cards';
import { BackLink } from '@/components/links';
import { PageHeader } from '@/components/PageHeader';
import { CardPile, keysAreFree } from '@/components/pile/CardPile';
import { PileCard } from '@/components/pile/PileCard';
import pileClasses from '@/components/pile/pile.module.css';
import { usePile } from '@/components/pile/usePile';
import { Section } from '@/components/Section';
import { toast } from '@/components/toast';
import type { ContentType, CourseCode, NoteType } from '@/db/schema';
import { cardFace, isCloze } from '@/lib/anki/cards';
import { formatShortDate } from '@/lib/dates';
import { useI18n } from '@/lib/i18n/client';
import { SPRING_MS } from '@/lib/motion';
import { BulkBar } from './BulkBar';
import { CardEditor } from './CardEditor';
import { Filters, noFilters } from './Filters';
import classes from './inbox.module.css';

type Status = 'suggested' | 'approved' | 'exported';

export type InboxCard = {
  id: string;
  front: string;
  back: string;
  notes: string;
  noteType: NoteType;
  contentType: ContentType;
  deck: string;
  status: Status;
  courseCode: CourseCode;
  lessonId: string | null;
  lessonDate: string | null;
  lessonLabel: string;
  source: { url: string; n: number; total: number; readOn: string | null } | null;
  tags: string[];
  /** When the card went to Anki, for "In Anki since …". */
  exportedOn: string | null;
  /** Other cards in the course with the same front, in any status. */
  duplicates: { id: string; front: string; status: Status }[];
};

const COLLAPSED = 5;
const TABS = { suggested: 'inbox.tabSuggested', approved: 'inbox.tabApproved', exported: 'inbox.tabExported' } as const;

const editOf = (c: InboxCard): CardEdit => ({ front: c.front, back: c.back, notes: c.notes, noteType: c.noteType, deck: c.deck, tags: c.tags });

export type CardError = 'cloze' | 'front' | null;
export function cardError(c: Pick<InboxCard, 'front' | 'noteType'>): CardError {
  if (!c.front.trim()) return 'front';
  return c.noteType === 'cloze' && !isCloze(c.front) ? 'cloze' : null;
}

export function InboxClient({
  cards: server,
  status,
  counts,
  decks,
  tags,
  lesson,
}: {
  cards: InboxCard[];
  status: Status;
  counts: Partial<Record<Status, number>>;
  decks: string[];
  tags: string[];
  /** The lesson the list is limited to, if any. */
  lesson: string | null;
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState(noFilters);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [merging, setMerging] = useState(false);
  // What was typed here, on top of what the server sent.
  const [edits, setEdits] = useState<Record<string, Partial<InboxCard>>>({});
  // A saved change to a card in Anki moves it to Approved. It stays in this list until the page is left.
  const [kept, setKept] = useState<{ card: InboxCard; at: number }[]>([]);
  const lastSent = useRef(new Map<string, string>());
  const saves = useRef(new Map<string, Promise<unknown>>());

  const cards = useMemo(() => {
    const all = [...server];
    for (const k of kept) if (!all.some((c) => c.id === k.card.id)) all.splice(k.at, 0, k.card);
    return all.map((c) => (edits[c.id] ? { ...c, ...edits[c.id] } : c));
  }, [server, kept, edits]);

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return cards.filter(
      (c) =>
        (!filters.noteType || c.noteType === filters.noteType) &&
        (!filters.tag || c.tags.includes(filters.tag)) &&
        (!filters.duplicates || c.duplicates.length > 0) &&
        (!needle || `${c.front} ${c.back} ${c.notes} ${c.deck} ${c.tags.join(' ')}`.toLowerCase().includes(needle)),
    );
  }, [cards, q, filters]);

  /** Saves what changed on a card. Resolves to a message when it can't be saved. */
  const save = (card: InboxCard): Promise<string | undefined> => {
    const before = saves.current.get(card.id);
    const run = (async () => {
      await before;
      const was = server.find((c) => c.id === card.id) ?? kept.find((k) => k.card.id === card.id)?.card;
      const edit = editOf(card);
      // The server's copy can be a step behind, so compare with what was last sent.
      const sent = lastSent.current.get(card.id) ?? (was ? JSON.stringify(editOf(was)) : null);
      if (cardError(card) || !card.deck.trim() || sent === null || sent === JSON.stringify(edit)) return;
      if (status === 'exported' && was) setKept((ks) => (ks.some((k) => k.card.id === card.id) ? ks : [...ks, { card: was, at: server.indexOf(was) }]));
      const r = await updateCard(card.id, edit);
      if (r.error) return t('common.somethingWrong');
      lastSent.current.set(card.id, JSON.stringify(edit));
    })();
    saves.current.set(
      card.id,
      run.catch(() => undefined),
    );
    return run;
  };

  const pile = usePile({
    cards: visible,
    total: visible.length,
    accept: async (c: InboxCard) => {
      // The last field may still be saving, or not have lost focus yet.
      const refused = await save(c);
      if (refused) return refused;
      return (await approveCards([c.id])).skipped ? t('inbox.clozeMissing') : undefined;
    },
    undo: async (c) => ((await unapproveCards([c.id])).restored ? undefined : t('inbox.restored')),
    acceptedMessage: (c) => t('tray.approved', { front: cardFace(c).front }),
  });
  // The list keeps the lesson order; the pile has its own.
  const live = new Set(pile.pile.map((c) => c.id));
  const known = new Set(visible.map((c) => c.id));
  const list = [...pile.pile.filter((c) => !known.has(c.id)), ...visible.filter((c) => live.has(c.id))];
  const order = list.map((c) => c.id);
  const active = pile.top;
  const position = active ? order.indexOf(active.id) + 1 : 0;
  const problem = active ? cardError(active) : null;
  const canApprove = status === 'suggested' && !!active && !problem;

  const groups = useMemo(() => {
    const m = new Map<string, InboxCard[]>();
    for (const c of list) m.set(c.lessonId ?? 'none', [...(m.get(c.lessonId ?? 'none') ?? []), c]);
    return [...m.entries()];
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `list` is new on every render; its ids and texts are what matter
  }, [order.join(), edits, server]);

  // On tablet and phone a card opens as its own page, so Back returns to the list.
  const wanted = params.get('card');
  const goTo = pile.goTo;
  const arrived = useRef<string | null>(null);
  useEffect(() => {
    if (wanted && arrived.current !== wanted && order.includes(wanted)) goTo(wanted, order);
    arrived.current = wanted;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new address moves the pile
  }, [wanted]);
  const open = !!wanted && !!active;

  const pick = (id: string) => {
    if (matchMedia('(min-width: 62em)').matches) return pile.goTo(id, order);
    const next = new URLSearchParams(params.toString());
    next.set('card', id);
    window.history.pushState(null, '', `${pathname}?${next}`);
    window.scrollTo(0, 0);
  };
  const listHref = (() => {
    const next = new URLSearchParams(params.toString());
    next.delete('card');
    return next.size ? `${pathname}?${next}` : pathname;
  })();

  const setTab = (v: string) => {
    const next = new URLSearchParams(params.toString());
    if (v === 'suggested') next.delete('status');
    else next.set('status', v);
    next.delete('lesson');
    next.delete('card');
    router.replace(next.size ? `${pathname}?${next}` : pathname, { scroll: false });
  };

  // Up and down move through the list, E edits the front, Ctrl or Cmd Z undoes, Escape clears the selection.
  const keys = useRef<(e: KeyboardEvent) => void>(() => undefined);
  useEffect(() => {
    keys.current = (e) => {
      const el = e.target as HTMLElement | null;
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !el?.closest?.('input:not([type=checkbox]), textarea')) {
        e.preventDefault();
        return pile.undoLast();
      }
      if (!keysAreFree(e) || !active) return;
      if (e.key === 'Escape') return setSelected(new Set());
      const by = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
      if (by && order[position - 1 + by]) {
        e.preventDefault();
        pile.goTo(order[position - 1 + by], order);
      }
      if (e.key.toLowerCase() === 'e') {
        e.preventDefault();
        document.querySelector<HTMLElement>('[data-card-front]')?.focus();
      }
    };
  });
  useEffect(() => {
    const on = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);

  const toggle = (ids: string[], on: boolean) => {
    setSelected((s) => {
      const next = new Set(s);
      for (const id of ids) if (on) next.add(id);
        else next.delete(id);
      return next;
    });
  };
  const chosen = list.filter((c) => selected.has(c.id)).map((c) => c.id);

  /** Runs a change on the server, with one message for when it fails. */
  const act = async (run: () => Promise<void>) => {
    setBusy(true);
    try {
      await run();
    } catch {
      toast(t('common.notSaved'), { label: t('common.tryAgain'), onClick: () => void act(run) });
    } finally {
      setBusy(false);
    }
  };
  const forget = (ids: string[]) => {
    for (const id of ids) lastSent.current.delete(id);
    setEdits((e) => Object.fromEntries(Object.entries(e).filter(([id]) => !ids.includes(id))));
  };

  const bulk = {
    approve: () =>
      act(async () => {
        const r = await approveCards(chosen);
        setSelected(new Set());
        const text = [t('inbox.approved', { count: r.approved }), r.skipped ? t('inbox.skippedCloze', { count: r.skipped }) : null].filter(Boolean).join('. ');
        toast(text, r.approved ? { label: t('common.undo'), onClick: () => void act(async () => void (await unapproveCards(chosen))) } : undefined);
      }),
    noteType: (nt: NoteType) =>
      act(async () => {
        await setCardsNoteType(chosen, nt);
        forget(chosen);
        toast(t('common.saved'));
      }),
    tag: (value: string) =>
      act(async () => {
        const r = await addTagsToCards(chosen, [value]);
        forget(chosen);
        toast(t('inbox.tagged', { count: r.changed }));
      }),
    deck: (deck: string) =>
      act(async () => {
        const r = await setCardsDeck(chosen, deck);
        forget(chosen);
        toast(t('inbox.movedToDeck', { count: r.changed }));
      }),
  };
  const remove = (ids: string[]) => {
    if (!confirm(t('common.confirmDelete'))) return;
    void act(async () => {
      const r = await deleteCards(ids);
      setSelected(new Set());
      setKept((ks) => ks.filter((k) => !ids.includes(k.card.id)));
      toast(t('inbox.deleted', { count: r.deleted }));
    });
  };
  const merge = (card: InboxCard) =>
    act(async () => {
      setMerging(true);
      const ids = [card.id, ...card.duplicates.map((d) => d.id)];
      const [r] = await Promise.all([mergeCards(ids), new Promise((done) => setTimeout(done, SPRING_MS))]).finally(() => setMerging(false));
      forget(ids);
      toast(t('inbox.merged', { count: r.merged }));
    });

  const waiting = (counts.suggested ?? 0) + (status === 'suggested' ? pile.count - visible.length : 0);
  const count = (s: Status) => (s === 'suggested' ? waiting : (counts[s] ?? 0));
  const oldest = status === 'suggested' ? list.map((c) => c.lessonDate).filter((d) => d !== null).sort()[0] : undefined;
  const summary = lesson
    ? t('inbox.lessonOnly', { count: list.length, date: lesson })
    : !waiting
      ? t('inbox.subtitleClear')
      : oldest
        ? t('inbox.oldestFrom', { count: waiting, date: formatShortDate(oldest, locale) })
        : t('inbox.subtitle', { count: waiting });

  return (
    <div className={classes.page} data-open={open || undefined}>
      <div className={classes.listHead}>
        <PageHeader title={t('inbox.title')} subtitle={summary} back={lesson ? <BackLink href="/inbox">{t('inbox.allCards')}</BackLink> : undefined} />
      </div>
      {active && (
        <div className={classes.cardHead}>
          <PageHeader title={t('inbox.cardOf', { n: position, total: list.length })} subtitle={active.lessonLabel} back={<BackLink href={listHref}>{t('inbox.title')}</BackLink>} />
        </div>
      )}

      {chosen.length > 0 ? (
        <BulkBar count={chosen.length} status={status} decks={decks} tags={tags} busy={busy} onApprove={bulk.approve} onNoteType={bulk.noteType} onTag={bulk.tag} onDeck={bulk.deck} onDelete={() => remove(chosen)} />
      ) : (
        <div className={classes.filters}>
          <SegmentedControl
            value={status}
            onChange={setTab}
            className={classes.tabs}
            data={(Object.keys(TABS) as Status[]).map((s) => ({
              value: s,
              label: (
                <span className="tabular">
                  {t(TABS[s])}
                  <span className={s === status ? undefined : classes.wideOnly}> {count(s)}</span>
                </span>
              ),
            }))}
          />
          <TextInput className={classes.search} placeholder={t('inbox.search')} aria-label={t('inbox.search')} leftSection={<Search size={16} strokeWidth={1.5} />} value={q} onChange={(e) => setQ(e.currentTarget.value)} />
          <Filters value={filters} onChange={setFilters} tags={tags} duplicates={cards.filter((c) => c.duplicates.length > 0).length} />
        </div>
      )}

      {!active ? (
        <Paper p={12}>
          <div className={`${pileClasses.tray} ${classes.empty} bemki-fade`}>
            <Text c="dimmed">{status === 'suggested' && cards.length === 0 ? t('inbox.emptySuggested') : t('inbox.empty')}</Text>
            {status === 'suggested' && cards.length === 0 && (counts.approved ?? 0) > 0 && (
              <Anchor component="button" onClick={() => router.push('/export')}>
                {t('inbox.toExport')}
              </Anchor>
            )}
          </div>
        </Paper>
      ) : (
        <div className={classes.grid}>
          <div className={classes.list}>
            {groups.map(([key, items]) => {
              const all = expanded.has(key) || items.length <= COLLAPSED + 1 || items.findIndex((c) => c.id === active.id) >= COLLAPSED;
              const ids = items.map((c) => c.id);
              const every = ids.every((id) => selected.has(id));
              return (
                <Section
                  key={key}
                  title={items[0].lessonLabel || t('inbox.title')}
                  description={t('inbox.groupCards', { count: items.length })}
                  right={
                    <Anchor component="button" onClick={() => toggle(ids, !every)}>
                      {every ? t('inbox.clearSelection') : t('inbox.selectAll')}
                    </Anchor>
                  }
                >
                  <div className={classes.rows}>
                    {(all ? items : items.slice(0, COLLAPSED)).map((c) => (
                      <Row key={c.id} card={c} active={c.id === active.id} selected={selected.has(c.id)} onSelect={(on) => toggle([c.id], on)} onOpen={() => pick(c.id)} />
                    ))}
                    {!all && (
                      <Anchor component="button" className={classes.more} onClick={() => setExpanded(new Set(expanded).add(key))}>
                        {t('inbox.showMore', { count: items.length - COLLAPSED })}
                      </Anchor>
                    )}
                  </div>
                </Section>
              );
            })}
          </div>

          <Paper className={classes.panel}>
            <div className={`${pileClasses.tray} ${classes.tray}`}>
              <Text fz="xs" lh="16px" c="dimmed" className="tabular">
                {t('inbox.cardOf', { n: position, total: list.length })}
              </Text>
              <CardPile pile={pile} label={t('tray.pile')} canAccept={canApprove} gather={merging} render={(c) => <PileCard front={c.front} back={c.back} noteType={c.noteType} code={c.courseCode} />} />
            </div>
            <CardEditor
              key={active.id}
              card={active}
              problem={problem}
              decks={decks}
              onChange={(edit) => setEdits((e) => ({ ...e, [active.id]: { ...e[active.id], ...edit } }))}
              onSave={(edit) =>
                void act(async () => {
                  const refused = await save({ ...active, ...edit });
                  if (refused) toast(refused);
                })
              }
              onMerge={active.duplicates.length ? () => void merge(active) : undefined}
              merging={merging}
            />
            <div className={classes.actions}>
              {status !== 'exported' && active.status !== 'exported' && (
                <Button className={classes.remove} variant="subtle" color="gray" c="var(--bemki-ink)" onClick={() => remove([active.id])} disabled={busy}>
                  {t('inbox.remove')}
                </Button>
              )}
              {status === 'suggested' && (
                <>
                  <Button className={classes.act} variant="subtle" color="gray" c="var(--bemki-ink)" onClick={pile.skip} disabled={pile.pile.length < 2}>
                    {t('tray.skip')}
                  </Button>
                  <ApproveButton onClick={pile.accept} disabled={!canApprove} />
                </>
              )}
            </div>
          </Paper>
        </div>
      )}
    </div>
  );
}

function ApproveButton({ onClick, disabled }: { onClick: () => void; disabled: boolean }) {
  const { t } = useI18n();
  return (
    <Button className={classes.act} leftSection={<Check size={16} strokeWidth={1.5} />} onClick={onClick} disabled={disabled}>
      {t('tray.approve')}
    </Button>
  );
}

function Row({ card: c, active, selected, onSelect, onOpen }: { card: InboxCard; active: boolean; selected: boolean; onSelect: (on: boolean) => void; onOpen: () => void }) {
  const { t } = useI18n();
  const face = cardFace(c);
  // A correction reads better the right way round: the correct version, then what was said.
  const correction = c.contentType === 'correction' && c.noteType !== 'cloze' && !!c.back;
  const badge = c.duplicates.length ? t('inbox.duplicateBadge') : correction ? t('contentType.correction') : c.noteType === 'cloze' ? t('contentType.cloze') : null;
  return (
    <div className={classes.row} data-active={active || undefined}>
      <Checkbox color="bemki" aria-label={t('inbox.selectCard', { front: face.front })} checked={selected} onChange={(e) => onSelect(e.currentTarget.checked)} className={classes.check} />
      <UnstyledButton className={classes.open} onClick={onOpen} aria-current={active || undefined}>
        <span className={classes.words}>
          <span className={classes.front}>{correction ? c.back : face.front}</span>
          <span className={classes.back}>{correction ? t('inbox.was', { text: c.front }) : c.noteType === 'cloze' ? c.back || face.back : c.back}</span>
        </span>
        {badge && <Badge style={{ flexShrink: 0 }}>{badge}</Badge>}
        <ChevronRight size={16} strokeWidth={1.5} className={classes.chevron} />
      </UnstyledButton>
    </div>
  );
}
