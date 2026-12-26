import { describe, expect, it } from 'vitest';
import { batchJsonSchema, batchPrompt, parseBatchResult } from './format';

const valid = {
  format: 'bemki-batch-result',
  version: 1,
  batchId: 'b1',
  screenshots: [{ id: 's1', text: 'Mwashibukeni', cards: [{ bemba: 'Mwashibukeni', english: 'Good morning' }] }],
};

describe('parseBatchResult', () => {
  it('accepts a valid result and fills defaults', () => {
    const r = parseBatchResult(JSON.stringify(valid));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.result.screenshots[0].cards[0]).toEqual({ bemba: 'Mwashibukeni', english: 'Good morning', notes: '', type: 'vocab' });
  });
  it('accepts JSON wrapped in a code fence', () => {
    expect(parseBatchResult('```json\n' + JSON.stringify(valid) + '\n```').ok).toBe(true);
  });
  it('rejects unknown versions', () => {
    const r = parseBatchResult(JSON.stringify({ ...valid, version: 2 }));
    expect(r).toEqual({ ok: false, error: 'unknown_version', version: 2 });
  });
  it('rejects other JSON and non-JSON', () => {
    expect(parseBatchResult('{"a":1}')).toMatchObject({ ok: false, error: 'wrong_format' });
    expect(parseBatchResult('nope')).toMatchObject({ ok: false, error: 'not_json' });
  });
  it('rejects cards with no English', () => {
    const bad = structuredClone(valid);
    bad.screenshots[0].cards[0].english = '';
    expect(parseBatchResult(JSON.stringify(bad))).toMatchObject({ ok: false, error: 'invalid' });
  });
  it('produces a JSON schema', () => {
    expect(batchJsonSchema()).toMatchObject({ type: 'object' });
  });
});

describe('batchPrompt', () => {
  it('names every screenshot, and its example passes the importer', () => {
    const prompt = batchPrompt('b1', ['s1', 's2']);
    expect(prompt).toContain('2 screenshots');
    expect(prompt).toContain('- s1\n- s2');
    const example = prompt.match(/```json\n([\s\S]*?)\n```/)![1];
    expect(parseBatchResult(example)).toMatchObject({ ok: true, result: { batchId: 'b1', screenshots: [{ id: 's1' }] } });
  });
});
