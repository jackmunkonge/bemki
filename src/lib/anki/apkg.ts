import 'server-only';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import JSZip from 'jszip';
import type { NoteType } from '@/db/schema';
import { ankiTags, cardToFields, type ExportCard } from './csv';

/**
 * Builds an Anki package (.apkg): a zip holding a legacy `collection.anki2`
 * SQLite file and an empty media map. Each note's GUID is the card's stable
 * GUID, so importing again updates the notes instead of duplicating them.
 *
 * The note types are Bemki's own copies of Anki's built-in ones, with fixed
 * IDs, so every export uses the same note types.
 */

type Model = { id: number; name: string; type: 0 | 1; fields: string[]; templates: { name: string; qfmt: string; afmt: string }[] };

const CSS = `.card { font-family: arial; font-size: 20px; text-align: center; color: black; background-color: white; }
.cloze { font-weight: bold; color: blue; }`;

export const APKG_MODELS: Record<NoteType, Model> = {
  basic: {
    id: 1734600000001,
    name: 'Bemki Basic',
    type: 0,
    fields: ['Front', 'Back'],
    templates: [{ name: 'Card 1', qfmt: '{{Front}}', afmt: '{{FrontSide}}\n\n<hr id=answer>\n\n{{Back}}' }],
  },
  'basic-reversed': {
    id: 1734600000002,
    name: 'Bemki Basic (and reversed card)',
    type: 0,
    fields: ['Front', 'Back'],
    templates: [
      { name: 'Card 1', qfmt: '{{Front}}', afmt: '{{FrontSide}}\n\n<hr id=answer>\n\n{{Back}}' },
      { name: 'Card 2', qfmt: '{{Back}}', afmt: '{{FrontSide}}\n\n<hr id=answer>\n\n{{Front}}' },
    ],
  },
  'basic-typein': {
    id: 1734600000003,
    name: 'Bemki Basic (type in the answer)',
    type: 0,
    fields: ['Front', 'Back'],
    templates: [{ name: 'Card 1', qfmt: '{{Front}}\n\n{{type:Back}}', afmt: '{{Front}}\n\n<hr id=answer>\n\n{{type:Back}}' }],
  },
  cloze: {
    id: 1734600000004,
    name: 'Bemki Cloze',
    type: 1,
    fields: ['Text', 'Back Extra'],
    templates: [{ name: 'Cloze', qfmt: '{{cloze:Text}}', afmt: '{{cloze:Text}}<br>\n{{Back Extra}}' }],
  },
};

const SCHEMA = `
CREATE TABLE col (id integer primary key, crt integer not null, mod integer not null, scm integer not null, ver integer not null, dty integer not null, usn integer not null, ls integer not null, conf text not null, models text not null, decks text not null, dconf text not null, tags text not null);
CREATE TABLE notes (id integer primary key, guid text not null, mid integer not null, mod integer not null, usn integer not null, tags text not null, flds text not null, sfld integer not null, csum integer not null, flags integer not null, data text not null);
CREATE TABLE cards (id integer primary key, nid integer not null, did integer not null, ord integer not null, mod integer not null, usn integer not null, type integer not null, queue integer not null, due integer not null, ivl integer not null, factor integer not null, reps integer not null, lapses integer not null, left integer not null, odue integer not null, odid integer not null, flags integer not null, data text not null);
CREATE TABLE revlog (id integer primary key, cid integer not null, usn integer not null, ease integer not null, ivl integer not null, lastIvl integer not null, factor integer not null, time integer not null, type integer not null);
CREATE TABLE graves (usn integer not null, oid integer not null, type integer not null);
CREATE INDEX ix_notes_usn on notes (usn);
CREATE INDEX ix_cards_usn on cards (usn);
CREATE INDEX ix_revlog_usn on revlog (usn);
CREATE INDEX ix_cards_nid on cards (nid);
CREATE INDEX ix_cards_sched on cards (did, queue, due);
CREATE INDEX ix_revlog_cid on revlog (cid);
CREATE INDEX ix_notes_csum on notes (csum);
`;

function sha1(s: string) {
  return createHash('sha1').update(s).digest('hex');
}

/** A stable deck ID from its name, so the same deck keeps its ID across exports. */
export function deckId(name: string): number {
  return parseInt(sha1(`deck:${name}`).slice(0, 12), 16) + 2; // never 1, the Default deck
}

function stripHtml(s: string) {
  return s
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .trim();
}

