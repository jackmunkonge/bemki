// AnkiConnect, called from the browser: the add-on listens on the student's
// own computer, which the server can't reach. Nothing here passes through Bemki.
import type { AnkiConnectNote } from '@/app/actions/export';

export const ANKICONNECT_URL = 'http://127.0.0.1:8765';
/** The add-on's code in AnkiWeb, for Tools › Add-ons › Get Add-ons. */
export const ANKICONNECT_CODE = '2055492159';

export class AnkiConnectError extends Error {
  constructor(
    public code: 'unreachable' | 'denied' | 'missing_model' | 'failed',
    message: string,
  ) {
    super(message);
  }
}

async function call<T>(action: string, params: Record<string, unknown> = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(ANKICONNECT_URL, { method: 'POST', body: JSON.stringify({ action, version: 6, params }) });
  } catch {
    throw new AnkiConnectError('unreachable', 'Anki is not running, or AnkiConnect is not installed');
  }
  const body = (await res.json()) as { result: T; error: string | null };
  if (body.error) throw new AnkiConnectError('failed', body.error);
  return body.result;
}

/** Asks Anki to trust this site. Anki shows a dialog the first time. */
export async function connect() {
  const r = await call<{ permission: 'granted' | 'denied' }>('requestPermission');
  if (r.permission !== 'granted') throw new AnkiConnectError('denied', 'Anki refused the connection');
}

export type SendProgress = { done: number; total: number };

/**
 * Sends notes to Anki. A note Anki already has (by the ID kept from the last
 * send) is updated and moved to its deck; a new one is added. If Anki already
 * has the same note from a file import, it is found by its first field and
 * linked instead of added twice.
 */
export async function sendNotes(notes: AnkiConnectNote[], onProgress?: (p: SendProgress) => void) {
  await connect();
  const models = await call<string[]>('modelNames');
  const missing = [...new Set(notes.map((n) => n.modelName))].filter((m) => !models.includes(m));
  if (missing.length) throw new AnkiConnectError('missing_model', missing.join(', '));

  for (const deck of new Set(notes.map((n) => n.deck))) await call('createDeck', { deck });

  const known = notes.filter((n) => n.ankiNoteId).map((n) => n.ankiNoteId!);
  const existing = new Set(
    known.length ? (await call<({ noteId: number } | Record<string, never>)[]>('notesInfo', { notes: known })).map((i) => ('noteId' in i ? i.noteId : 0)) : [],
  );

  const sent: { id: string; noteId: number }[] = [];
  const failed: string[] = [];
  for (const [i, n] of notes.entries()) {
    try {
      let noteId = n.ankiNoteId && existing.has(n.ankiNoteId) ? n.ankiNoteId : null;
      if (!noteId) {
        try {
          noteId = await call<number>('addNote', {
            note: { deckName: n.deck, modelName: n.modelName, fields: n.fields, tags: n.tags, options: { allowDuplicate: false, duplicateScope: 'deck' } },
          });
        } catch (e) {
          if (!(e instanceof AnkiConnectError) || !/duplicate/i.test(e.message)) throw e;
          const first = Object.entries(n.fields)[0];
          const found = await call<number[]>('findNotes', { query: `"deck:${n.deck}" "note:${n.modelName}" "${first[0]}:${first[1].replace(/"/g, '\\"')}"` });
          if (!found.length) throw e;
          noteId = found[0];
        }
      }
      await call('updateNote', { note: { id: noteId, fields: n.fields, tags: n.tags } });
      const cards = await call<number[]>('findCards', { query: `nid:${noteId}` });
      if (cards.length) await call('changeDeck', { cards, deck: n.deck });
      sent.push({ id: n.id, noteId });
    } catch {
      failed.push(n.id);
    }
    onProgress?.({ done: i + 1, total: notes.length });
  }
  return { sent, failed };
}
