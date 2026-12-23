import { LinkAnchor, LinkButton } from '@/components/links';
import { Button } from '@mantine/core';
import { AuthFrame } from '@/components/AuthFrame';
import { SetupForm } from '@/components/AuthForms';
import { getI18n } from '@/lib/i18n/server';
import { userCount } from '@/lib/services/accounts';

export const metadata = { title: 'Set up' };

export default async function SetupPage() {
  const { t } = await getI18n();
  if ((await userCount()) > 0) {
    return (
      <AuthFrame title={t('auth.setupTitle')} subtitle={t('auth.setupDone')}>
        <LinkButton href="/sign-in" fullWidth>
          {t('auth.signIn')}
        </LinkButton>
      </AuthFrame>
    );
  }
  return (
    <AuthFrame eyebrow={t('auth.stepOf', { step: 1 })} title={t('auth.setupTitle')} subtitle={t('auth.setupSubtitle')}>
      <SetupForm />
    </AuthFrame>
  );
}
