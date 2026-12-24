import { eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { feedFor } from '@/lib/services/calendar';

/**
 * The private calendar feed, /cal/<token>.ics. The token is the only secret:
 * anyone with the URL sees class times, so it can be reset from the calendar page.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const t = file.replace(/\.ics$/, '');
  if (!/^[A-Za-z0-9]{8,64}$/.test(t)) return new Response('Not found', { status: 404 });
  const [user] = await db.select().from(schema.user).where(eq(schema.user.calendarToken, t));
  if (!user) return new Response('Not found', { status: 404 });
  return new Response(await feedFor(user), {
    headers: {
      'content-type': 'text/calendar; charset=utf-8',
      'cache-control': 'private, max-age=300',
      'x-robots-tag': 'noindex',
    },
  });
}
