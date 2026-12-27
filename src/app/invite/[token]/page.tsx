import { AuthFrame } from '@/components/AuthFrame';
import { InviteForm } from '@/components/AuthForms';
import { LinkButton } from '@/components/links';
import { getI18n } from '@/lib/i18n/server';
import { findUsableInvite } from '@/lib/services/accounts';

export const metadata = { title: 'Join' };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { t } = await getI18n();
  const found = await findUsableInvite(token);
  if (!found) {
    return (
      <AuthFrame title={t('auth.linkGone')} subtitle={t('auth.inviteInvalid')} mode="teacher">
        <LinkButton href="/sign-in" variant="light" fullWidth>
          {t('auth.goToSignIn')}
        </LinkButton>
      </AuthFrame>
    );
  }
  return (
    <AuthFrame
      mode="teacher"
      eyebrow={t('auth.stepOf', { step: 1 })}
      title={t('auth.inviteTitle')}
      subtitle={t('auth.inviteSubtitle', { course: t(`courses.${found.course.code}`) })}
    >
      <InviteForm token={token} />
    </AuthFrame>
  );
}
