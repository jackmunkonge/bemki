// npm run check:migrations: fails if a migration deletes data without a `-- destructive-ok:` comment.
import { describe, findDestructive } from './migration-guard';

const findings = findDestructive();
if (findings.length) {
  console.error(describe(findings));
  process.exit(1);
}
console.log('No unmarked destructive statements in drizzle/');
