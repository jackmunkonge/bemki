// Checks that the ICM layer points at things that exist:
// - every [[note]] link names a note in map/objects or map/processes
// - every relative markdown link resolves to a file or folder
// - every path a map note lists under "## Files" exists
// - every map note has Files, Used by and Rules sections
// Run: npm run check:links
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { readNotes, ROOT, wikiLinks } from './map-notes';

const SCAN = ['AGENTS.md', 'README.md', 'PLAN.md', '_shared', '_templates', 'decisions', 'map', 'workflows', 'incidents'];

function markdownFiles(p: string): string[] {
  const abs = join(ROOT, p);
  if (!existsSync(abs)) return [];
  if (statSync(abs).isFile()) return p.endsWith('.md') ? [p] : [];
  return readdirSync(abs).flatMap((f) => markdownFiles(join(p, f)));
}

const notes = readNotes();
const names = new Set(notes.map((n) => n.name));
const problems: string[] = [];

for (const file of SCAN.flatMap(markdownFiles)) {
  // Code spans and fenced blocks may show link syntax as an example.
  const md = readFileSync(join(ROOT, file), 'utf8')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[^`\n]*`/g, '');
  for (const name of wikiLinks(md)) if (!names.has(name)) problems.push(`${file}: [[${name}]] is not a map note`);
  for (const m of md.matchAll(/\]\(([^)\s]+)\)/g)) {
    const target = m[1].split('#')[0];
    if (!target || /^[a-z]+:/i.test(target)) continue;
    if (!existsSync(join(ROOT, dirname(file), decodeURI(target)))) problems.push(`${file}: link to ${target} goes nowhere`);
  }
}

for (const note of notes) {
  const md = readFileSync(join(ROOT, note.path), 'utf8');
  for (const heading of ['Files', 'Used by', 'Rules']) {
    if (!new RegExp(`^## ${heading}$`, 'm').test(md)) problems.push(`${note.path}: no "## ${heading}" section`);
  }
  if (note.files.length === 0) problems.push(`${note.path}: lists no files`);
  for (const f of note.files) if (!existsSync(join(ROOT, f))) problems.push(`${note.path}: ${f} doesn't exist`);
}

if (problems.length) {
  for (const p of problems) console.error(p);
  console.error(`\n${problems.length} broken link${problems.length === 1 ? '' : 's'}. Fix the note, or the link, in the same change.`);
  process.exit(1);
}
console.log(`Links OK: ${notes.length} map notes.`);
