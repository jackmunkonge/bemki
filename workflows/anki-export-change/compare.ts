// Step 2 and 3 of the Anki export change workflow.
//   npm run anki:compare            builds the sample deck into out/ and compares it with known-good/
//   npm run anki:compare -- --accept   after reviewing the differences, makes out/ the new known-good
// Fails, even with --accept, if a GUID or a Bemki note type ID changed.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildSample, diff, hardProblems, KNOWN_GOOD, readKnownGood, type SampleFiles } from './sample';

const accept = process.argv.includes('--accept');
const files = await buildSample();
const knownGood = readKnownGood();

const out = join(import.meta.dirname, 'out');
mkdirSync(out, { recursive: true });
for (const [name, content] of Object.entries(files)) writeFileSync(join(out, name), content);

const hard = hardProblems(files, knownGood);
if (hard.length) {
  for (const p of hard) console.error(`✗ ${p}`);
  console.error('\nThese break re-imports into Anki. Fix the code; known-good was not changed.');
  process.exit(1);
}

const changes = knownGood
  ? (Object.keys(files) as (keyof SampleFiles)[]).flatMap((name) => diff(knownGood[name], files[name], name))
  : ['known-good/ is empty'];

if (changes.length === 0) {
  console.log('✓ The sample deck is the same as known-good. GUIDs and note type IDs are unchanged.');
} else if (accept) {
  mkdirSync(KNOWN_GOOD, { recursive: true });
  for (const [name, content] of Object.entries(files)) writeFileSync(join(KNOWN_GOOD, name), content);
  console.log(`✓ known-good/ updated (${changes.length} change${changes.length === 1 ? '' : 's'}). GUIDs and note type IDs are unchanged.`);
} else {
  for (const c of changes) console.log(c);
  console.error(`\n${changes.length} difference${changes.length === 1 ? '' : 's'} from known-good. The new files are in out/.`);
  console.error('If every difference is intended, import out/ into a test Anki profile (step 3), then run: npm run anki:compare -- --accept');
  process.exit(1);
}
