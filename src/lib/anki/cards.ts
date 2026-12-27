import type { ContentEntry, ContentType, CourseCode, NoteType } from '@/db/schema';

export const NOTE_TYPES: NoteType[] = ['basic', 'basic-reversed', 'basic-typein', 'cloze'];

/** Anki's built-in note type names, as they appear in Anki (English UI). */
export const ANKI_NOTE_TYPE_NAME: Record<NoteType, string> = {
  basic: 'Basic',
  'basic-reversed': 'Basic (and reversed card)',
  'basic-typein': 'Basic (type in the answer)',
  cloze: 'Cloze',
};

export const CONTENT_TYPES: ContentType[] = ['vocab', 'phrase', 'correction', 'idiom', 'grammar', 'cloze'];

/** Sensible defaults, changeable per card or in bulk in the inbox. */
export const DEFAULT_NOTE_TYPE: Record<ContentType, NoteType> = {
  vocab: 'basic-reversed',
  phrase: 'basic-reversed',
  idiom: 'basic',
  correction: 'basic',
  grammar: 'basic',
  cloze: 'cloze',
};

const DECK_SUFFIX: Record<ContentType, string> = {
  vocab: 'Vocab',
  phrase: 'Phrases',
  idiom: 'Idioms',
  correction: 'Corrections',
  grammar: 'Grammar',
  cloze: 'Cloze',
};

/** Deck names are identifiers (e.g. PT-BR::Idioms), never translated. */
export function defaultDeck(deckPrefix: string, type: ContentType) {
  return `${deckPrefix}::${DECK_SUFFIX[type]}`;
}

export type CardFields = { front: string; back: string; notes: string };

/** Turns a ready lesson entry into suggested-card fields. */
export function cardFieldsFromEntry(entry: Pick<ContentEntry, 'type' | 'text' | 'translation' | 'explanation' | 'example'>): CardFields {
  const join = (...parts: string[]) => parts.map((p) => p.trim()).filter(Boolean).join('\n');
  switch (entry.type) {
    case 'correction':
      return { front: entry.text, back: entry.translation, notes: join(entry.explanation, entry.example) };
    case 'cloze':
      return { front: entry.text, back: join(entry.explanation, entry.translation), notes: entry.example };
    default:
      return { front: entry.text, back: entry.translation, notes: join(entry.example, entry.explanation) };
  }
}

export function isCloze(text: string) {
  return /\{\{c\d+::.+?\}\}/.test(text);
}

const GAP = /\{\{c\d+::(.*?)(?:::.*?)?\}\}/g;

/** The two sides as an index card shows them: a cloze card has a gap in front and the whole sentence behind. */
export function cardFace(card: { front: string; back: string; noteType?: NoteType }): { front: string; back: string } {
  if (card.noteType !== 'cloze' && !isCloze(card.front)) return { front: card.front, back: card.back };
  return { front: card.front.replace(GAP, '[…]'), back: [card.front.replace(GAP, '$1'), card.back].filter((s) => s.trim()).join('\n') };
}

export const COURSE_TAG: Record<CourseCode, string> = { 'pt-br': 'pt-br', bemba: 'bemba' };
