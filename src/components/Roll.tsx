'use client';
import { useState } from 'react';

/** A count that rolls down or up to its new value. */
export function Roll({ value }: { value: number }) {
  const [shown, setShown] = useState<{ now: number; before: number | null }>({ now: value, before: null });
  if (shown.now !== value) setShown({ now: value, before: shown.now });
  const dir = shown.before === null ? undefined : value < shown.before ? 'down' : 'up';
  return (
    <span className="roll tabular" data-dir={dir}>
      {shown.before !== null && (
        <span key={`out-${shown.before}-${value}`} data-out aria-hidden>
          {shown.before}
        </span>
      )}
      <span key={value} data-in>
        {value}
      </span>
    </span>
  );
}
