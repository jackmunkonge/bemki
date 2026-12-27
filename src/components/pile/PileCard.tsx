import type { CourseCode, NoteType } from '@/db/schema';
import { cardFace } from '@/lib/anki/cards';
import { COURSE_FLAG } from '@/lib/courses';
import classes from './pile.module.css';

/** An index card: the front over the signature accent rule, then the back. */
export function PileCard({ front, back, noteType, code, rule }: { front: string; back: string; noteType?: NoteType; code: CourseCode; /** For a card being written: the rule waits for both sides, then draws across. */ rule?: 'waiting' | 'drawn' }) {
  const face = cardFace({ front, back, noteType });
  return (
    <div className={classes.index}>
      <div className={classes.head} data-rule={rule}>
        <span className={classes.front} data-long={face.front.length > 28 || undefined}>
          {face.front}
        </span>
        <span className={classes.flag} aria-hidden>
          {COURSE_FLAG[code]}
        </span>
      </div>
      <span className={classes.back}>{face.back}</span>
    </div>
  );
}
