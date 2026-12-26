import { describe, expect, it } from 'vitest';
import { cardFieldsFromEntry, CONTENT_TYPES, DEFAULT_NOTE_TYPE, defaultDeck, isCloze } from './cards';

describe('cardFieldsFromEntry', () => {
  const entry = { text: 'text', translation: 'translation', explanation: 'explanation', example: 'example' };

  it('maps each kind of entry to front, back and notes', () => {
    expect(cardFieldsFromEntry({ ...entry, type: 'vocab' })).toEqual({ front: 'text', back: 'translation', notes: 'example\nexplanation' });
    expect(cardFieldsFromEntry({ ...entry, type: 'correction' })).toEqual({ front: 'text', back: 'translation', notes: 'explanation\nexample' });
    expect(cardFieldsFromEntry({ ...entry, type: 'cloze' })).toEqual({ front: 'text', back: 'explanation\ntranslation', notes: 'example' });
  });

  it('leaves no blank lines for empty parts', () => {
    expect(cardFieldsFromEntry({ ...entry, type: 'vocab', example: ' ' }).notes).toBe('explanation');
    expect(cardFieldsFromEntry({ ...entry, type: 'cloze', explanation: '', translation: '' }).back).toBe('');
  });
});

it('names default decks by course and type', () => {
  expect(defaultDeck('PT-BR', 'idiom')).toBe('PT-BR::Idioms');
  expect(new Set(CONTENT_TYPES.map((t) => defaultDeck('Bemba', t))).size).toBe(6);
  expect(DEFAULT_NOTE_TYPE.cloze).toBe('cloze');
});

it('recognises a cloze gap', () => {
  expect(isCloze('Eu {{c1::morava}} lá')).toBe(true);
  expect(isCloze('Eu {{c12::morava::hint}} lá')).toBe(true);
  expect(isCloze('Eu {{c1::}} lá')).toBe(false);
  expect(isCloze('Eu [morava] lá')).toBe(false);
});
