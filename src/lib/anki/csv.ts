import type { Card, CourseCode } from '@/db/schema';
import { ANKI_NOTE_TYPE_NAME, COURSE_TAG } from './cards';

export type ExportCard = Pick<Card, 'guid' | 'noteType' | 'deck' | 'front' | 'back' | 'notes' | 'contentType'> & {
  courseCode: CourseCode;
};

/**
 * Anki CSV with file headers, so one file can hold mixed note types and decks.
 * Column 1 is the stable GUID: re-importing updates the existing note instead
 * of duplicating it (Anki 2.1.55+). Columns: guid, notetype, deck, field 1, field 2, tags.
 */
export const CSV_HEADERS = [
  '#separator:Comma',
  '#html:true',
  '#guid column:1',
  '#notetype column:2',
  '#deck column:3',
  '#tags column:6',
];

export function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Plain text to Anki HTML: escaped, with line breaks kept. Cloze markers survive escaping. */
function html(s: string) {
  return escapeHtml(s.trim()).replace(/\r?\n/g, '<br>');
}

function csvCell(s: string) {
  return `"${s.replace(/"/g, '""')}"`;
}

function withNotes(main: string, notes: string) {
  if (!notes.trim()) return html(main);
  return `${html(main)}<br><br><small>${html(notes)}</small>`;
}

export function cardToFields(c: ExportCard): [string, string] {
  switch (c.noteType) {
    case 'cloze':
      // Text, Back Extra
      return [html(c.front), withNotes(c.back, c.notes)];
    case 'basic-typein':
      // The typed answer is compared against the whole Back field, so notes go on the front.
      return [withNotes(c.front, c.notes), html(c.back)];
    default:
      return [html(c.front), withNotes(c.back, c.notes)];
  }
}

export function buildAnkiCsv(cards: ExportCard[]): string {
  const rows = cards.map((c) => {
    const [f1, f2] = cardToFields(c);
    const tags = ['bemki', COURSE_TAG[c.courseCode], c.contentType].join(' ');
    return [c.guid, ANKI_NOTE_TYPE_NAME[c.noteType], c.deck, f1, f2, tags].map(csvCell).join(',');
  });
  return [...CSV_HEADERS, ...rows].join('\n') + '\n';
}
