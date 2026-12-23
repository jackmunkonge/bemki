import { redirect } from 'next/navigation';
import { AuthFrame } from '@/components/AuthFrame';
import { SignInForm } from '@/components/AuthForms';
import { getI18n } from '@/lib/i18n/server';
import { userCount } from '@/lib/services/accounts';
import { currentUser } from '@/lib/session';

export const metadata = { title: 'Sign in' };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  if ((await userCount()) === 0) redirect('/setup');
  if (await currentUser()) redirect('/');
  const { t } = await getI18n();
  const { reset } = await searchParams;
  return (
    <AuthFrame title={t('auth.signInTitle')} subtitle={t('auth.signInSubtitle')}>
      <SignInForm resetDone={reset === '1'} />
    </AuthFrame>
  );
}
