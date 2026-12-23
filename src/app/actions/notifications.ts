'use server';
import { revalidatePath } from 'next/cache';
import { markRead } from '@/lib/services/notifications';
import { actionUser } from '@/lib/session';

export async function markNotificationsRead(ids?: string[]) {
  const user = await actionUser();
  await markRead(user.id, ids);
  revalidatePath('/', 'layout');
}
