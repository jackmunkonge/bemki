'use server';
import { getI18n } from '@/lib/i18n/server';
import { classScope } from '@/lib/services/classes';
import { search, type SearchHit } from '@/lib/services/search';
import { actionUser } from '@/lib/session';

/** What the search panel shows: the class on screen for a student, all of a teacher's. */
export async function searchEverything(query: string): Promise<SearchHit[]> {
  const user = await actionUser();
  const [{ t, locale }, { courseIds }] = await Promise.all([getI18n(user.locale), classScope(user)]);
  return search(String(query).slice(0, 100), user, courseIds, t, locale);
}
