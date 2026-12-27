import { describe, expect, it } from 'vitest';
import { fromCloze, parseBulkPaste, toCloze } from './parser';

describe('parseBulkPaste', () => {
  it('parses labelled lines of each type', () => {
    const { entries, errors } = parseBulkPaste(
      [
        'vocab: a geladeira = the fridge',
        'idiom: pisar na bola = to mess up | Ele pisou na bola ontem.',
        'correction: Eu tenho 30 anos de idade -> Eu tenho 30 anos | "de idade" is redundant',
        'correção: Eu sou com fome → Eu estou com fome',
        'cloze: Eu [morava] em Lisboa | I used to live in Lisbon',
        'grammar: pretérito imperfeito = ongoing or habitual past | Eu morava em Lisboa.',
      ].join('\n'),
      'vocab',
    );
    expect(errors).toEqual([]);
    expect(entries).toEqual([
      { type: 'vocab', text: 'a geladeira', translation: 'the fridge', explanation: '', example: '' },
      { type: 'idiom', text: 'pisar na bola', translation: 'to mess up', explanation: '', example: 'Ele pisou na bola ontem.' },
      { type: 'correction', text: 'Eu tenho 30 anos de idade', translation: 'Eu tenho 30 anos', explanation: '"de idade" is redundant', example: '' },
      { type: 'correction', text: 'Eu sou com fome', translation: 'Eu estou com fome', explanation: '', example: '' },
      { type: 'cloze', text: 'Eu {{c1::morava}} em Lisboa', translation: '', explanation: 'I used to live in Lisbon', example: '' },
      { type: 'grammar', text: 'pretérito imperfeito', translation: 'ongoing or habitual past', explanation: '', example: 'Eu morava em Lisboa.' },
    ]);
  });

  it('uses the default type for unlabelled lines and accepts tabs', () => {
    const { entries } = parseBulkPaste('o guarda-chuva = the umbrella\nsaudade\ta longing for what is gone', 'vocab');
    expect(entries.map((e) => [e.text, e.translation])).toEqual([
      ['o guarda-chuva', 'the umbrella'],
      ['saudade', 'a longing for what is gone'],
    ]);
  });

  it('reports lines it cannot read', () => {
    const { entries, errors } = parseBulkPaste('vocab: no translation here\ncorrection: no arrow\ncloze: no gap', 'vocab');
    expect(entries).toEqual([]);
    expect(errors.map((e) => [e.line, e.needs])).toEqual([
      [1, 'meaning'],
      [2, 'arrow'],
      [3, 'gap'],
    ]);
  });

  it('keeps an unknown label as part of the text', () => {
    const { entries } = parseBulkPaste('Note: hello = olá', 'vocab');
    expect(entries[0].text).toBe('Note: hello');
  });
});

describe('toCloze', () => {
  it('numbers gaps and leaves existing cloze alone', () => {
    expect(toCloze('[Eu] [morava] lá')).toBe('{{c1::Eu}} {{c2::morava}} lá');
    expect(toCloze('{{c1::Eu}} morava')).toBe('{{c1::Eu}} morava');
  });
});

describe('fromCloze', () => {
  it('goes back to brackets, unless that would change the card', () => {
    expect(fromCloze('{{c1::Eu}} {{c2::morava}} lá')).toBe('[Eu] [morava] lá');
    for (const kept of ['{{c1::Eu}} {{c1::morava}}', '{{c1::Eu::hint}} morava [sic]']) expect(fromCloze(kept)).toBe(kept);
  });
});
