import type { EntryInput } from '@/app/actions/lessons';
import type { ContentEntry, ContentType } from '@/db/schema';
import type { MessageKey } from '@/lib/i18n/core';
import { fromCloze } from '@/lib/paste/parser';

export type Entry = Pick<ContentEntry, 'id' | 'type' | 'text' | 'translation' | 'explanation' | 'example' | 'status'>;
export type Field = { key: 'text' | 'translation' | 'explanation' | 'example'; label: MessageKey; required?: boolean; multiline?: boolean; placeholder?: MessageKey; description?: MessageKey };

const extras: Field[] = [
  { key: 'example', label: 'studio.fields.example' },
  { key: 'explanation', label: 'studio.fields.notes', multiline: true, placeholder: 'studio.fields.notesPlaceholder' },
];

/** Which fields each content type asks for, and what they're called. The first is where the cursor returns. */
export const FIELDS: Record<ContentType, Field[]> = {
  vocab: [{ key: 'text', label: 'studio.fields.text', required: true }, { key: 'translation', label: 'studio.fields.english', required: true }, ...extras],
  phrase: [{ key: 'text', label: 'studio.fields.text', required: true }, { key: 'translation', label: 'studio.fields.english', required: true }, ...extras],
  idiom: [{ key: 'text', label: 'studio.fields.text', required: true }, { key: 'translation', label: 'studio.fields.translation', required: true }, ...extras],
  correction: [
    { key: 'text', label: 'studio.fields.wrong', required: true },
    { key: 'translation', label: 'studio.fields.right', required: true },
    { key: 'explanation', label: 'studio.fields.why', multiline: true },
  ],
  grammar: [
    { key: 'text', label: 'studio.fields.point', required: true },
    { key: 'translation', label: 'studio.fields.rule', multiline: true },
    { key: 'example', label: 'studio.fields.example' },
  ],
  cloze: [
    { key: 'text', label: 'studio.fields.cloze', required: true, description: 'studio.fields.clozeHint' },
    { key: 'explanation', label: 'studio.fields.hint' },
  ],
};

/** Fields the phone keeps behind "Add an example or notes". */
export const isExtra = (f: Field) => extras.includes(f);

export type Values = Required<EntryInput>;
export const emptyValues = (type: ContentType): Values => ({ type, text: '', translation: '', explanation: '', example: '' });
export const valuesOf = ({ type, text, translation, explanation, example }: Entry): Values => ({ type, text: type === 'cloze' ? fromCloze(text) : text, translation, explanation, example });
