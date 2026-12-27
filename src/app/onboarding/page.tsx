import { redirect } from 'next/navigation';
import { dictionaries, resolveLocale } from '@/lib/i18n/server';
import { currentUser } from '@/lib/session';
import { OnboardingFlow } from './OnboardingFlow';

export const metadata = { title: 'Welcome' };

export default async function OnboardingPage() {
  const user = await currentUser();
  if (!user) redirect('/sign-in');
  if (user.onboardingCompleted) redirect('/');
  const initial = await resolveLocale(user.locale);
  return <OnboardingFlow mode={user.role} initialLocale={initial} dictionaries={dictionaries} />;
}
