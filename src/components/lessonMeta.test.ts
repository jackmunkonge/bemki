import { describe, expect, it } from 'vitest';
import { createT } from '@/lib/i18n/core';
import { en } from '@/lib/i18n/en';
import type { LessonSummary } from '@/lib/services/lessons';
import { lessonMetaLine } from './lessonMeta';

const t = createT(en, 'en');
const lesson = (values: Partial<LessonSummary>): LessonSummary => ({
  id: 'l',
  date: '2025-12-23',
  courseId: 'c',
  courseCode: 'pt-br',
  reviewed: true,
  entryCounts: {},
  entries: 0,
  drafts: 0,
  screenshots: 0,
  screenshotsWaiting: 0,
  cards: 0,
  cardsSuggested: 0,
  cardsApproved: 0,
  ...values,
});

describe('lessonMetaLine', () => {
  it('lists Portuguese content, most common type first', () => {
    const line = lessonMetaLine(lesson({ entries: 14, entryCounts: { idiom: 2, vocab: 8, correction: 4 } }), t);
    expect(line).toBe('14 items: 8 vocab, 4 corrections, 2 idioms');
  });

  it('puts waiting Bemba screenshots before what has been read', () => {
    const waiting = lesson({ courseCode: 'bemba', screenshots: 9, screenshotsWaiting: 3, cardsSuggested: 5 });
    expect(lessonMetaLine(waiting, t)).toBe(t('lessonMeta.screenshotsWaiting', { count: 3 }));
    const read = { ...waiting, screenshotsWaiting: 0 };
    expect(lessonMetaLine(read, t)).toBe(`${t('lessonMeta.screenshotsRead', { count: 9 })}, ${t('lessonMeta.cardsSuggested', { count: 5 })}`);
    expect(lessonMetaLine({ ...read, cardsSuggested: 0 }, t)).toBe(t('lessonMeta.screenshotsRead', { count: 9 }));
    expect(lessonMetaLine({ ...read, cardsSuggested: 0, cards: 11, cardsApproved: 11 }, t)).toBe('9 screenshots, 11 cards approved');
    expect(lessonMetaLine({ ...read, cardsSuggested: 0, cards: 12 }, t)).toBe('9 screenshots, 12 cards in Anki');
  });

  it('says when a lesson is empty', () => {
    expect(lessonMetaLine(lesson({}), t)).toBe(en.lessonMeta.empty);
    expect(lessonMetaLine(lesson({ courseCode: 'bemba' }), t)).toBe(en.lessonMeta.empty);
  });
});
