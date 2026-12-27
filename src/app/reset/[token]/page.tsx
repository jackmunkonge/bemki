import { AuthFrame } from '@/components/AuthFrame';
import { ResetForm } from '@/components/AuthForms';
import { LinkButton } from '@/components/links';
import { getI18n } from '@/lib/i18n/server';
import { findUsableResetLink } from '@/lib/services/accounts';

export const metadata = { title: 'Reset password' };

export default async function ResetPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { t } = await getI18n();
  const found = await findUsableResetLink(token);
  if (!found) {
    return (
      <AuthFrame title={t('auth.linkGone')} subtitle={t('auth.resetInvalid')}>
        <LinkButton href="/sign-in" variant="light" fullWidth>
          {t('auth.goToSignIn')}
        </LinkButton>
      </AuthFrame>
    );
  }
  return (
    <AuthFrame title={t('auth.resetTitle')} subtitle={t('auth.resetSubtitle', { email: found.email })}>
      <ResetForm token={token} />
    </AuthFrame>
  );
}
