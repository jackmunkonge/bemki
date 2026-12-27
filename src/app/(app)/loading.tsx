import classes from '@/components/loading.module.css';

/** Grey shapes where a page will be. They only show when it takes longer than 300 ms. */
export default function Loading() {
  return (
    <div className={classes.page} aria-busy="true">
      <div className={classes.header}>
        <i style={{ width: 200, height: 20 }} />
        <i style={{ width: 140, height: 12 }} />
      </div>
      <div className={classes.card}>
        <i style={{ height: 180 }} />
        <i style={{ height: 48 }} />
      </div>
      <div className={classes.card}>
        <i style={{ width: 120, height: 16 }} />
        <i style={{ height: 12 }} />
        <i style={{ width: '70%', height: 12 }} />
        <i style={{ height: 12 }} />
        <i style={{ width: '55%', height: 12 }} />
      </div>
      <div className={classes.card}>
        <i style={{ width: 120, height: 16 }} />
        <i style={{ height: 32 }} />
      </div>
    </div>
  );
}
