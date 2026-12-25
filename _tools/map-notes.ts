// Reads the ICM map: one note per data type (map/objects) and per flow
// (map/processes). Shared by check-links.ts and build-impact.ts.
import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';

export const ROOT = join(import.meta.dirname, '..');

export type Note = {
  name: string;
  kind: 'object' | 'process';
  path: string;
  title: string;
  /** Repo paths listed under "## Files", in order. */
  files: string[];
  /** Names in [[links]], in order, without repeats. */
  links: string[];
};

const section = (md: string, heading: string) => {
  const m = md.match(new RegExp(`^## ${heading}\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'm'));
  return m ? m[1] : '';
};

export const wikiLinks = (md: string) => [...new Set([...md.matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => m[1]))];

export function readNotes(): Note[] {
  const notes: Note[] = [];
  for (const [dir, kind] of [['objects', 'object'], ['processes', 'process']] as const) {
    const folder = join(ROOT, 'map', dir);
    for (const f of readdirSync(folder).filter((f) => f.endsWith('.md')).sort()) {
      const md = readFileSync(join(folder, f), 'utf8');
      const files = [...section(md, 'Files').matchAll(/^- `([^`]+)`/gm)].map((m) => m[1]);
      notes.push({
        name: basename(f, '.md'),
        kind,
        path: `map/${dir}/${f}`,
        title: md.match(/^# (.+)$/m)?.[1] ?? basename(f, '.md'),
        files,
        links: wikiLinks(md),
      });
    }
  }
  return notes;
}
