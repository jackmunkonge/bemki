import type { CourseCode } from '@/db/schema';
import { COURSE_FLAG } from '@/lib/courses';
import { Badge } from '@mantine/core';

/** Tight spots use the flag (🇧🇷 / 🇿🇲) in a neutral pill, never two colours. */
export function CourseFlag({ code, count, title }: { code: CourseCode; count?: number; title?: string }) {
  return (
    <Badge variant="light" title={title} className="tabular" style={{ flexShrink: 0 }}>
      {COURSE_FLAG[code]}
      {count !== undefined ? ` ${count}` : ''}
    </Badge>
  );
}
