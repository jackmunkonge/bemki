import { Anchor, Box, Group, Paper, Stack, Text, Timeline, TimelineItem } from '@mantine/core';
import { asc, desc, eq } from 'drizzle-orm';
import { ArrowLeft, Calendar, CheckCircle2, Paperclip, User } from 'lucide-react';
import { notFound } from 'next/navigation';
import { CourseFlag } from '@/components/CourseFlag';
import { DetailActions } from '@/components/homework/DetailActions';
import { LinkAnchor } from '@/components/links';
import { PageHeader } from '@/components/PageHeader';
import { homeworkStatusKind, StatusBadge } from '@/components/StatusBadge';
import { db, schema } from '@/db';
import { formatDateTime, formatShortDate, isoDateOf } from '@/lib/dates';
import { timeZone } from '@/lib/time-zone';
import { getI18n } from '@/lib/i18n/server';
import { storage } from '@/lib/storage';
import { canManageHomework, requireUser, userCourses } from '@/lib/session';

export const metadata = { title: 'Homework' };

export default async function HomeworkDetail({ params }: { params: Promise<{ id: string }> }) {
  const tz = await timeZone();
  const { id } = await params;
  const user = await requireUser();
  const { t, locale } = await getI18n(user.locale);
  const courses = await userCourses(user.id);
  const [row] = await db
    .select({ hw: schema.homework, code: schema.course.code, setBy: schema.user.name })
    .from(schema.homework)
    .innerJoin(schema.course, eq(schema.course.id, schema.homework.courseId))
    .leftJoin(schema.user, eq(schema.user.id, schema.homework.createdBy))
    .where(eq(schema.homework.id, id));
  if (!row || !courses.some((c) => c.id === row.hw.courseId)) notFound();
  const { hw, code } = row;

  const [subs, files] = await Promise.all([
    db
      .select({ s: schema.submission, name: schema.user.name })
      .from(schema.submission)
      .leftJoin(schema.user, eq(schema.user.id, schema.submission.userId))
      .where(eq(schema.submission.homeworkId, id))
      .orderBy(desc(schema.submission.submittedAt)),
    db.select().from(schema.homeworkAttachment).where(eq(schema.homeworkAttachment.homeworkId, id)).orderBy(asc(schema.homeworkAttachment.createdAt)),
  ]);
  const withUrls = await Promise.all(files.map(async (f) => ({ ...f, url: await storage().presignGet(f.storageKey, { filename: f.filename, download: true }) })));
  const brief = withUrls.filter((f) => f.kind === 'brief');
  const latest = subs[0];

  const fileList = (list: typeof withUrls) =>
    list.length ? (
      <Stack gap={8}>
        {list.map((f) => (
          <Group key={f.id} gap={8} wrap="nowrap">
            <Paperclip size={16} strokeWidth={1.5} color="var(--bemki-ink-muted)" />
            <Anchor href={f.url} fz="sm" fw={400} c="bemki.8">
              {f.filename}
            </Anchor>
            <Text fz="xs" c="dimmed" className="tabular">
              {(f.size / 1024 / 1024).toFixed(1)} MB
            </Text>
          </Group>
        ))}
      </Stack>
    ) : null;

  const timeline = [
    { label: t('homework.created'), at: hw.createdAt, by: row.setBy },
    ...subs.map((s) => ({ label: t('homework.handedIn', { date: '' }).trim(), at: s.s.submittedAt, by: s.name })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());

  return (
    <>
      <PageHeader
        back={
          <LinkAnchor href="/homework" fz="sm">
            <Group gap={4} component="span">
              <ArrowLeft size={14} strokeWidth={1.5} />
              {t('homework.title')}
            </Group>
          </LinkAnchor>
        }
        title={hw.title}
        action={<DetailActions hw={hw} isStudent={user.role === 'student'} canManage={canManageHomework(user)} courses={courses.map(({ id, code }) => ({ id, code }))} />}
      />
      <Box className="hw-grid">
        <Stack gap="var(--page-gap)">
          <Paper p={{ base: 16, sm: 20 }}>
            <Stack gap={20}>
              <Group gap={16} wrap="wrap">
                <CourseFlag code={code} title={t(`courses.${code}`)} />
                <Group gap={4}>
                  <Calendar size={16} strokeWidth={1.5} />
                  <Text fz="sm" fw={600}>
                    {t('homework.due', { date: formatShortDate(hw.dueDate, locale) })}
                  </Text>
                </Group>
                {row.setBy && (
                  <Group gap={4} c="dimmed">
                    <User size={16} strokeWidth={1.5} />
                    <Text fz="sm">{t('homework.setBy', { name: row.setBy })}</Text>
                  </Group>
                )}
                {latest && (
                  <Group gap={4} c="dimmed">
                    <CheckCircle2 size={16} strokeWidth={1.5} />
                    <Text fz="sm">{t('homework.handedIn', { date: formatShortDate(isoDateOf(latest.s.submittedAt, tz), locale) })}</Text>
                  </Group>
                )}
                <StatusBadge kind={homeworkStatusKind(hw.status)} label={t(`status.${hw.status}`)} />
              </Group>
              <Text style={{ whiteSpace: 'pre-line' }} c={hw.instructions ? undefined : 'dimmed'}>
                {hw.instructions || t('homework.noInstructions')}
              </Text>
              {brief.length > 0 && (
                <Box>
                  <Text fz="sm" fw={600} mb={8}>
                    {t('homework.attachments')}
                  </Text>
                  {fileList(brief)}
                </Box>
              )}
            </Stack>
          </Paper>
          <Paper p={{ base: 16, sm: 20 }}>
            <Text fw={600} fz={17} mb={12}>
              {t('homework.yourWork')}
            </Text>
            {subs.length === 0 ? (
              <Text fz="sm" c="dimmed">
                {t('homework.noSubmission')}
              </Text>
            ) : (
              <Stack gap={20}>
                {subs.map(({ s, name }) => (
                  <Stack key={s.id} gap={8}>
                    <Text fz="xs" c="dimmed">
                      {[name, formatDateTime(s.submittedAt, locale, tz)].filter(Boolean).join(' · ')}
                    </Text>
                    {s.note && <Text style={{ whiteSpace: 'pre-line' }}>{s.note}</Text>}
                    {fileList(withUrls.filter((f) => f.submissionId === s.id))}
                  </Stack>
                ))}
              </Stack>
            )}
          </Paper>
        </Stack>
        <Paper p={{ base: 16, sm: 20 }}>
          <Text fw={600} fz={17} mb={16}>
            {t('homework.timeline')}
          </Text>
          <Timeline bulletSize={20} lineWidth={2} active={-1}>
            {timeline.map((e, i) => (
              <TimelineItem
                key={i}
                bullet={<Box w={20} h={20} style={{ borderRadius: 99, background: i === 0 ? 'var(--bemki-accent)' : 'var(--bemki-surface)', border: i === 0 ? 'none' : '1.5px solid var(--bemki-line)' }} />}
                styles={{ itemBullet: { background: 'transparent', border: 'none' } }}
                title={<Text fz="sm" fw={600}>{e.label}</Text>}
              >
                <Text fz="sm" c="dimmed">
                  {[formatDateTime(e.at, locale, tz), e.by].filter(Boolean).join(' · ')}
                </Text>
              </TimelineItem>
            ))}
          </Timeline>
        </Paper>
      </Box>
      <style>{`
        .hw-grid { display: grid; gap: var(--page-gap); grid-template-columns: 1fr; align-items: start; }
        @media (min-width: 75em) { .hw-grid { grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); } }
      `}</style>
    </>
  );
}
