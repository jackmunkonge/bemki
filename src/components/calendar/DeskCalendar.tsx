'use client';
import { useState } from 'react';
import classes from './calendar.module.css';

type Page = { month: string; day: string; weekday: string };

function PageFace({ month, day, weekday }: Page) {
  return (
    <>
      <div className={classes.month}>{month}</div>
      <div className={classes.day}>{day}</div>
      <div className={classes.weekday}>{weekday}</div>
    </>
  );
}

/** A tear-off desk calendar page for a class. `sm` is the dashboard's, `lg` the calendar page's. When the class changes day, the old page tears off. */
export function DeskCalendar({ month, day, weekday, size = 'lg' }: Page & { size?: 'sm' | 'lg' }) {
  const [shown, setShown] = useState<Page>({ month, day, weekday });
  const [torn, setTorn] = useState<Page | null>(null);
  if (shown.month !== month || shown.day !== day) {
    setTorn(shown);
    setShown({ month, day, weekday });
  }
  return (
    <div className={classes.desk} data-size={size} aria-hidden>
      <div className={classes.page}>
        <PageFace {...shown} />
      </div>
      {torn && (
        <div key={`${torn.month}${torn.day}`} className={`${classes.page} ${classes.torn}`} onAnimationEnd={() => setTorn(null)}>
          <PageFace {...torn} />
        </div>
      )}
    </div>
  );
}

/** The same page with nothing on it. */
export function BlankDeskCalendar() {
  return (
    <div className={classes.desk} data-size="lg" aria-hidden>
      <div className={classes.page}>
        <div className={classes.month}>{' '}</div>
        <div className={classes.day}>{' '}</div>
        <div className={classes.weekday}>{' '}</div>
      </div>
    </div>
  );
}
