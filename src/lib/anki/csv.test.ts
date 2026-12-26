import { describe, expect, it } from 'vitest';
import { ankiTags, buildAnkiCsv } from './csv';

describe('buildAnkiCsv', () => {
  it('writes Anki file headers and one row per card with a stable GUID', () => {
    const csv = buildAnkiCsv([
      { guid: 'bk-abc', noteType: 'basic-reversed', deck: 'PT-BR::Vocab', front: 'a geladeira', back: 'the fridge', notes: '', contentType: 'vocab', courseCode: 'pt-br' },
      { guid: 'bk-def', noteType: 'cloze', deck: 'PT-BR::Cloze', front: 'Eu {{c1::morava}} em "Lisboa"', back: 'I used to live', notes: 'imperfeito', contentType: 'cloze', courseCode: 'pt-br' },
      { guid: 'bk-ghi', noteType: 'basic-typein', deck: 'Bemba::Vocab', front: 'amenshi', back: 'water', notes: 'class 6', contentType: 'vocab', courseCode: 'bemba' },
    ]);
    const lines = csv.trimEnd().split('\n');
    expect(lines.slice(0, 6)).toEqual([
      '#separator:Comma',
      '#html:true',
      '#guid column:1',
      '#notetype column:2',
      '#deck column:3',
      '#tags column:6',
    ]);
    expect(lines[6]).toBe('"bk-abc","Basic (and reversed card)","PT-BR::Vocab","a geladeira","the fridge","bemki pt-br vocab"');
    expect(lines[7]).toBe(
      '"bk-def","Cloze","PT-BR::Cloze","Eu {{c1::morava}} em ""Lisboa""","I used to live<br><br><small>imperfeito</small>","bemki pt-br cloze"',
    );
    // Type-in answers must match the Back field exactly, so notes move to the front.
    expect(lines[8]).toBe('"bk-ghi","Basic (type in the answer)","Bemba::Vocab","amenshi<br><br><small>class 6</small>","water","bemki bemba vocab"');
  });

  it('escapes HTML and keeps line breaks', () => {
    const csv = buildAnkiCsv([
      { guid: 'g', noteType: 'basic', deck: 'D', front: 'a < b\nc', back: 'x', notes: '', contentType: 'grammar', courseCode: 'pt-br' },
    ]);
    expect(csv).toContain('"a &lt; b<br>c"');
  });

  it("adds the card's own tags without spaces or repeats", () => {
    expect(ankiTags({ courseCode: 'pt-br', contentType: 'vocab', tags: ['in the kitchen', 'vocab', ' '] })).toEqual(['bemki', 'pt-br', 'vocab', 'in_the_kitchen']);
  });
});
