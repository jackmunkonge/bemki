// CI's copy of the workflow's check: the sample deck must match known-good,
// and no GUID or note type ID may change.
import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
const { buildSample, hardProblems, readKnownGood } = await import('./sample');

describe('Anki export sample deck', () => {
  it('keeps every GUID and note type ID', async () => {
    const files = await buildSample();
    expect(hardProblems(files, readKnownGood())).toEqual([]);
  });

  it('matches known-good (run npm run anki:compare to see why not)', async () => {
    const files = await buildSample();
    const knownGood = readKnownGood();
    expect(knownGood).not.toBeNull();
    expect(files['sample.csv']).toBe(knownGood!['sample.csv']);
    expect(files['sample-apkg.json']).toBe(knownGood!['sample-apkg.json']);
  });
});
