import type { ContentType } from '@/db/schema';

/**
 * Bulk paste parser for the Teacher Studio. This first format is a best
 * guess; it lives in this one file so it can be swapped when the teacher
 * asks for something different.
 *
 * One item per line. An optional label picks the type, otherwise the default
 * type chosen in the form applies:
 *   vocab: a geladeira = the fridge | A geladeira está vazia.
 *   correction: Eu tenho 30 anos de idade -> Eu tenho 30 anos | "de idade" is redundant
 *   cloze: Eu [morava] em Lisboa | I used to live in Lisbon
 * Tab-separated columns (pasted from a spreadsheet) work too: text, translation, extra.
 */
export type ParsedEntry = {
  type: ContentType;
  text: string;
  translation: string;
  explanation: string;
  example: string;
};
export type ParseResult = { entries: ParsedEntry[]; errors: { line: number; content: string; needs: 'meaning' | 'arrow' | 'gap' }[] };

const LABELS: Record<string, ContentType> = {
  vocab: 'vocab',
  vocabulary: 'vocab',
  word: 'vocab',
  vocabulario: 'vocab',
  palavra: 'vocab',
  phrase: 'phrase',
  frase: 'phrase',
  idiom: 'idiom',
  expressao: 'idiom',
  expression: 'idiom',
  correction: 'correction',
  correcao: 'correction',
  grammar: 'grammar',
  gramatica: 'grammar',
  cloze: 'cloze',
  lacuna: 'cloze',
};

const strip = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Turns [word] gaps into Anki cloze deletions; keeps existing {{c1::...}} as they are. */
export function toCloze(text: string): string {
  if (/\{\{c\d+::/.test(text)) return text;
  let n = 0;
  return text.replace(/\[([^\]]+)\]/g, (_, word: string) => `{{c${++n}::${word}}}`);
}

/** The other way round, to edit a sentence as it was typed. A cloze that brackets can't say stays as it is. */
export function fromCloze(text: string): string {
  const typed = text.replace(/\{\{c\d+::(.*?)\}\}/g, '[$1]');
  return toCloze(typed) === text ? typed : text;
}

function splitOnce(s: string, seps: RegExp): [string, string] | null {
  const m = s.match(seps);
  if (!m || m.index === undefined) return null;
  return [s.slice(0, m.index).trim(), s.slice(m.index + m[0].length).trim()];
}

export function parseBulkPaste(input: string, defaultType: ContentType): ParseResult {
  const entries: ParsedEntry[] = [];
  const errors: ParseResult['errors'] = [];

  input.split(/\r?\n/).forEach((raw, i) => {
    let line = raw.trim();
    if (!line || line.startsWith('#')) return;

    let type = defaultType;
    const label = line.match(/^([\p{L}]+)\s*:\s*/u);
    if (label && LABELS[strip(label[1])]) {
      type = LABELS[strip(label[1])];
      line = line.slice(label[0].length).trim();
    }

    let main = line;
    let extra = '';
    let text = '';
    let translation = '';

    if (line.includes('\t')) {
      const cols = line.split('\t').map((c) => c.trim());
      [text, translation = '', extra = ''] = cols;
    } else {
      const piped = splitOnce(line, /\s*\|\s*/);
      if (piped) [main, extra] = piped;
      if (type === 'correction') {
        const parts = splitOnce(main, /\s*(?:->|→|=>)\s*/);
        if (!parts) {
          errors.push({ line: i + 1, content: raw, needs: 'arrow' });
          return;
        }
        [text, translation] = parts;
      } else if (type === 'cloze') {
        text = main;
      } else {
        const parts = splitOnce(main, /\s+(?:=|–|—)\s+|\s*=\s*/);
        if (parts) [text, translation] = parts;
        else text = main;
      }
    }

    if (type === 'cloze') {
      text = toCloze(text);
      if (!/\{\{c\d+::/.test(text)) {
        errors.push({ line: i + 1, content: raw, needs: 'gap' });
        return;
      }
    }
    if (!text || (type !== 'cloze' && type !== 'grammar' && !translation)) {
      errors.push({ line: i + 1, content: raw, needs: type === 'correction' ? 'arrow' : 'meaning' });
      return;
    }

    const isExplanation = type === 'correction' || type === 'cloze';
    entries.push({
      type,
      text,
      translation: type === 'cloze' ? '' : translation,
      explanation: isExplanation ? extra || (type === 'cloze' ? translation : '') : '',
      example: isExplanation ? '' : extra,
    });
  });

  return { entries, errors };
}
