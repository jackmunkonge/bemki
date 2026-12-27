'use client';
import { ActionIcon, Button, Menu, Paper, UnstyledButton } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { Check, Ellipsis, Plus } from 'lucide-react';
import { startTransition, useOptimistic, useState, type ReactNode } from 'react';
import { addEntries, deleteEntry, setEntriesStatus, undoReady, updateEntry } from '@/app/actions/lessons';
import { EmptyState } from '@/components/EmptyState';
import list from '@/components/list.module.css';
import { PageHeader } from '@/components/PageHeader';
import { Section, SectionHead } from '@/components/Section';
import { Sheet } from '@/components/Sheet';
import { StatusBadge } from '@/components/StatusBadge';
import { toast } from '@/components/toast';
import type { CourseCode } from '@/db/schema';
import { cardFace, CONTENT_TYPES } from '@/lib/anki/cards';
import { useI18n } from '@/lib/i18n/client';
import { EntryForm } from './EntryForm';
import type { Entry } from './fields';
import { PasteSheet } from './PasteSheet';
import classes from './studio.module.css';

type Change = { ids: string[]; status?: Entry['status'] };

/** A teacher's lesson: its items by type, and the form that adds and edits them. */
export function Studio({ lessonId, code, title, subtitle, back, student, entries: saved, editId }: { lessonId: string; code: CourseCode; title: string; subtitle: string; back: ReactNode; student: string | null; entries: Entry[]; /** Opens with this item in the form. */ editId?: string }) {
  const { t } = useI18n();
  // Read after the first render, which has to match the server's.
  const phone = useMediaQuery('(max-width: 47.99em)');
  // Shown at once, and dropped when the server's answer arrives.
  const [entries, change] = useOptimistic(saved, (all: Entry[], c: Change) => (c.status ? all.map((e) => (c.ids.includes(e.id) ? { ...e, status: c.status! } : e)) : all.filter((e) => !c.ids.includes(e.id))));
  const [editing, setEditing] = useState<string | null>(saved.some((e) => e.id === editId) ? editId! : null);
  const [sheet, setSheet] = useState(!!editing);
  const [pasting, setPasting] = useState(false);
  // Items that were here when the page opened don't animate in.
  const [known] = useState(() => new Set(saved.map((e) => e.id)));

  const target = entries.find((e) => e.id === editing) ?? null;
  const drafts = entries.filter((e) => e.status === 'draft');
  const groups = CONTENT_TYPES.map((type) => ({ type, items: entries.filter((e) => e.type === type) })).filter((g) => g.items.length);

  /** Runs a change that already shows. If it fails, it is undone and the toast offers to try again. */
  const act = (c: Change, run: () => Promise<void>) =>
    startTransition(async () => {
      change(c);
      try {
        await run();
      } catch {
        toast(t('common.notSaved'), { label: t('common.tryAgain'), onClick: () => act(c, run) });
      }
    });

  const undo = (ids: string[]) => {
    act({ ids, status: 'draft' }, async () => {
      const refused = ids.length - (await undoReady(lessonId, ids)).restored;
      if (refused) toast(ids.length === 1 ? t('studio.tooLate') : t('studio.tooLateSome', { count: refused }));
    });
  };
  const markReady = (ids: string[]) => {
    act({ ids, status: 'ready' }, async () => {
      const sent = await setEntriesStatus(lessonId, ids, 'ready');
      if (sent.length) toast(t('studio.sent', { count: sent.length }), { label: t('common.undo'), onClick: () => undo(sent) });
    });
  };
  const remove = (e: Entry) => {
    if (!confirm(t('common.confirmDelete'))) return;
    if (editing === e.id) done();
    act({ ids: [e.id] }, async () => {
      await deleteEntry(e.id);
      toast(t('studio.itemDeleted'));
    });
  };

  const edit = (id: string | null) => {
    setEditing(id);
    setSheet(true);
  };
  const done = () => {
    setSheet(false);
    setEditing(null);
  };

  const save = async (values: Parameters<typeof updateEntry>[1], ready: boolean) => {
    const status = ready ? 'ready' : 'draft';
    try {
      if (target) {
        await updateEntry(target.id, values);
        if (target.status !== status) await setEntriesStatus(lessonId, [target.id], status);
        toast(t('common.saved'));
      } else {
        await addEntries(lessonId, [values], status);
      }
      return true;
    } catch {
      toast(t('common.notSaved'));
      return false;
    }
  };
  const paste = async (items: Parameters<typeof addEntries>[1]) => {
    try {
      const count = await addEntries(lessonId, items, 'draft');
      toast(t('studio.added', { count }));
      return true;
    } catch {
      toast(t('common.notSaved'));
      return false;
    }
  };

  const form = (inSheet: boolean) => <EntryForm key={target?.id ?? 'new'} editing={target} code={code} student={student} inSheet={inSheet} onSave={save} onDone={done} />;
  const heading = { title: t(target ? 'studio.editItem' : 'studio.addItem'), description: t(target ? 'studio.editItemDesc' : 'studio.addItemDesc') };

  return (
    <>
      <PageHeader
        back={back}
        title={title}
        subtitle={subtitle}
        action={
          <div className={classes.actions}>
            {drafts.length > 0 && (
              <Button className={classes.allReady} variant="subtle" color="gray" c="var(--bemki-ink)" leftSection={<Check size={16} strokeWidth={1.5} />} onClick={() => markReady(drafts.map((e) => e.id))}>
                {t('studio.markAllReady')}
              </Button>
            )}
            <Button variant="light" onClick={() => setPasting(true)}>
              {t('studio.bulkPaste')}
            </Button>
            <Button hiddenFrom="sm" leftSection={<Plus size={16} strokeWidth={1.5} />} onClick={() => edit(null)}>
              {t('studio.addItem')}
            </Button>
          </div>
        }
      />
      <div className={classes.studio}>
        <Paper component="section" className={classes.formCard} visibleFrom="sm">
          <SectionHead {...heading} />
          {!phone && form(false)}
        </Paper>
        <div className={classes.groups}>
          {!groups.length && (
            <Paper>
              <EmptyState text={t('studio.empty')} />
            </Paper>
          )}
          {groups.map((g) => {
            const items = t('lessonMeta.items', { count: g.items.length });
            const left = g.items.filter((e) => e.status === 'draft').length;
            return (
              <Section key={g.type} title={t(`contentGroup.${g.type}`)} description={left ? t('studio.groupCount', { items, drafts: t('lessonMeta.drafts', { count: left }) }) : items} gap={8}>
                <div>
                  {g.items.map((e) => (
                    <Row key={e.id} entry={e} active={e.id === editing} isNew={!known.has(e.id)} order={drafts.indexOf(e)} onEdit={() => edit(e.id)} onReady={() => markReady([e.id])} onDraft={() => act({ ids: [e.id], status: 'draft' }, async () => void (await setEntriesStatus(lessonId, [e.id], 'draft')))} onDelete={() => remove(e)} />
                  ))}
                </div>
              </Section>
            );
          })}
        </div>
      </div>
      {phone && (
        <Sheet opened={sheet} onClose={done} {...heading}>
          {form(true)}
        </Sheet>
      )}
      <PasteSheet opened={pasting} onClose={() => setPasting(false)} onAdd={paste} />
    </>
  );
}

