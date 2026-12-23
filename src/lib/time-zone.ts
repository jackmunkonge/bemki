import 'server-only';
import { cookies } from 'next/headers';
import { cache } from 'react';
import { TIME_ZONE_COOKIE } from './client-dates';
import { ENVIRONMENT_TIME_ZONE, isValidTimeZone } from './dates';

/**
 * The user's time zone, as their browser reported it in a cookie (see
 * TimeZoneCookie). Before the first report, the server's own time zone.
 */
export const timeZone = cache(async (): Promise<string> => {
  const tz = (await cookies()).get(TIME_ZONE_COOKIE)?.value;
  return tz && isValidTimeZone(tz) ? tz : ENVIRONMENT_TIME_ZONE;
});
