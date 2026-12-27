import { CONTENT_TYPES } from '@/lib/anki/cards';
import type { T } from '@/lib/i18n/core';
import type { LessonSummary } from '@/lib/services/lessons';

/** "14 items: 8 vocab, 4 corrections, 2 idioms" or "9 screenshots, 13 cards suggested" */
export function lessonMetaLine(l: LessonSummary, t: T): string {
  if (l.courseCode === 'bemba') {
    if (l.screenshots === 0) return t('lessonMeta.empty');
    if (l.screenshotsWaiting > 0) return t('lessonMeta.screenshotsWaiting', { count: l.screenshotsWaiting });
    const parts = [t('lessonMeta.screenshotsRead', { count: l.screenshots })];
    if (l.cardsSuggested > 0) parts.push(t('lessonMeta.cardsSuggested', { count: l.cardsSuggested }));
    else if (l.cardsApproved > 0) parts.push(t('lessonMeta.cardsApproved', { count: l.cardsApproved }));
    else if (l.cards > 0) parts.push(t('lessonMeta.cardsInAnki', { count: l.cards }));
    return parts.join(', ');
  }
  if (l.entries === 0) return t('lessonMeta.empty');
  const types = CONTENT_TYPES.filter((c) => l.entryCounts[c])
    .sort((a, b) => l.entryCounts[b]! - l.entryCounts[a]!)
    .map((c) => t(`contentCount.${c}`, { count: l.entryCounts[c]! }));
  return t('lessonMeta.itemsWith', { items: t('lessonMeta.items', { count: l.entries }), types: types.join(', ') });
}
