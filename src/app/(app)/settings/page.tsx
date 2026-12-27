import { Badge, Text } from '@mantine/core';
import { asc, eq } from 'drizzle-orm';
import columns from '@/components/columns.module.css';
import { CopyField } from '@/components/CopyField';
import { PageHeader } from '@/components/PageHeader';
import { Section } from '@/components/Section';
import classes from '@/components/settings/settings.module.css';
import { AdminFeatures, CalendarSwitch, MenuName, PasswordForm, Person, PersonWithReset, ProfileForm, RemoveTeacherButton, SignOutButton } from '@/components/settings/SettingsForms';
import { db, schema } from '@/db';
import { COURSE_FLAG } from '@/lib/courses';
import type { T } from '@/lib/i18n/core';
import { getI18n } from '@/lib/i18n/server';
import { ensureOpenInvite } from '@/lib/services/accounts';
import { requireUser } from '@/lib/session';

export const metadata = { title: 'Settings' };

export default async function SettingsPage() {
  const user = await requireUser();
  const { t, locale } = await getI18n(user.locale);

  const own = (
    <div className={columns.stack}>
      <Section title={t('settings.profile')} description={t('settings.profileDesc')}>
        <ProfileForm name={user.name} locale={user.locale ?? locale} />
      </Section>
      <Section title={t('settings.password')} description={t('settings.passwordDesc')}>
        <PasswordForm />
      </Section>
      {(user.isAdmin || user.adminPaused) && <AdminFeatures key={String(user.adminPaused)} paused={user.adminPaused} />}
      {!user.isAdmin && <SignOutButton />}
    </div>
  );

  return (
    <>
      <PageHeader title={t('settings.title')} subtitle={user.isAdmin && t('settings.subtitle')} />
      {user.isAdmin ? (
        <div className={columns.columns}>
          {own}
          <Admin userId={user.id} t={t} />
        </div>
      ) : (
        <div className={classes.single}>{own}</div>
      )}
    </>
  );
}

async function Admin({ userId, t }: { userId: string; t: T }) {
  const base = process.env.BETTER_AUTH_URL || 'http://localhost:3000';
  const [courses, teachers, people] = await Promise.all([
    db.select().from(schema.course).orderBy(asc(schema.course.code)),
    db
      .select({ courseId: schema.courseMembership.courseId, name: schema.user.name })
      .from(schema.courseMembership)
      .innerJoin(schema.user, eq(schema.user.id, schema.courseMembership.userId))
      .where(eq(schema.courseMembership.role, 'teacher')),
    db.select().from(schema.user).orderBy(asc(schema.user.createdAt)),
  ]);
  const rows = await Promise.all(
    courses
      .sort((a) => (a.code === 'pt-br' ? -1 : 1))
      .map(async (course) => {
        const teacher = teachers.find((x) => x.courseId === course.id);
        return { course, teacher, invite: teacher ? null : await ensureOpenInvite(course.id, userId) };
      }),
  );
  const mark = <Badge styles={{ root: { background: 'var(--bemki-sunken)', color: 'var(--bemki-ink)' } }}>{t('settings.admin')}</Badge>;

  return (
    <div className={columns.stack}>
      <Section title={t('settings.courses')} description={t('settings.coursesDesc')} right={mark}>
        {rows.map(({ course, teacher, invite }) => (
          <div key={course.id} className={classes.course}>
            <Text component="h3" m={0} lh="24px" fw={400}>
              <span aria-hidden>{COURSE_FLAG[course.code]}</span>&ensp;{t(`courses.${course.code}`)}
            </Text>
            {teacher ? (
              <Person
                name={teacher.name}
                role={t('settings.teacherRole')}
                action={<RemoveTeacherButton courseId={course.id} confirmText={t('settings.removeTeacherConfirm', { name: teacher.name, course: t(`courses.${course.code}`) })} />}
              />
            ) : (
              <>
                <MenuName courseId={course.id} value={course.teacherName ?? ''} />
                {invite && <CopyField label={t('settings.inviteLink')} value={`${base}/invite/${invite.token}`} />}
              </>
            )}
            <CalendarSwitch courseId={course.id} enabled={course.calendarEnabled} />
          </div>
        ))}
      </Section>
      <Section title={t('settings.people')} description={t('settings.peopleDesc')} right={mark}>
        <div className={classes.people}>
          {people.map((p) => {
            const role = [t(p.role === 'teacher' ? 'settings.teacherRole' : 'settings.student'), p.isAdmin && t('settings.adminRole'), p.id === userId && t('settings.youRole')].filter(Boolean).join(', ');
            return p.id === userId ? <Person key={p.id} name={p.name} role={role} /> : <PersonWithReset key={p.id} userId={p.id} name={p.name} role={role} />;
          })}
        </div>
      </Section>
      <SignOutButton />
    </div>
  );
}
