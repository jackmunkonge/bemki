import { describe, expect, it } from 'vitest';
import { dragOutcome, dragTilt } from './motion';

describe('dragging a card', () => {
  it('tilts with the finger, up to 6 degrees', () => {
    expect(dragTilt(48)).toBe(3);
    expect(dragTilt(500)).toBe(6);
    expect(dragTilt(-500)).toBe(-6);
  });
  it('acts only from 96 px', () => {
    expect(dragOutcome(95)).toBeNull();
    expect(dragOutcome(96)).toBe('approve');
    expect(dragOutcome(-96)).toBe('skip');
  });
});
