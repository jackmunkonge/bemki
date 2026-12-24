import { assertCourseAccess, currentUser } from '@/lib/session';
import { sessionById, singleEventIcs } from '@/lib/services/calendar';

/** "Add to calendar": one class as a file, with the same UID as in the feed. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return new Response('Not signed in', { status: 401 });
  const s = await sessionById((await params).id);
  if (!s) return new Response('Not found', { status: 404 });
  try {
    await assertCourseAccess(user.id, s.courseId);
  } catch {
    return new Response('Not found', { status: 404 });
  }
  return new Response(await singleEventIcs(s, user), {
    headers: {
      'content-type': 'text/calendar; charset=utf-8',
      'content-disposition': `attachment; filename="bemki-class-${s.startsAt.toISOString().slice(0, 10)}.ics"`,
      'cache-control': 'no-store',
    },
  });
}
