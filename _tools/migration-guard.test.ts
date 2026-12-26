import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';
import { describe as report, findDestructive } from './migration-guard';

function find(sql: string) {
  const folder = mkdtempSync(path.join(tmpdir(), 'migrations-'));
  writeFileSync(path.join(folder, '0001_x.sql'), sql);
  return findDestructive(folder);
}

it.each(['DROP TABLE "card";', 'ALTER TABLE "card" drop column "front";', 'DROP TYPE x;', 'DROP SCHEMA x;', 'TRUNCATE card;', 'DELETE FROM card;'])('flags %s', (sql) => {
  expect(find(sql)).toHaveLength(1);
});

it('allows safe SQL, and comments that mention a drop', () => {
  expect(find('-- not a DROP TABLE\nALTER TABLE "card" ADD COLUMN "x" text;')).toEqual([]);
});

it('allows a marked statement, but only that one', () => {
  const found = find('-- destructive-ok: unused\nDROP TABLE "a";\n--> statement-breakpoint\nDROP TABLE "b";');
  expect(found).toMatchObject([{ file: '0001_x.sql', kind: 'DROP TABLE', statement: 'DROP TABLE "b";' }]);
  expect(report(found)).toContain('0001_x.sql: DROP TABLE');
});

it('needs a reason after the marker', () => {
  expect(find('-- destructive-ok:\nDROP TABLE "a";')).toHaveLength(1);
  expect(find('-- destructive-ok: \r\nDROP TABLE "a";')).toHaveLength(1);
});
