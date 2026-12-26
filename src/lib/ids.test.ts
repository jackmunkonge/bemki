import { expect, it } from 'vitest';
import { newGuid, token } from './ids';

it('makes URL-safe tokens of the asked length, without look-alike characters', () => {
  expect(token()).toHaveLength(24);
  expect(token(500)).toMatch(/^[a-zA-Z0-9]{500}$/);
  expect(token(500)).not.toMatch(/[l01IO]/);
});

it('makes a new GUID each time', () => {
  expect(newGuid()).toMatch(/^bk-\w{14}$/);
  expect(new Set(Array.from({ length: 200 }, newGuid)).size).toBe(200);
});
