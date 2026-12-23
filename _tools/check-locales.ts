// Checks that every language file has exactly the same keys as en.ts, and
// that each string uses the same {variables}. The compiler checks the keys
// too; this also catches variable mismatches. Run: npm run check:locales
import { en } from '../src/lib/i18n/en';
import { pt } from '../src/lib/i18n/pt';

type Tree = { [k: string]: string | Tree };
function flatten(t: Tree, prefix = ''): Map<string, string> {
  const out = new Map<string, string>();
  for (const [k, v] of Object.entries(t)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') out.set(key, v);
    else for (const [kk, vv] of flatten(v, key)) out.set(kk, vv);
  }
  return out;
}
const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

const base = flatten(en as unknown as Tree);
let problems = 0;
for (const [name, dict] of [['pt', pt]] as const) {
  const other = flatten(dict as unknown as Tree);
  for (const k of base.keys()) if (!other.has(k)) (problems++, console.error(`${name}: missing ${k}`));
  for (const k of other.keys()) if (!base.has(k)) (problems++, console.error(`${name}: extra ${k}`));
  for (const [k, v] of base) {
    const o = other.get(k);
    if (o !== undefined && vars(v) !== vars(o)) (problems++, console.error(`${name}: ${k} uses {${vars(o)}}, en uses {${vars(v)}}`));
  }
}
if (problems) process.exit(1);
console.log(`Locales match: ${base.size} keys`);
