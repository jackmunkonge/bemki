import 'server-only';
import { and, asc, desc, eq, inArray, or, sql, type AnyColumn } from 'drizzle-orm';
import { db, schema } from '@/db';
import type { Locale, User } from '@/db/schema';
import { cardFace } from '@/lib/anki/cards';
import { formatLongDate, formatShortDate } from '@/lib/dates';
import type { T } from '@/lib/i18n/core';
import { listLessons } from './lessons';

export type SearchHit = { kind: 'card' | 'item' | 'homework' | 'lesson'; id: string; title: string; info: string; href: string };

const PER_KIND = 5;

/** Lower case without accents, so "sabado" finds "sábado". */
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const has = (q: string, ...columns: AnyColumn[]) =>
  or(...columns.map((c) => sql`position(${q} in translate(lower(${c}), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn')) > 0`));

/**
 * Finds text in the courses on screen: cards for a student or lesson items for
 * a teacher, then homework, then lessons by their date or by what is in them.
 */
export async function search(query: string, user: Pick<User, 'role'>, courseIds: string[], t: T, locale: Locale): Promise<SearchHit[]> {
  const q = fold(query);
  if (!q || !courseIds.length) return [];
  const teacher = user.role === 'teacher';
  const { card, contentEntry: entry, homework, lesson } = schema;
  // Drafts are the teacher's until they are marked ready.
  const inEntry = and(inArray(lesson.courseId, courseIds), teacher ? undefined : eq(entry.status, 'ready'), has(q, entry.text, entry.translation, entry.explanation, entry.example));

  const [cards, entries, tasks, lessons] = await Promise.all([
    teacher
      ? []
      : db
          .select({ id: card.id, front: card.front, back: card.back, noteType: card.noteType, status: card.status })
          .from(card)
          .where(and(inArray(card.courseId, courseIds), has(q, card.front, card.back, card.notes)))
          .orderBy(asc(card.status), desc(card.createdAt))
          .limit(PER_KIND),
    db
      .select({ id: entry.id, text: entry.text, type: entry.type, lessonId: lesson.id, date: lesson.date })
      .from(entry)
      .innerJoin(lesson, eq(lesson.id, entry.lessonId))
      .where(inEntry)
      .orderBy(desc(lesson.date), asc(entry.position)),
    db
      .select({ id: homework.id, title: homework.title, dueDate: homework.dueDate })
      .from(homework)
      .where(and(inArray(homework.courseId, courseIds), has(q, homework.title, homework.instructions)))
      .orderBy(desc(homework.dueDate))
      .limit(PER_KIND),
    listLessons(courseIds),
  ]);

  const holding = new Set(entries.map((e) => e.lessonId));
  const status = { suggested: 'search.cardSuggested', approved: 'search.cardApproved', exported: 'search.cardExported' } as const;
  return [
    ...cards.map((c) => ({ kind: 'card' as const, id: c.id, title: cardFace(c).front, info: t(status[c.status]), href: `/inbox?status=${c.status}&card=${c.id}` })),
    ...(teacher ? entries.slice(0, PER_KIND) : []).map((e) => ({
      kind: 'item' as const,
      id: e.id,
      title: e.type === 'cloze' ? cardFace({ front: e.text, back: '', noteType: 'cloze' }).front : e.text,
      info: t('search.item', { date: formatShortDate(e.date, locale) }),
      href: `/lessons/${e.lessonId}`,
    })),
    ...tasks.map((h) => ({ kind: 'homework' as const, id: h.id, title: h.title, info: t('search.homework', { date: formatShortDate(h.dueDate, locale) }), href: `/homework/${h.id}` })),
    ...lessons
      .filter((l) => holding.has(l.id) || fold(formatShortDate(l.date, locale)).includes(q) || fold(formatLongDate(l.date, locale)).includes(q))
      .slice(0, PER_KIND)
      .map((l) => ({
        kind: 'lesson' as const,
        id: l.id,
        title: formatShortDate(l.date, locale),
        info: t('search.lesson', { items: l.courseCode === 'bemba' ? t('dashboard.summaryScreenshots', { count: l.screenshots }) : t('lessonMeta.items', { count: l.entries }) }),
        href: `/lessons/${l.id}`,
      })),
  ];
}
