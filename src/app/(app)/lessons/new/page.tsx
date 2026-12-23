import { redirect } from 'next/navigation';
import { Paper } from '@mantine/core';
import { PageHeader } from '@/components/PageHeader';
import { NewLessonForm } from '@/components/lessons/NewLessonForm';
import { todayISO } from '@/lib/dates';
import { timeZone } from '@/lib/time-zone';
import { getI18n } from '@/lib/i18n/server';
import { requireUser } from '@/lib/session';

export const metadata = { title: 'New lesson' };

export default async function NewLessonPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const tz = await timeZone();
  const user = await requireUser();
  if (user.role !== 'teacher') redirect('/lessons');
  const { t } = await getI18n(user.locale);
  const { date } = await searchParams;
  return (
    <>
      <PageHeader title={t('lessons.newLesson')} />
      <Paper p={{ base: 16, sm: 20 }} maw={420}>
        <NewLessonForm initialDate={date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : todayISO(tz)} />
      </Paper>
    </>
  );
}
