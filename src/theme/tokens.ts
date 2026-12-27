import type { CourseCode } from '@/db/schema';

/** Bemki design tokens. Source of truth: _shared/design.md (and the "Bemki" Figma variables). */
export const tokens = {
  brand: '#EE9475',
  ink: '#2B2622',
  inkMuted: '#6B625A',
  inkSubtle: '#A1978E',
  line: '#E7E0D6',
  paper: '#FAF7F2',
  surface: '#FFFDF9',
  sunken: '#F1ECE4',
  error: '#A8473C',
  success: '#5B7A56',
} as const;

export type Mode = 'student' | 'teacher';

/**
 * Each class tints the student view: these four tokens change, the accent and
 * text colours don't. The values are repeated in globals.css, which applies them.
 */
export const tints: Record<CourseCode, { paper: string; surface: string; sunken: string; line: string }> = {
  'pt-br': { paper: '#F1F5F8', surface: '#FCFDFE', sunken: '#E3EAF0', line: '#D8E1E8' },
  bemba: { paper: '#FBF5EA', surface: '#FFFDF8', sunken: '#F5ECDB', line: '#EBE0CC' },
};

/** Only the accent trio differs between Student and Teacher modes. */
export const accents: Record<Mode, { accent: string; strong: string; soft: string }> = {
  student: { accent: '#EE9475', strong: '#A9583B', soft: '#FBE6DD' },
  teacher: { accent: '#8DB39B', strong: '#4A6E57', soft: '#E2EEE5' },
};
