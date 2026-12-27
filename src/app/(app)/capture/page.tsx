import { Paper } from '@mantine/core';
import { and, asc, desc, eq, ne } from 'drizzle-orm';
import { BatchActions } from '@/components/capture/BatchActions';
import { ReadingQueue, type QueueGroup } from '@/components/capture/ReadingQueue';
import { Uploader } from '@/components/capture/Uploader';
import { SwitchButton } from '@/components/ClassSwitcher';
import columns from '@/components/columns.module.css';
import { EmptyState } from '@/components/EmptyState';
import { PageHeader } from '@/components/PageHeader';
import { Section } from '@/components/Section';
import { Steps } from '@/components/Steps';
import { db, schema } from '@/db';
import { daysBetween, formatShortDate, isoDateOf, todayISO } from '@/lib/dates';
import { getI18n } from '@/lib/i18n/server';
import { classScope } from '@/lib/services/classes';
import { requireStudent } from '@/lib/session';
import { storage } from '@/lib/storage';
import { timeZone } from '@/lib/time-zone';

export const metadata = { title: 'Capture' };

export default async function CapturePage() {
  const tz = await timeZone();
  const user = await requireStudent();
  const { t, locale } = await getI18n(user.locale);
  const { classes, current } = await classScope(user);

  // Only Chibemba is taught from slides. The other class has nothing to capture.
  if (current?.code !== 'bemba') {
    const bemba = classes.find((c) => c.code === 'bemba');
    const lang = t(`courses.${current?.code ?? 'pt-br'}`);
    return (
      <>
        <PageHeader title={t('capture.title')} />
        <Paper>
          <EmptyState
            text={current?.name ? t('capture.otherClass', { name: current.name, lang }) : t('capture.otherClassNoName', { lang })}
            action={bemba && <SwitchButton code="bemba" name={bemba.name ?? t('courses.bemba')} />}
          />
        </Paper>
      </>
    );
  }

  const waiting = await db
    .select({ a: schema.sourceArtifact, date: schema.lesson.date })
    .from(schema.sourceArtifact)
    .innerJoin(schema.lesson, eq(schema.lesson.id, schema.sourceArtifact.lessonId))
    .where(and(eq(schema.sourceArtifact.courseId, current.id), ne(schema.sourceArtifact.status, 'read')))
    .orderBy(desc(schema.lesson.date), asc(schema.sourceArtifact.createdAt));
  const today = todayISO(tz);
  const uploaded = (at: Date) => {
    const date = isoDateOf(at, tz);
    const days = daysBetween(date, today);
    return days === 0 ? t('capture.uploadedToday') : days === 1 ? t('capture.uploadedYesterday') : t('capture.uploadedOn', { date: formatShortDate(date, locale) });
  };
  const groups: QueueGroup[] = [];
  for (const { a, date } of waiting) {
    let group = groups.find((g) => g.date === date);
    if (!group) groups.push((group = { date, label: formatShortDate(date, locale), uploaded: '', slides: [] }));
    group.uploaded = uploaded(a.createdAt);
    group.slides.push({ id: a.id, url: await storage().presignGet(a.storageKey), name: a.filename, inBatch: a.status === 'in_batch' });
  }

  const steps = (['download', 'run', 'import'] as const).map((s) => ({ title: t(`capture.steps.${s}`), hint: t(`capture.steps.${s}Hint`) }));
  return (
    <>
      <PageHeader
        title={t('capture.title')}
        subtitle={waiting.length ? t('capture.subtitle', { count: waiting.length }) : t('capture.queueEmpty')}
        action={<BatchActions waiting={waiting.length} primary />}
      />
      <div className={columns.columns}>
        <Section title={t('capture.queue')} description={waiting.length ? t('capture.queueDesc', { count: waiting.length }) : t('capture.queueEmpty')}>
          {groups.length > 0 && <ReadingQueue groups={groups} />}
        </Section>
        <div className={columns.stack}>
          <Section title={t('capture.upload')} description={t('capture.uploadDesc')}>
            <Uploader defaultDate={today} />
          </Section>
          <Section title={t('capture.howTitle')}>
            <Steps steps={steps} />
          </Section>
        </div>
      </div>
    </>
  );
}
