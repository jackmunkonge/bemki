import { beforeEach, expect, it } from 'vitest';
import { db, schema } from '@/db';
import { createT } from '@/lib/i18n/core';
import { en } from '@/lib/i18n/en';
import { makeWorld } from '@/test/fixtures';
import { search } from './search';

const t = createT(en, 'en');
let w: Awaited<ReturnType<typeof makeWorld>>;
let lessonId: string;
beforeEach(async () => {
  w = await makeWorld();
  const [l] = await db.insert(schema.lesson).values({ courseId: w.pt.id, date: '2025-12-18' }).returning();
  lessonId = l.id;
  await db.insert(schema.contentEntry).values([
    { lessonId, type: 'phrase', text: 'todo sábado', translation: 'every Saturday', status: 'ready' },
    { lessonId, type: 'vocab', text: 'rascunho', translation: 'draft', status: 'draft' },
  ]);
  await db.insert(schema.card).values([
    { guid: 'g1', courseId: w.pt.id, noteType: 'basic', front: 'todo sábado', back: '100% of Saturdays', deck: 'd', contentType: 'phrase', status: 'suggested' },
    { guid: 'g2', courseId: w.bemba.id, noteType: 'basic', front: 'sabado', back: 'other class', deck: 'd', contentType: 'vocab' },
  ]);
  await db.insert(schema.homework).values({ courseId: w.pt.id, title: 'Write about Sábado', dueDate: '2025-12-26' });
});
const find = (q: string, user: { role: 'student' | 'teacher' }, ids = [w.pt.id]) => search(q, user, ids, t, 'en');

it('finds cards, homework and lessons of the given class, with or without accents', async () => {
  const hits = await find('SABADO', w.student);
  expect(hits.map((h) => [h.kind, h.title, h.info])).toEqual([
    ['card', 'todo sábado', 'Card, to check'],
    ['homework', 'Write about Sábado', 'Homework, due Fri 26 Dec'],
    ['lesson', 'Thu 18 Dec', expect.stringMatching(/^Lesson, \d items$/)],
  ]);
  expect(hits[2].href).toBe(`/lessons/${lessonId}`);
});

it('finds a lesson by its date and treats % as text', async () => {
  expect((await find('18 dec', w.student)).map((h) => h.kind)).toEqual(['lesson']);
  expect((await find('%', w.student)).map((h) => h.kind)).toEqual(['card']);
});

it('keeps drafts from students and shows teachers items instead of cards', async () => {
  expect(await find('rascunho', w.student)).toEqual([]);
  expect((await find('rascunho', w.teacher)).map((h) => h.kind)).toEqual(['item', 'lesson']);
  expect((await find('sabado', w.teacher)).map((h) => h.kind)).toEqual(['item', 'homework', 'lesson']);
});

it('finds nothing for an empty query or no class', async () => {
  expect(await find('  ', w.student)).toEqual([]);
  expect(await find('sabado', w.student, [])).toEqual([]);
});
