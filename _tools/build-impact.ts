// Builds map/impact.md from the map notes: for each file, the notes to read
// before changing it; for each note, the notes that link to it.
// Run: npm run map:impact          rewrites map/impact.md
//      npm run map:impact -- --check  fails if map/impact.md is out of date
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readNotes, ROOT } from './map-notes';

const notes = readNotes();
const byFile = new Map<string, string[]>();
for (const n of notes) for (const f of n.files) byFile.set(f, [...(byFile.get(f) ?? []), n.name]);

const backlinks = new Map<string, string[]>();
for (const n of notes) for (const l of n.links) if (l !== n.name) backlinks.set(l, [...(backlinks.get(l) ?? []), n.name]);

const list = (xs: string[]) => [...new Set(xs)].sort().map((x) => `[[${x}]]`).join(', ');

const lines = [
  '# Impact: change X → check Y',
  '',
  'Built by `npm run map:impact` from the notes in `objects/` and `processes/`. Do not edit by hand: change a note, then rebuild. CI fails if this file is out of date.',
  '',
  '## Before changing a file, read',
  '',
  '| File | Notes |',
  '|---|---|',
  ...[...byFile.keys()].sort().map((f) => `| \`${f}\` | ${list(byFile.get(f)!)} |`),
  '',
  '## After changing what a note describes, also check',
  '',
  '| Note | Linked from |',
  '|---|---|',
  ...notes
    .map((n) => n.name)
    .sort()
    .map((name) => `| [[${name}]] | ${list(backlinks.get(name) ?? []) || '—'} |`),
  '',
];
const out = lines.join('\n');
const path = join(ROOT, 'map', 'impact.md');

if (process.argv.includes('--check')) {
  if (!existsSync(path) || readFileSync(path, 'utf8') !== out) {
    console.error('map/impact.md is out of date. Run npm run map:impact and commit the result.');
    process.exit(1);
  }
  console.log('map/impact.md is up to date.');
} else {
  writeFileSync(path, out);
  console.log(`Wrote map/impact.md: ${byFile.size} files, ${notes.length} notes.`);
}
