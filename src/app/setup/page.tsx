import { AuthFrame } from '@/components/AuthFrame';
import { SetupForm } from '@/components/AuthForms';
import { LinkButton } from '@/components/links';
import { getI18n } from '@/lib/i18n/server';
import { userCount } from '@/lib/services/accounts';

export const metadata = { title: 'Set up' };

export default async function SetupPage() {
  const { t } = await getI18n();
  if ((await userCount()) > 0) {
    return (
      <AuthFrame title={t('auth.setupTitle')} subtitle={t('auth.setupDone')}>
        <LinkButton href="/sign-in" variant="light" fullWidth>
          {t('auth.goToSignIn')}
        </LinkButton>
      </AuthFrame>
    );
  }
  return (
    <AuthFrame title={t('auth.setupTitle')} subtitle={t('auth.setupSubtitle')}>
      <SetupForm />
    </AuthFrame>
  );
}