function Row({ entry: e, active, isNew, order, onEdit, onReady, onDraft, onDelete }: { entry: Entry; active: boolean; isNew: boolean; /** Its place among the drafts, so their badges go one after another. */ order: number; onEdit: () => void; onReady: () => void; onDraft: () => void; onDelete: () => void }) {
  const { t } = useI18n();
  const correction = e.type === 'correction';
  const front = correction ? e.translation : cardFace({ front: e.text, back: '' }).front;
  const sub = correction || e.type === 'cloze' ? e.explanation : e.translation;
  // The badge stays a moment to fade out, 40 ms after the one above it.
  const [draft, setDraft] = useState({ now: order >= 0, order });
  if (draft.now !== order >= 0) setDraft({ now: order >= 0, order: order >= 0 ? order : draft.order });
  return (
    <div className={`${classes.row} ${isNew ? 'bemki-rise' : ''}`} data-active={active || undefined}>
      <UnstyledButton className={classes.open} onClick={onEdit} aria-current={active || undefined}>
        {correction && <s className={`${list.sub} ${list.struck}`}>{e.text}</s>}
        <span className={list.title}>{front}</span>
        {sub && <span className={list.sub}>{sub}</span>}
      </UnstyledButton>
      <span className={classes.badge} data-gone={!draft.now || undefined} style={{ transitionDelay: draft.now ? undefined : `${Math.max(0, draft.order) * 40}ms` }} aria-hidden={!draft.now}>
        <StatusBadge kind="pending" label={t('status.draft')} />
      </span>
      <Menu position="bottom-end" shadow="md" radius={12} transitionProps={{ duration: 150 }}>
        <Menu.Target>
          <ActionIcon aria-label={t('studio.itemMenu', { text: front })} c="var(--bemki-ink-muted)" mr={-8}>
            <Ellipsis size={16} strokeWidth={1.5} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item onClick={e.status === 'draft' ? onReady : onDraft}>{t(e.status === 'draft' ? 'studio.markReady' : 'studio.markDraft')}</Menu.Item>
          <Menu.Item onClick={onEdit}>{t('common.edit')}</Menu.Item>
          <Menu.Item c="var(--bemki-error)" onClick={onDelete}>
            {t('common.delete')}
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
    </div>
  );
}
