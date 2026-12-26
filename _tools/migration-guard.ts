// Finds SQL in drizzle/*.sql that deletes data, so it can't reach production by accident.
// A statement is allowed when its chunk (between `--> statement-breakpoint` markers) carries
// a `-- destructive-ok: <reason>` comment. Used by `npm run check:migrations` and scripts/migrate.ts.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const DESTRUCTIVE: [RegExp, string][] = [
  [/\bDROP\s+TABLE\b/i, 'DROP TABLE'],
  [/\bDROP\s+COLUMN\b/i, 'DROP COLUMN'],
  [/\bDROP\s+TYPE\b/i, 'DROP TYPE'],
  [/\bDROP\s+SCHEMA\b/i, 'DROP SCHEMA'],
  [/\bTRUNCATE\b/i, 'TRUNCATE'],
  [/\bDELETE\s+FROM\b/i, 'DELETE FROM'],
];
// The reason must be on the marker's own line, or the SQL below it would count as one.
const ALLOW = /--[^\S\r\n]*destructive-ok:[^\S\r\n]*\S/i;

export type Finding = { file: string; statement: string; kind: string };

export function findDestructive(folder = 'drizzle'): Finding[] {
  const findings: Finding[] = [];
  const files = readdirSync(folder).filter((f) => f.endsWith('.sql')).sort();
  for (const file of files) {
    const chunks = readFileSync(path.join(folder, file), 'utf8').split('--> statement-breakpoint');
    for (const chunk of chunks) {
      if (ALLOW.test(chunk)) continue;
      // Ignore comments when matching, so a comment that mentions DROP TABLE isn't flagged.
      const code = chunk.replace(/--[^\n]*/g, '');
      for (const [re, kind] of DESTRUCTIVE) {
        if (re.test(code)) findings.push({ file, statement: code.trim().split('\n')[0], kind });
      }
    }
  }
  return findings;
}

export function describe(findings: Finding[]): string {
  return [
    'These migration statements delete data:',
    ...findings.map((f) => `  ${f.file}: ${f.kind} in: ${f.statement}`),
    '',
    'If that is intended, put `-- destructive-ok: <why>` on the line above the statement.',
    'See workflows/database-migration/README.md.',
  ].join('\n');
}
