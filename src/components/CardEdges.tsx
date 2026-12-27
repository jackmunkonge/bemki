import classes from './edges.module.css';

const MAX_EDGES = 60;
const SWEEP_MS = 400;

/**
 * Approved cards seen edge-on, one line per card up to `max`. Exporting sweeps
 * them out, left to right; sending to Anki takes one away per card sent.
 */
export function CardEdges({ count, max = MAX_EDGES, height = 32, sweeping = false, sent = 0 }: { count: number; max?: number; height?: number; sweeping?: boolean; sent?: number }) {
  const n = Math.min(count, max);
  const gone = count ? Math.floor((sent / count) * n) : 0;
  return (
    <div className={classes.edges} data-sweeping={sweeping || undefined} style={{ height }} aria-hidden>
      {Array.from({ length: n }, (_, i) => (
        <span key={i} data-sent={i < gone || undefined} style={{ animationDelay: sweeping ? `${Math.round((i / Math.max(n, 1)) * (SWEEP_MS - 160))}ms` : undefined }} />
      ))}
    </div>
  );
}
