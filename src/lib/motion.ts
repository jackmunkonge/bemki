/** Length of the house spring (`--bemki-spring` in globals.css): stiffness 260, damping 26, mass 1. */
export const SPRING_MS = 380;

/** How far a card must be dragged before letting go approves or skips it. */
export const DRAG_THRESHOLD = 96;
const MAX_TILT = 6;

/** The tilt of a dragged card, in degrees: grows with the distance, up to 6. */
export function dragTilt(dx: number) {
  return Math.max(-MAX_TILT, Math.min(MAX_TILT, (dx / DRAG_THRESHOLD) * MAX_TILT));
}

/** What letting go at this distance does. */
export function dragOutcome(dx: number): 'approve' | 'skip' | null {
  if (dx >= DRAG_THRESHOLD) return 'approve';
  if (dx <= -DRAG_THRESHOLD) return 'skip';
  return null;
}
