import { describe, expect, it } from 'vitest';
import { dedupeKey, duplicateGroups, mergeSurvivor, mergeText } from './dedupe';

describe('dedupe', () => {
  it('ignores case, spacing, end punctuation and cloze markup, but not accents', () => {
    expect(dedupeKey('  A  Geladeira. ')).toBe('a geladeira');
    expect(dedupeKey('Eu {{c1::morava}} em Lisboa')).toBe('eu morava em lisboa');
    expect(dedupeKey('avó')).not.toBe(dedupeKey('avô'));
  });

  it('groups duplicates within a course only', () => {
    const groups = duplicateGroups([
      { id: '1', courseId: 'pt', front: 'a geladeira' },
      { id: '2', courseId: 'pt', front: 'A geladeira' },
      { id: '3', courseId: 'bemba', front: 'a geladeira' },
      { id: '4', courseId: 'pt', front: 'o fogão' },
    ]);
    expect(groups).toEqual([['1', '2']]);
  });

  it('merges text line by line without repeats', () => {
    expect(mergeText('the fridge', 'The fridge\nkitchen', '')).toBe('the fridge\nkitchen');
  });

  it('keeps the card Anki already has, else the oldest', () => {
    const at = (d: string) => new Date(d);
    expect(mergeSurvivor([
      { id: 'a', status: 'suggested', createdAt: at('2025-01-01') },
      { id: 'b', status: 'exported', createdAt: at('2025-02-01') },
    ]).id).toBe('b');
    expect(mergeSurvivor([
      { id: 'a', status: 'suggested', createdAt: at('2025-03-01') },
      { id: 'b', status: 'approved', createdAt: at('2025-02-01') },
    ]).id).toBe('b');
  });
});
