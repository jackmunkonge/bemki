import { beforeEach, describe, expect, it } from 'vitest';
import { db, schema } from '@/db';
import { cardById, makeCard, makeWorld, signInAs } from '@/test/fixtures';
import { request } from '@/test/request';
import { ankiConnectNotes, downloadExport, exportCards, markSentToAnki, saveDeckMapping } from './export';

let w: Awaited<ReturnType<typeof makeWorld>>;
beforeEach(async () => {
  w = await makeWorld();
  await signInAs(w.student);
});

const jobs = () => db.select().from(schema.exportJob);

describe('exportCards', () => {
  it('exports only approved cards, marks them exported and records the job', async () => {
    const pt = await makeCard(w.pt.id, { status: 'approved', front: 'a geladeira' });
    const bemba = await makeCard(w.bemba.id, { status: 'approved', front: 'amenshi', deck: 'Bemba::Vocab' });
    const suggested = await makeCard(w.pt.id, { front: 'not approved' });
    const file = await exportCards({ format: 'csv', courses: ['pt-br', 'bemba'], includeExported: false });
    expect(file).toMatchObject({ count: 2, encoding: 'text' });
    expect(file!.data).toContain(pt.guid);
    expect(file!.data).toContain(bemba.guid);
    expect(file!.data).not.toContain(suggested.guid);

    const [job] = await jobs();
    expect(job).toMatchObject({ format: 'csv', cardCount: 2, byCourse: { 'pt-br': 1, bemba: 1 }, createdBy: w.student.id });
    expect(await cardById(pt.id)).toMatchObject({ status: 'exported', guid: pt.guid, lastExportJobId: job.id });
    expect((await cardById(suggested.id))?.status).toBe('suggested');
  });

  it('exports only the chosen courses', async () => {
    await makeCard(w.pt.id, { status: 'approved' });
    const bemba = await makeCard(w.bemba.id, { status: 'approved' });
    expect((await exportCards({ format: 'csv', courses: ['pt-br'], includeExported: false }))?.count).toBe(1);
    expect((await cardById(bemba.id))?.status).toBe('approved');
  });

  it('sends the same GUID again when exported cards are included', async () => {
    const card = await makeCard(w.pt.id, { status: 'exported' });
    expect(await exportCards({ format: 'csv', courses: ['pt-br'], includeExported: false })).toBeNull();
    expect(await jobs()).toHaveLength(0);
    expect((await exportCards({ format: 'csv', courses: ['pt-br'], includeExported: true }))!.data).toContain(card.guid);
  });

  it('builds an .apkg, which is a zip', async () => {
    await makeCard(w.pt.id, { status: 'approved' });
    const file = await exportCards({ format: 'apkg', courses: ['pt-br'], includeExported: false });
    expect(file!.filename).toMatch(/\.apkg$/);
    expect(Buffer.from(file!.data, 'base64').subarray(0, 2).toString()).toBe('PK');
  });

  it("names the file by the date in the user's time zone", async () => {
    await makeCard(w.pt.id, { status: 'approved' });
    request.cookies.set('tz', 'Pacific/Kiritimati');
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Pacific/Kiritimati' }).format(new Date());
    expect((await exportCards({ format: 'csv', courses: ['pt-br'], includeExported: false }))!.filename).toBe(`bemki-${today}.csv`);
  });

  it('refuses teachers and an empty course list', async () => {
    await expect(exportCards({ format: 'csv', courses: [], includeExported: false })).rejects.toThrow();
    await signInAs(w.teacher);
    await expect(exportCards({ format: 'csv', courses: ['pt-br'], includeExported: false })).rejects.toThrow('Students only');
  });
});

describe('downloadExport', () => {
  it('rebuilds the file with the current text and changes no status', async () => {
    const card = await makeCard(w.pt.id, { status: 'approved' });
    const [job] = await db.insert(schema.exportJob).values({ cardCount: 1, cardIds: [card.id], createdAt: new Date('2025-12-01T12:00:00Z') }).returning();
    expect(await downloadExport(job.id)).toMatchObject({ filename: 'bemki-2025-12-01.csv', count: 1, data: expect.stringContaining('a geladeira') });
    expect((await cardById(card.id))?.status).toBe('approved');
    expect(await jobs()).toHaveLength(1);
  });

  it('returns null for an unknown job', async () => {
    expect(await downloadExport('nope')).toBeNull();
  });
});

describe('AnkiConnect', () => {
  it("uses Anki's own note types and field names", async () => {
    await makeCard(w.pt.id, { status: 'approved', deck: 'A', tags: ['home'] });
    await makeCard(w.pt.id, { status: 'approved', deck: 'B', noteType: 'cloze', contentType: 'cloze', front: 'Eu {{c1::morava}}', back: 'I lived', ankiNoteId: 42 });
    const notes = await ankiConnectNotes({ courses: ['pt-br'], includeExported: false });
    expect(notes).toMatchObject([
      { ankiNoteId: null, modelName: 'Basic', fields: { Front: 'a geladeira', Back: 'the fridge' }, tags: ['bemki', 'pt-br', 'vocab', 'home'] },
      { ankiNoteId: 42, modelName: 'Cloze', fields: { Text: 'Eu {{c1::morava}}', 'Back Extra': 'I lived' } },
    ]);
  });

  it('stores the Anki note IDs of the cards sent, and only those', async () => {
    const sent = await makeCard(w.pt.id, { status: 'approved' });
    const other = await makeCard(w.pt.id, { status: 'approved' });
    await markSentToAnki([{ id: sent.id, noteId: 1_700_000_000_000 }]);
    expect(await cardById(sent.id)).toMatchObject({ status: 'exported', ankiNoteId: 1_700_000_000_000 });
    expect((await cardById(other.id))?.status).toBe('approved');
    expect(await jobs()).toMatchObject([{ format: 'ankiconnect', cardCount: 1 }]);
  });

  it('updates the note ID of a card already exported', async () => {
    const card = await makeCard(w.pt.id, { status: 'exported', ankiNoteId: 1 });
    await markSentToAnki([{ id: card.id, noteId: 2 }]);
    expect(await cardById(card.id)).toMatchObject({ status: 'exported', ankiNoteId: 2 });
  });

  it('records nothing when nothing was sent', async () => {
    await markSentToAnki([]);
    expect(await jobs()).toHaveLength(0);
  });

  it('does not mark a card exported that was never approved', async () => {
    const card = await makeCard(w.pt.id, { status: 'suggested' });
    await markSentToAnki([{ id: card.id, noteId: 1 }]);
    expect(await cardById(card.id)).toMatchObject({ status: 'suggested', ankiNoteId: null });
    expect(await jobs()).toHaveLength(0);
  });
});

describe('saveDeckMapping', () => {
  it('sets, replaces and clears a mapping', async () => {
    const decks = async () => (await db.select().from(schema.deckMapping)).map((m) => m.deck);
    await saveDeckMapping(w.pt.id, 'vocab', 'Mine');
    await saveDeckMapping(w.pt.id, 'vocab', 'Mine::Words');
    expect(await decks()).toEqual(['Mine::Words']);
    await saveDeckMapping(w.pt.id, 'vocab', ' ');
    expect(await decks()).toEqual([]);
  });

  it('refuses unknown courses and content types', async () => {
    await expect(saveDeckMapping('nope', 'vocab', 'X')).rejects.toThrow('No access');
    await expect(saveDeckMapping(w.pt.id, 'nope', 'X')).rejects.toThrow();
  });
});
