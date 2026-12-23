/** Cookie in which the browser reports its IANA time zone to the server. */
export const TIME_ZONE_COOKIE = 'tz';

/** Today's date (YYYY-MM-DD) on this device. */
export function todayLocalISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
