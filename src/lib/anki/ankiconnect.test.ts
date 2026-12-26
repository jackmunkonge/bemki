import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnkiConnectNote } from '@/app/actions/export';
import { ANKICONNECT_URL, connect, sendNotes } from './ankiconnect';

// A stand-in for the add-on: each action answers from `anki`, and every call is recorded.
type Params = Record<string, unknown>;
let anki: Record<string, (p: Params) => unknown>;
let calls: { action: string; params: Params }[];

beforeEach(() => {
  calls = [];
  anki = {
    requestPermission: () => ({ permission: 'granted' }),
    modelNames: () => ['Basic', 'Cloze'],
    createDeck: () => 1,
    notesInfo: (p) => (p.notes as number[]).map((noteId) => ({ noteId })),
    addNote: () => 100,
    updateNote: () => null,
    findCards: () => [7],
    changeDeck: () => null,
  };
  vi.stubGlobal('fetch', async (url: string, init: { body: string }) => {
    expect(url).toBe(ANKICONNECT_URL);
    const { action, params } = JSON.parse(init.body);
    calls.push({ action, params });
    try {
      return Response.json({ result: anki[action](params), error: null });
    } catch (e) {
      return Response.json({ result: null, error: (e as Error).message });
    }
  });
});
afterEach(() => void vi.unstubAllGlobals());

const fails = (message: string) => () => {
  throw new Error(message);
};
const note = (values: Partial<AnkiConnectNote> = {}): AnkiConnectNote => ({
  id: 'card-1',
  ankiNoteId: null,
  deck: 'PT-BR::Vocab',
  modelName: 'Basic',
  fields: { Front: 'a geladeira', Back: 'the fridge' },
  tags: ['bemki'],
  ...values,
});
const called = (action: string) => calls.filter((c) => c.action === action);

describe('connect', () => {
  it('says why it cannot connect', async () => {
    anki.requestPermission = () => ({ permission: 'denied' });
    await expect(connect()).rejects.toMatchObject({ code: 'denied' });
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
    await expect(connect()).rejects.toMatchObject({ code: 'unreachable' });
  });
});

describe('sendNotes', () => {
  it('adds a new note, makes its deck once and reports progress', async () => {
    const progress = vi.fn();
    expect(await sendNotes([note(), note({ id: 'card-2' })], progress)).toEqual({ sent: [{ id: 'card-1', noteId: 100 }, { id: 'card-2', noteId: 100 }], failed: [] });
    expect(called('createDeck')).toHaveLength(1);
    expect(progress.mock.calls).toEqual([[{ done: 1, total: 2 }], [{ done: 2, total: 2 }]]);
  });

  it('updates a note Anki has instead of adding it', async () => {
    expect((await sendNotes([note({ ankiNoteId: 42 })])).sent).toEqual([{ id: 'card-1', noteId: 42 }]);
    expect(called('addNote')).toHaveLength(0);
    expect(called('updateNote')[0].params).toMatchObject({ note: { id: 42, fields: { Front: 'a geladeira' } } });
    expect(called('changeDeck')[0].params).toEqual({ cards: [7], deck: 'PT-BR::Vocab' });
  });

  it('adds the note again when it was deleted in Anki', async () => {
    anki.notesInfo = () => [{}];
    expect((await sendNotes([note({ ankiNoteId: 42 })])).sent).toEqual([{ id: 'card-1', noteId: 100 }]);
  });

  it('links a note that came from a file import instead of duplicating it', async () => {
    anki.addNote = fails('cannot create note because it is a duplicate');
    anki.findNotes = () => [55];
    expect((await sendNotes([note({ fields: { Front: 'say "oi"', Back: 'say hi' } })])).sent).toEqual([{ id: 'card-1', noteId: 55 }]);
    expect(called('findNotes')[0].params.query).toBe('"deck:PT-BR::Vocab" "note:Basic" "Front:say \\"oi\\""');
  });

  it('carries on after a note fails', async () => {
    anki.addNote = (p) => ((p.note as AnkiConnectNote).fields.Front === 'bad' ? fails('broken')() : 100);
    expect(await sendNotes([note({ fields: { Front: 'bad' } }), note({ id: 'card-2' })])).toEqual({ sent: [{ id: 'card-2', noteId: 100 }], failed: ['card-1'] });
  });

  it('sends nothing when Anki lacks a note type', async () => {
    await expect(sendNotes([note({ modelName: 'Basic (type in the answer)' })])).rejects.toMatchObject({ code: 'missing_model', message: 'Basic (type in the answer)' });
    expect(called('createDeck')).toHaveLength(0);
  });
});
