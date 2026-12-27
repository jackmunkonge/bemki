import { Paper } from '@mantine/core';
import { EmptyState } from '@/components/EmptyState';
import { LinkAnchor } from '@/components/links';
import { PageHeader } from '@/components/PageHeader';
import { getI18n } from '@/lib/i18n/server';

export default async function HomeworkGone() {
  const { t } = await getI18n();
  return (
    <>
      <PageHeader title={t('homework.title')} />
      <Paper>
        <EmptyState text={t('homework.notFound')} action={<LinkAnchor href="/homework">{t('homework.back')}</LinkAnchor>} />
      </Paper>
    </>
  );
}
