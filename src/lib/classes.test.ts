import { describe, expect, it } from 'vitest';
import { pickClass } from './classes';

describe('pickClass', () => {
  const both = [{ code: 'pt-br' as const }, { code: 'bemba' as const }];
  it('takes the class asked for', () => expect(pickClass(both, 'bemba')?.code).toBe('bemba'));
  it('falls back to the first for a missing or unknown class', () => {
    expect(pickClass(both, undefined)?.code).toBe('pt-br');
    expect(pickClass(both, 'klingon')?.code).toBe('pt-br');
  });
  it('never gives a class that is not theirs', () => expect(pickClass([both[0]], 'bemba')?.code).toBe('pt-br'));
  it('is null with no classes', () => expect(pickClass([], 'bemba')).toBeNull());
});
