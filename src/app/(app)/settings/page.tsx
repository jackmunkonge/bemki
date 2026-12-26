import { Badge, Box, Group, Paper, Stack, Text } from '@mantine/core';
import { asc, eq } from 'drizzle-orm';
import { KeyRound, School, ShieldCheck, User, Users } from 'lucide-react';
import { CardHead } from '@/components/CardHead';
import { PageHeader } from '@/components/PageHeader';
import { AdminFeaturesButton, CalendarSwitch, CopyField, PasswordForm, ProfileForm, RemoveTeacherButton, ResetLinkButton } from '@/components/settings/SettingsForms';
import { db, schema } from '@/db';
import { COURSE_FLAG } from '@/lib/courses';
import { getI18n } from '@/lib/i18n/server';
import { ensureOpenInvite } from '@/lib/services/accounts';
import { requireUser } from '@/lib/session';

export const metadata = { title: 'Settings' };

export default async function SettingsPage() {
  const user = await requireUser();
  const { t, locale } = await getI18n(user.locale);
  const pad = { base: 16, sm: 20 };

  let admin: React.ReactNode = null;
  if (user.isAdmin) {
    const base = process.env.BETTER_AUTH_URL || 'http://localhost:3000';
    const courses = await db.select().from(schema.course).orderBy(asc(schema.course.code));
    const teachers = await db
      .select({ courseId: schema.courseMembership.courseId, name: schema.user.name })
      .from(schema.courseMembership)
      .innerJoin(schema.user, eq(schema.user.id, schema.courseMembership.userId))
      .where(eq(schema.courseMembership.role, 'teacher'));
    const rows = await Promise.all(
      courses
        .sort((a) => (a.code === 'pt-br' ? -1 : 1))
        .map(async (c) => {
          const teacher = teachers.find((x) => x.courseId === c.id);
          const invite = teacher ? null : await ensureOpenInvite(c.id, user.id);
          return { course: c, teacher, invite };
        }),
    );
    const people = await db.select().from(schema.user).orderBy(asc(schema.user.createdAt));
    admin = (
      <>
        <Paper p={pad}>
          <Stack gap={20}>
            <CardHead icon={<School size={18} strokeWidth={1.5} />} title={t('settings.courses')} description={t('settings.coursesDesc')} />
            <Stack gap={0}>
              {rows.map(({ course, teacher, invite }, i) => (
                <Group key={course.id} justify="space-between" py={12} gap={16} style={{ borderTop: i ? '1px solid var(--bemki-line)' : undefined }}>
                  <Box>
                    <Text fw={600}>
                      {COURSE_FLAG[course.code]} {t(`courses.${course.code}`)}
                    </Text>
                    <Text fz="sm" c="dimmed">
                      {teacher ? t('settings.teacher', { name: teacher.name }) : t('settings.noTeacher')}
                    </Text>
                  </Box>
                  {teacher ? (
                    <RemoveTeacherButton courseId={course.id} confirmText={t('settings.removeTeacherConfirm', { name: teacher.name, course: t(`courses.${course.code}`) })} />
                  ) : invite ? (
                    <Box style={{ flex: '1 1 320px' }} maw={480}>
                      <CopyField value={`${base}/invite/${invite.token}`} />
                    </Box>
                  ) : null}
                  <Box style={{ flexBasis: '100%' }}>
                    <CalendarSwitch courseId={course.id} enabled={course.calendarEnabled} />
                  </Box>
                </Group>
              ))}
            </Stack>
          </Stack>
        </Paper>
        <Paper p={pad}>
          <Stack gap={20}>
            <CardHead icon={<Users size={18} strokeWidth={1.5} />} title={t('settings.people')} description={t('settings.peopleDesc')} />
            <Stack gap={0}>
              {people.map((p, i) => (
                <Group key={p.id} justify="space-between" py={12} gap={16} style={{ borderTop: i ? '1px solid var(--bemki-line)' : undefined }}>
                  <Box>
                    <Group gap={8}>
                      <Text fw={600}>{p.name}</Text>
                      <Badge>{p.role === 'teacher' ? t('settings.teacherRole') : t('settings.student')}</Badge>
                      {p.isAdmin && <Badge variant="outline">{t('settings.admin')}</Badge>}
                    </Group>
                    <Text fz="sm" c="dimmed">
                      {p.email}
                    </Text>
                  </Box>
                  {p.id === user.id ? (
                    <Text fz="sm" c="dimmed">
                      {t('settings.you')}
                    </Text>
                  ) : (
                    <ResetLinkButton userId={p.id} />
                  )}
                </Group>
              ))}
            </Stack>
          </Stack>
        </Paper>
      </>
    );
  }

  return (
    <>
      <PageHeader title={t('settings.title')} />
      <Stack gap="var(--page-gap)" maw={860}>
        <Paper p={pad}>
          <Stack gap={20}>
            <CardHead icon={<User size={18} strokeWidth={1.5} />} title={t('settings.profile')} description={t('settings.profileDesc')} />
            <ProfileForm name={user.name} locale={user.locale ?? locale} />
          </Stack>
        </Paper>
        <Paper p={pad}>
          <Stack gap={20}>
            <CardHead icon={<KeyRound size={18} strokeWidth={1.5} />} title={t('settings.password')} description={t('settings.passwordDesc')} />
            <PasswordForm />
          </Stack>
        </Paper>
        {(user.isAdmin || user.adminPaused) && (
          <Paper p={pad}>
            <Stack gap={20}>
              <CardHead
                icon={<ShieldCheck size={18} strokeWidth={1.5} />}
                title={t('settings.adminFeatures')}
                description={user.adminPaused ? t('settings.adminOffDesc') : t('settings.adminOnDesc')}
              />
              <AdminFeaturesButton paused={user.adminPaused} />
            </Stack>
          </Paper>
        )}
        {admin}
      </Stack>
    </>
  );
}
