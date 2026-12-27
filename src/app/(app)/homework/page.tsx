import { Paper } from '@mantine/core';
import { EmptyState } from '@/components/EmptyState';
import { NewHomeworkButton } from '@/components/homework/HomeworkForm';
import { HomeworkList } from '@/components/homework/HomeworkList';
import { PageHeader } from '@/components/PageHeader';
import { addDays, formatShortDate, isoDateOf, todayISO } from '@/lib/dates';
import { getI18n } from '@/lib/i18n/server';
import { classScope } from '@/lib/services/classes';
import { homeworkAbout, homeworkList, memberNames } from '@/lib/services/homework';
import { canManageHomework, requireUser } from '@/lib/session';
import { timeZone } from '@/lib/time-zone';

export const metadata = { title: 'Homework' };

export default async function HomeworkPage() {
  const tz = await timeZone();
  const user = await requireUser();
  const { t, locale } = await getI18n(user.locale);
  const { classes, current, courseIds } = await classScope(user);
  const teacher = user.role === 'teacher';
  const today = todayISO(tz);
  const { open, done, doneCount } = await homeworkList(courseIds);

  const due = open.filter((h) => h.dueDate <= addDays(today, 6)).length;
  const next = open.find((h) => h.dueDate >= today && h.dueDate <= addDays(today, 6));
  // A student sets homework for the class they are looking at.
  const own = current ? [current] : classes;
  const students = teacher && own.length === 1 ? await memberNames(own[0].id, 'student') : [];
  const action = canManageHomework(user) && own.length > 0 && (
    <NewHomeworkButton
      key={current?.id}
      courses={own.map(({ id, code }) => ({ id, code }))}
      about={own.length === 1 ? homeworkAbout(t, t(`courses.${own[0].code}`), { teacher, teacherName: own[0].name, students }) : undefined}
      defaultDue={addDays(today, 7)}
    />
  );
  const items = [
    ...open.map((h) => ({ id: h.id, title: h.title, status: h.status, dueDate: h.dueDate, doneDate: null, handedIn: false, doneAt: 0 })),
    ...done.map(({ hw, handedInAt }) => ({ id: hw.id, title: hw.title, status: hw.status, dueDate: hw.dueDate, doneDate: isoDateOf(handedInAt ?? hw.updatedAt, tz), handedIn: !!handedInAt, doneAt: (handedInAt ?? hw.updatedAt).getTime() })),
  ];

  return (
    <>
      <PageHeader
        title={t('homework.title')}
        subtitle={
          teacher
            ? t('homework.teacherSubtitle')
            : !due
              ? t('homework.subtitleClear')
              : next
                ? t('homework.subtitleNext', { count: due, date: formatShortDate(next.dueDate, locale) })
                : t('homework.subtitle', { count: due })
        }
        action={items.length > 0 && action}
      />
      {items.length === 0 ? (
        <Paper>
          <EmptyState text={t('homework.empty')} action={action} />
        </Paper>
      ) : (
        <HomeworkList key={current?.id} items={items} doneCount={doneCount} today={today} teacher={teacher} teacherName={current?.name ?? null} />
      )}
    </>
  );
}
