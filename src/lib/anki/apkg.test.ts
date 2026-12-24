import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import JSZip from 'jszip';
import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
const { buildApkg, cardOrds, deckId, APKG_MODELS } = await import('./apkg');

async function open(bytes: Uint8Array) {
  const zip = await JSZip.loadAsync(bytes);
  expect(await zip.file('media')!.async('string')).toBe('{}');
  const file = path.join(mkdtempSync(path.join(tmpdir(), 'apkg-')), 'collection.anki2');
  writeFileSync(file, await zip.file('collection.anki2')!.async('uint8array'));
  return new DatabaseSync(file, { readOnly: true });
}

describe('buildApkg', () => {
  it('writes one note per card with its stable GUID, and the right cards', async () => {
    const bytes = await buildApkg([
      { guid: 'bk-abc', noteType: 'basic-reversed', deck: 'PT-BR::Vocab', front: 'a geladeira', back: 'the fridge', notes: '', contentType: 'vocab', courseCode: 'pt-br', tags: ['kitchen'] },
      { guid: 'bk-def', noteType: 'cloze', deck: 'PT-BR::Cloze', front: 'Eu {{c1::morava}} em {{c2::Lisboa}}', back: 'I used to live', notes: '', contentType: 'cloze', courseCode: 'pt-br' },
      { guid: 'bk-ghi', noteType: 'basic', deck: 'Bemba::Vocab', front: 'amenshi', back: 'water', notes: 'class 6', contentType: 'vocab', courseCode: 'bemba' },
    ]);
    const db = await open(bytes);
    const notes = db.prepare('SELECT guid, mid, tags, flds FROM notes ORDER BY id').all() as { guid: string; mid: number; tags: string; flds: string }[];
    expect(notes.map((n) => n.guid)).toEqual(['bk-abc', 'bk-def', 'bk-ghi']);
    expect(notes[0].mid).toBe(APKG_MODELS['basic-reversed'].id);
    expect(notes[0].tags).toBe(' bemki pt-br vocab kitchen ');
    expect(notes[2].flds).toBe('amenshi\x1fwater<br><br><small>class 6</small>');

    const cards = db.prepare('SELECT nid, did, ord FROM cards ORDER BY id').all() as { did: number; ord: number }[];
    // 2 for reversed, 2 cloze deletions, 1 basic
    expect(cards.map((c) => c.ord)).toEqual([0, 1, 0, 1, 0]);
    expect(cards[4].did).toBe(deckId('Bemba::Vocab'));

    const col = db.prepare('SELECT models, decks FROM col').get() as { models: string; decks: string };
    expect(Object.keys(JSON.parse(col.models))).toHaveLength(3);
    const decks = Object.values(JSON.parse(col.decks)) as { name: string }[];
    expect(decks.map((d) => d.name).sort()).toEqual(['Bemba::Vocab', 'Default', 'PT-BR::Cloze', 'PT-BR::Vocab']);
    db.close();
  });

  it('keeps deck IDs stable and away from the Default deck', () => {
    expect(deckId('PT-BR::Vocab')).toBe(deckId('PT-BR::Vocab'));
    expect(deckId('PT-BR::Vocab')).not.toBe(deckId('PT-BR::Idioms'));
    expect(deckId('x')).toBeGreaterThan(1);
  });

  it('makes one card per cloze number', () => {
    expect(cardOrds('cloze', '{{c1::a}} {{c3::b}} {{c1::c}}')).toEqual([0, 2]);
    expect(cardOrds('basic', 'x')).toEqual([0]);
  });
});
