import { Badge, Box, Group, Paper, SimpleGrid, Stack, Text } from '@mantine/core';
import { and, asc, eq, ne } from 'drizzle-orm';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { notFound } from 'next/navigation';
import { CourseFlag } from '@/components/CourseFlag';
import { lessonMetaLine } from '@/components/lessonMeta';
import { Studio, StudioActions } from '@/components/lessons/Studio';
import { LinkAnchor, LinkButton } from '@/components/links';
import { PageHeader } from '@/components/PageHeader';
import { SlideThumb } from '@/components/SlideThumb';
import { lessonStatusKind, StatusBadge } from '@/components/StatusBadge';
import { db, schema } from '@/db';
import { CONTENT_TYPES } from '@/lib/anki/cards';
import { formatShortDate } from '@/lib/dates';
import { timeZone } from '@/lib/time-zone';
import { getI18n } from '@/lib/i18n/server';
import { summarise } from '@/lib/services/lessons';
import { storage } from '@/lib/storage';
import { requireUser, userCourses } from '@/lib/session';

export const metadata = { title: 'Lesson' };

export default async function LessonPage({ params }: { params: Promise<{ id: string }> }) {
  const tz = await timeZone();
  const { id } = await params;
  const user = await requireUser();
  const { t, locale } = await getI18n(user.locale);
  const courses = await userCourses(user.id);
  const [row] = await db
    .select({ id: schema.lesson.id, date: schema.lesson.date, courseId: schema.lesson.courseId, courseCode: schema.course.code })
    .from(schema.lesson)
    .innerJoin(schema.course, eq(schema.course.id, schema.lesson.courseId))
    .where(eq(schema.lesson.id, id));
  if (!row || !courses.some((c) => c.id === row.courseId)) notFound();
  const [summary] = await summarise([row]);
  const teacher = user.role === 'teacher';

  const back = (
    <LinkAnchor href="/lessons" fz="sm" c="bemki.8">
      <Group gap={4} component="span">
        <ArrowLeft size={14} strokeWidth={1.5} />
        {t('studio.backToLessons')}
      </Group>
    </LinkAnchor>
  );
  const title = (
    <Group gap={12} component="span">
      {formatShortDate(row.date, locale)}
      <CourseFlag code={row.courseCode} title={t(`courses.${row.courseCode}`)} />
    </Group>
  );

  if (teacher) {
    const entries = await db
      .select()
      .from(schema.contentEntry)
      .where(eq(schema.contentEntry.lessonId, id))
      .orderBy(asc(schema.contentEntry.position), asc(schema.contentEntry.createdAt));
    const lastEdited = entries.reduce<Date | null>((m, e) => (!m || e.updatedAt > m ? e.updatedAt : m), null);
    const time = lastEdited
      ? new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', timeZone: tz }).format(lastEdited)
      : null;
    const items = t('lessonMeta.items', { count: entries.length });
    const drafts = t('lessonMeta.drafts', { count: summary.drafts });
    return (
      <>
        <PageHeader
          back={back}
          title={title}
          subtitle={time ? (summary.drafts ? t('studio.meta', { items, drafts, time }) : t('studio.metaNoDrafts', { items, time })) : t('studio.readyHint')}
          action={<StudioActions lessonId={id} drafts={summary.drafts} />}
        />
        <Studio lessonId={id} entries={entries.map(({ id, type, text, translation, explanation, example, status }) => ({ id, type, text, translation, explanation, example, status }))} />
      </>
    );
  }

  const header = (
    <PageHeader
      back={back}
      title={title}
      subtitle={lessonMetaLine(summary, t)}
      action={
        <Group gap={12}>
          <StatusBadge kind={lessonStatusKind(summary.reviewed)} label={t(summary.reviewed ? 'status.reviewed' : 'status.unreviewed')} />
          {summary.cardsSuggested > 0 && (
            <LinkButton href={`/inbox?lesson=${id}`} rightSection={<ArrowRight size={16} strokeWidth={1.5} />}>
              {t('lessons.viewCards')}
            </LinkButton>
          )}
        </Group>
      }
    />
  );

  if (row.courseCode === 'bemba') {
    const shots = await db.select().from(schema.sourceArtifact).where(eq(schema.sourceArtifact.lessonId, id)).orderBy(asc(schema.sourceArtifact.createdAt));
    const cards = await db.select({ sourceArtifactId: schema.card.sourceArtifactId, status: schema.card.status }).from(schema.card).where(eq(schema.card.lessonId, id));
    const withUrls = await Promise.all(shots.map(async (s) => ({ ...s, url: await storage().presignGet(s.storageKey) })));
    return (
      <>
        {header}
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="var(--page-gap)">
          {withUrls.map((s) => {
            const n = cards.filter((c) => c.sourceArtifactId === s.id).length;
            return (
              <Paper key={s.id} p={16}>
                <Stack gap={12}>
                  <Box component="a" href={s.url} target="_blank" rel="noreferrer">
                    <Box style={{ aspectRatio: '16 / 9', borderRadius: 6, overflow: 'hidden', border: '1px solid var(--bemki-line)', background: 'var(--bemki-sunken)' }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={s.url} alt={s.filename} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                    </Box>
                  </Box>
                  <Group justify="space-between" gap={8}>
                    <StatusBadge kind={s.status === 'read' ? 'finished' : 'pending'} label={t(`status.${s.status}`)} />
                    {n > 0 && (
                      <Text fz="sm" c="dimmed">
                        {t('lessonMeta.cardsSuggested', { count: n })}
                      </Text>
                    )}
                  </Group>
                  {s.extractedText ? (
                    <Text fz="sm" c="dimmed" style={{ whiteSpace: 'pre-line' }} lineClamp={6}>
                      {s.extractedText}
                    </Text>
                  ) : (
                    <Text fz="sm" c="dimmed">
                      {t('lessons.notReadYet')}
                    </Text>
                  )}
                </Stack>
              </Paper>
            );
          })}
        </SimpleGrid>
      </>
    );
  }

  // Portuguese, student view: what the teacher marked ready, with each card's status.
  const entries = await db
    .select({ e: schema.contentEntry, cardStatus: schema.card.status })
    .from(schema.contentEntry)
    .leftJoin(schema.card, eq(schema.card.contentEntryId, schema.contentEntry.id))
    .where(and(eq(schema.contentEntry.lessonId, id), ne(schema.contentEntry.status, 'draft')))
    .orderBy(asc(schema.contentEntry.position));
  const groups = CONTENT_TYPES.map((type) => ({ type, items: entries.filter((x) => x.e.type === type) })).filter((g) => g.items.length);

  return (
    <>
      {header}
      {groups.length === 0 ? (
        <Paper p={24}>
          <Text c="dimmed" fz="sm" ta="center">
            {t('lessons.noItems')}
          </Text>
        </Paper>
      ) : (
        <Stack gap={24} maw={760}>
          {groups.map((g) => (
            <Box key={g.type}>
              <Text fz="sm" c="dimmed" mb={8}>
                {t(`contentGroup.${g.type}`)}
              </Text>
              <Paper p={0} style={{ overflow: 'hidden' }}>
                {g.items.map(({ e, cardStatus }, i) => (
                  <Group key={e.id} px={16} py={12} gap={12} wrap="nowrap" style={{ borderTop: i ? '1px solid var(--bemki-line)' : undefined }}>
                    <Box style={{ flex: 1, minWidth: 0 }}>
                      {e.type === 'correction' ? (
                        <Group gap={8}>
                          <Text fz="sm" c="dimmed" td="line-through">
                            {e.text}
                          </Text>
                          <ArrowRight size={14} strokeWidth={1.5} color="var(--bemki-ink-subtle)" />
                          <Text fz="sm">{e.translation}</Text>
                        </Group>
                      ) : (
                        <Group gap={16} wrap="nowrap">
                          <Text fz="sm" style={{ flex: 1 }}>
                            {e.text}
                          </Text>
                          <Text fz="sm" c="dimmed" style={{ flex: 1 }}>
                            {e.translation}
                          </Text>
                        </Group>
                      )}
                      {(e.explanation || e.example) && (
                        <Text fz="xs" c="dimmed" mt={2}>
                          {[e.explanation, e.example].filter(Boolean).join(' · ')}
                        </Text>
                      )}
                    </Box>
                    {cardStatus && <Badge variant={cardStatus === 'suggested' ? 'outline' : 'light'}>{t(`status.${cardStatus}`)}</Badge>}
                  </Group>
                ))}
              </Paper>
            </Box>
          ))}
        </Stack>
      )}
    </>
  );
}
