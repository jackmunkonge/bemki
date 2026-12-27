import type { CourseCode } from '@/db/schema';

/** Cookie holding the course code of the class the student is looking at. */
export const CLASS_COOKIE = 'class';

/** A course as the class switcher shows it. */
export type ClassOption = {
  id: string;
  code: CourseCode;
  deckPrefix: string;
  /** The teacher's first name, the name stored for a teacher with no account, or null (the language is shown). */
  name: string | null;
};

/** The class to show: the one asked for if it is theirs, else their first. */
export function pickClass<C extends { code: CourseCode }>(classes: C[], wanted: string | undefined): C | null {
  return classes.find((c) => c.code === wanted) ?? classes[0] ?? null;
}
