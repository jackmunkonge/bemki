import { asc, eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { db, schema } from '@/db';
import { makeLesson, makeWorld, notificationsFor, signInAs } from '@/test/fixtures';
import { addEntries, deleteEntry, openLesson, setEntriesStatus, undoReady, updateEntry } from './lessons';

let w: Awaited<ReturnType<typeof makeWorld>>;
let lessonId: string;
beforeEach(async () => {
  w = await makeWorld();
  lessonId = (await makeLesson(w.pt.id)).id;
  await signInAs(w.teacher);
});

const entries = () => db.select().from(schema.contentEntry).orderBy(asc(schema.contentEntry.position));
const cards = () => db.select().from(schema.card);
const fridge = { type: 'vocab' as const, text: 'a geladeira', translation: 'the fridge' };
const stove = { type: 'vocab' as const, text: 'o fogão', translation: 'the stove' };

describe('openLesson', () => {
  it('opens one lesson per date', async () => {
    await expect(openLesson('2025-12-23')).rejects.toMatchObject({ url: `/lessons/${lessonId}` });
    await expect(openLesson('2025-12-24')).rejects.toMatchObject({ url: expect.stringMatching(/^\/lessons\//) });
    expect(await db.select().from(schema.lesson)).toHaveLength(2);
    await expect(openLesson('soon')).rejects.not.toHaveProperty('url');
  });
});

describe('addEntries', () => {
  it('keeps drafts private: no card and no notification', async () => {
    expect(await addEntries(lessonId, [fridge], 'draft')).toBe(1);
    expect(await cards()).toHaveLength(0);
    expect(await notificationsFor(w.student.id)).toHaveLength(0);
  });

  it('turns ready entries into suggested cards, in order after what is there', async () => {
    await addEntries(lessonId, [fridge], 'draft');
    await addEntries(lessonId, [stove, { type: 'cloze', text: 'Eu [morava] lá' }], 'ready');
    expect((await entries()).map((e) => [e.position, e.text])).toEqual([
      [0, 'a geladeira'],
      [1, 'o fogão'],
      [2, 'Eu {{c1::morava}} lá'],
    ]);
    const made = await cards();
    expect(made).toHaveLength(2);
    expect(made.find((c) => c.contentType === 'vocab')).toMatchObject({ front: 'o fogão', back: 'the stove', deck: 'PT-BR::Vocab', status: 'suggested', lessonId });
    expect(made.find((c) => c.contentType === 'cloze')?.noteType).toBe('cloze');
  });

  it('groups unread notifications for one lesson and adds up the count', async () => {
    await addEntries(lessonId, [fridge], 'ready');
    await addEntries(lessonId, [stove, stove], 'ready');
    expect(await notificationsFor(w.student.id)).toMatchObject([{ kind: 'lesson_content', data: { count: 3 }, href: `/lessons/${lessonId}` }]);
  });

  it('saves nothing when one item is invalid', async () => {
    await expect(addEntries(lessonId, [fridge, { type: 'vocab', text: ' ' }], 'ready')).rejects.toThrow();
    expect(await entries()).toHaveLength(0);
  });
});

describe('changing entries', () => {
  it('updates a suggested card but not one the student approved', async () => {
    await addEntries(lessonId, [fridge], 'ready');
    const [entry] = await entries();
    await updateEntry(entry.id, { ...fridge, translation: 'the refrigerator' });
    const [card] = await cards();
    expect(card.back).toBe('the refrigerator');
    await db.update(schema.card).set({ status: 'approved' });
    await updateEntry(entry.id, { ...fridge, translation: 'changed again' });
    expect(await cards()).toMatchObject([{ id: card.id, guid: card.guid, back: 'the refrigerator' }]);
  });

  it('back to draft removes a suggested card; ready again makes one', async () => {
    await addEntries(lessonId, [fridge, stove], 'ready');
    const [first] = await entries();
    await setEntriesStatus(lessonId, [first.id], 'draft');
    expect((await cards()).map((c) => c.front)).toEqual(['o fogão']);
    await setEntriesStatus(lessonId, 'all', 'ready');
    expect(await cards()).toHaveLength(2);
    // Two items at first, then only the one that changed.
    expect((await notificationsFor(w.student.id))[0].data.count).toBe(3);
  });

  it('undoes Mark ready, except for a card the student already approved', async () => {
    await addEntries(lessonId, [fridge, stove], 'draft');
    const ids = await setEntriesStatus(lessonId, 'all', 'ready');
    expect(ids).toHaveLength(2);
    const [first] = await entries();
    await db.update(schema.card).set({ status: 'approved' }).where(eq(schema.card.contentEntryId, first.id));
    expect(await undoReady(lessonId, ids)).toEqual({ restored: 1 });
    expect((await entries()).map((e) => e.status)).toEqual(['ready', 'draft']);
    expect((await cards()).map((c) => c.front)).toEqual(['a geladeira']);
    expect((await notificationsFor(w.student.id))[0].data.count).toBe(1);
    expect(await undoReady(lessonId, ids)).toEqual({ restored: 0 });
  });

  it('undoing everything takes the notification back too', async () => {
    await addEntries(lessonId, [fridge], 'draft');
    await undoReady(lessonId, await setEntriesStatus(lessonId, 'all', 'ready'));
    expect(await cards()).toHaveLength(0);
    expect(await notificationsFor(w.student.id)).toHaveLength(0);
  });

  it('deleting an entry removes its suggested card but keeps an approved one', async () => {
    await addEntries(lessonId, [fridge, stove], 'ready');
    const [first, second] = await entries();
    const kept = (await cards()).find((c) => c.contentEntryId === second.id)!;
    await db.update(schema.card).set({ status: 'approved' }).where(eq(schema.card.id, kept.id));
    await deleteEntry(first.id);
    await deleteEntry(second.id);
    expect(await entries()).toHaveLength(0);
    expect(await cards()).toMatchObject([{ id: kept.id, contentEntryId: null }]);
  });
});

describe('access', () => {
  it('refuses students, and teachers of other courses', async () => {
    await addEntries(lessonId, [fridge], 'draft');
    const [entry] = await entries();
    for (const [user, message] of [
      [w.student, 'Teachers only'],
      [w.outsider, 'No access'],
    ] as const) {
      await signInAs(user);
      await expect(openLesson('2025-12-23')).rejects.toThrow(message);
      await expect(addEntries(lessonId, [stove], 'ready')).rejects.toThrow(message);
      await expect(updateEntry(entry.id, stove)).rejects.toThrow(message);
      await expect(setEntriesStatus(lessonId, 'all', 'ready')).rejects.toThrow(message);
      await expect(undoReady(lessonId, [entry.id])).rejects.toThrow(message);
      await expect(deleteEntry(entry.id)).rejects.toThrow(message);
    }
    expect(await entries()).toEqual([entry]);
  });
});
