import { House } from 'lucide-react';
import { LinkButton } from '@/components/links';
import { PageMessage } from '@/components/PageMessage';
import { getI18n } from '@/lib/i18n/server';
import { currentUser } from '@/lib/session';

export default async function NotFound() {
  const { t } = await getI18n((await currentUser())?.locale);
  return (
    <PageMessage
      title={t('errors.notFound')}
      action={
        <LinkButton href="/" variant="light" leftSection={<House size={16} strokeWidth={1.5} />}>
          {t('errors.goHome')}
        </LinkButton>
      }
    />
  );
}
