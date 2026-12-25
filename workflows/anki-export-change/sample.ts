// Builds the sample deck in every file format and compares it with the
// known-good copy. Used by compare.ts (the workflow's script) and by
// compare.test.ts (the same check in CI).
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import JSZip from 'jszip';
import type { ExportCard } from '../../src/lib/anki/csv';

const DIR = import.meta.dirname;
export const KNOWN_GOOD = join(DIR, 'known-good');
/** A fixed time, so the files only change when the code does. */
const NOW = new Date('2026-01-01T12:00:00Z');

export const sampleCards = (): ExportCard[] => JSON.parse(readFileSync(join(DIR, 'sample-cards.json'), 'utf8'));

/** The parts of an .apkg that Anki reads, without timestamps or row IDs. */
type ApkgDump = {
  models: { id: string; name: string; type: number; fields: string[]; templates: { name: string; qfmt: string; afmt: string }[] }[];
  decks: { id: string; name: string }[];
  notes: { guid: string; model: string; fields: string[]; tags: string }[];
  cards: { guid: string; ord: number; deck: string }[];
};

async function dumpApkg(bytes: Uint8Array): Promise<ApkgDump> {
  const zip = await JSZip.loadAsync(bytes);
  const file = join(mkdtempSync(join(tmpdir(), 'bemki-apkg-')), 'collection.anki2');
  writeFileSync(file, await zip.file('collection.anki2')!.async('uint8array'));
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const col = db.prepare('SELECT models, decks FROM col').get() as { models: string; decks: string };
    type M = { id: number; name: string; type: number; flds: { name: string }[]; tmpls: { name: string; qfmt: string; afmt: string }[] };
    const models = Object.values(JSON.parse(col.models) as Record<string, M>);
    const decks = Object.values(JSON.parse(col.decks) as Record<string, { id: number; name: string }>);
    const modelName = new Map(models.map((m) => [m.id, m.name]));
    const deckName = new Map(decks.map((d) => [d.id, d.name]));
    const notes = db.prepare('SELECT id, guid, mid, flds, tags FROM notes ORDER BY id').all() as { id: number; guid: string; mid: number; flds: string; tags: string }[];
    const guidOf = new Map(notes.map((n) => [n.id, n.guid]));
    const cards = db.prepare('SELECT nid, ord, did FROM cards ORDER BY id').all() as { nid: number; ord: number; did: number }[];
    return {
      models: models
        .map((m) => ({ id: String(m.id), name: m.name, type: m.type, fields: m.flds.map((f) => f.name), templates: m.tmpls.map(({ name, qfmt, afmt }) => ({ name, qfmt, afmt })) }))
        .sort((a, b) => a.id.localeCompare(b.id)),
      decks: decks.map((d) => ({ id: String(d.id), name: d.name })).sort((a, b) => a.name.localeCompare(b.name)),
      notes: notes.map((n) => ({ guid: n.guid, model: modelName.get(n.mid) ?? `missing ${n.mid}`, fields: n.flds.split('\x1f'), tags: n.tags })),
      cards: cards.map((c) => ({ guid: guidOf.get(c.nid) ?? `missing ${c.nid}`, ord: c.ord, deck: deckName.get(c.did) ?? `missing ${c.did}` })),
    };
  } finally {
    db.close();
  }
}

export type SampleFiles = { 'sample.csv': string; 'sample-apkg.json': string };

export async function buildSample(): Promise<SampleFiles> {
  const { buildAnkiCsv } = await import('../../src/lib/anki/csv');
  const { buildApkg } = await import('../../src/lib/anki/apkg');
  const cards = sampleCards();
  return {
    'sample.csv': buildAnkiCsv(cards),
    'sample-apkg.json': JSON.stringify(await dumpApkg(await buildApkg(cards, NOW)), null, 2) + '\n',
  };
}

/** GUIDs as each format writes them, in order. */
function guids(files: SampleFiles): { csv: string[]; apkg: string[] } {
  const csv = files['sample.csv']
    .split('\n')
    .filter((l) => l && !l.startsWith('#'))
    .map((l) => JSON.parse(l.slice(0, l.indexOf('",') + 1)) as string);
  const apkg = (JSON.parse(files['sample-apkg.json']) as ApkgDump).notes.map((n) => n.guid);
  return { csv, apkg };
}

/**
 * Problems that no export change may cause, whatever the known-good copy
 * says: a card's GUID changed, or a Bemki note type's ID changed.
 */
export function hardProblems(files: SampleFiles, knownGood: SampleFiles | null): string[] {
  const problems: string[] = [];
  const expected = sampleCards().map((c) => c.guid);
  const got = guids(files);
  for (const [format, list] of Object.entries(got)) {
    if (JSON.stringify(list) !== JSON.stringify(expected)) problems.push(`${format}: GUIDs are ${list.join(', ')}; expected ${expected.join(', ')}`);
  }
  if (knownGood) {
    const ids = (f: SampleFiles) => new Map((JSON.parse(f['sample-apkg.json']) as ApkgDump).models.map((m) => [m.name, m.id]));
    const before = ids(knownGood);
    for (const [name, id] of ids(files)) {
      if (before.has(name) && before.get(name) !== id) problems.push(`apkg: note type "${name}" changed ID from ${before.get(name)} to ${id}`);
    }
  }
  return problems;
}

export function readKnownGood(): SampleFiles | null {
  const csv = join(KNOWN_GOOD, 'sample.csv');
  const apkg = join(KNOWN_GOOD, 'sample-apkg.json');
  if (!existsSync(csv) || !existsSync(apkg)) return null;
  return { 'sample.csv': readFileSync(csv, 'utf8'), 'sample-apkg.json': readFileSync(apkg, 'utf8') };
}

/** Line-by-line differences, enough to see what changed. */
export function diff(before: string, after: string, label: string): string[] {
  const a = before.split('\n');
  const b = after.split('\n');
  const out: string[] = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i] !== b[i]) out.push(`${label}:${i + 1}\n  - ${a[i] ?? '(none)'}\n  + ${b[i] ?? '(none)'}`);
  }
  return out;
}