/** The card ordinals a note produces: one per cloze number, two for reversed, else one. */
export function cardOrds(noteType: NoteType, front: string): number[] {
  if (noteType === 'basic-reversed') return [0, 1];
  if (noteType !== 'cloze') return [0];
  const ns = [...front.matchAll(/\{\{c(\d+)::/g)].map((m) => Number(m[1]) - 1);
  const ords = [...new Set(ns)].filter((n) => n >= 0).sort((a, b) => a - b);
  return ords.length ? ords : [0];
}

function modelJson(m: Model, now: number) {
  return {
    id: m.id,
    name: m.name,
    type: m.type,
    mod: now,
    usn: -1,
    sortf: 0,
    did: 1,
    tmpls: m.templates.map((t, ord) => ({ name: t.name, ord, qfmt: t.qfmt, afmt: t.afmt, bqfmt: '', bafmt: '', did: null })),
    flds: m.fields.map((name, ord) => ({ name, ord, sticky: false, rtl: false, font: 'Arial', size: 20, media: [] })),
    css: CSS,
    latexPre: '\\documentclass[12pt]{article}\n\\special{papersize=3in,5in}\n\\usepackage[utf8]{inputenc}\n\\usepackage{amssymb,amsmath}\n\\pagestyle{empty}\n\\setlength{\\parindent}{0in}\n\\begin{document}\n',
    latexPost: '\\end{document}',
    latexsvg: false,
    req: m.templates.map((_, ord) => [ord, 'any', [m.type === 1 ? 0 : ord === 1 ? 1 : 0]]),
    tags: [],
    vers: [],
  };
}

function deckJson(id: number, name: string, now: number) {
  return {
    id,
    name,
    desc: '',
    mod: now,
    usn: -1,
    collapsed: false,
    browserCollapsed: false,
    newToday: [0, 0],
    revToday: [0, 0],
    lrnToday: [0, 0],
    timeToday: [0, 0],
    conf: 1,
    dyn: 0,
    extendNew: 0,
    extendRev: 0,
  };
}

const DCONF = {
  1: {
    id: 1,
    name: 'Default',
    replayq: true,
    lapse: { leechFails: 8, minInt: 1, delays: [10], leechAction: 0, mult: 0 },
    rev: { perDay: 200, fuzz: 0.05, ivlFct: 1, maxIvl: 36500, ease4: 1.3, bury: true, minSpace: 1 },
    timer: 0,
    maxTaken: 60,
    usn: 0,
    new: { perDay: 20, delays: [1, 10], separate: true, ints: [1, 4, 7], initialFactor: 2500, bury: true, order: 1 },
    mod: 0,
    autoplay: true,
  },
};

const CONF = {
  activeDecks: [1],
  curDeck: 1,
  newSpread: 0,
  collapseTime: 1200,
  timeLim: 0,
  estTimes: true,
  dueCounts: true,
  curModel: null,
  nextPos: 1,
  sortType: 'noteFld',
  sortBackwards: false,
  addToCur: true,
};

export async function buildApkg(cards: ExportCard[], now = new Date()): Promise<Uint8Array> {
  const nowSec = Math.floor(now.getTime() / 1000);
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(SCHEMA);
    const usedTypes = [...new Set(cards.map((c) => c.noteType))];
    const models = Object.fromEntries(usedTypes.map((t) => [APKG_MODELS[t].id, modelJson(APKG_MODELS[t], nowSec)]));
    const decks: Record<string, unknown> = { 1: deckJson(1, 'Default', nowSec) };
    for (const name of new Set(cards.map((c) => c.deck))) decks[deckId(name)] = deckJson(deckId(name), name, nowSec);

    db.prepare('INSERT INTO col VALUES (1, ?, ?, ?, 11, 0, 0, 0, ?, ?, ?, ?, ?)').run(
      nowSec,
      now.getTime(),
      now.getTime(),
      JSON.stringify(CONF),
      JSON.stringify(models),
      JSON.stringify(decks),
      JSON.stringify(DCONF),
      '{}',
    );

    const insertNote = db.prepare('INSERT INTO notes VALUES (?, ?, ?, ?, -1, ?, ?, ?, ?, 0, ?)');
    const insertCard = db.prepare('INSERT INTO cards VALUES (?, ?, ?, ?, ?, -1, 0, 0, ?, 0, 0, 0, 0, 0, 0, 0, 0, ?)');
    // IDs only need to be unique within the file; Anki matches notes by GUID.
    let nextId = now.getTime();
    cards.forEach((c, position) => {
      const fields = cardToFields(c);
      const sortField = stripHtml(fields[0]);
      const noteId = nextId++;
      insertNote.run(
        noteId,
        c.guid,
        APKG_MODELS[c.noteType].id,
        nowSec,
        ` ${ankiTags(c).join(' ')} `,
        fields.join('\x1f'),
        sortField,
        parseInt(sha1(sortField).slice(0, 8), 16),
        '',
      );
      for (const ord of cardOrds(c.noteType, c.front)) insertCard.run(nextId++, noteId, deckId(c.deck), ord, nowSec, position, '');
    });

    const zip = new JSZip();
    zip.file('collection.anki2', db.serialize());
    zip.file('media', '{}');
    return await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  } finally {
    db.close();
  }
}
