import { Badge, Paper, Stack, Text } from '@mantine/core';
import { and, asc, eq, ne } from 'drizzle-orm';
import { Inbox } from 'lucide-react';
import { notFound } from 'next/navigation';
import { SwitchToClass } from '@/components/ClassSwitcher';
import { EmptyState } from '@/components/EmptyState';
import { lessonMetaLine } from '@/components/lessonMeta';
import { LessonSlides } from '@/components/lessons/LessonSlides';
import { Studio } from '@/components/lessons/Studio';
import { BackLink, LinkButton } from '@/components/links';
import classes from '@/components/list.module.css';
import { PageHeader } from '@/components/PageHeader';
import { Section } from '@/components/Section';
import { lessonStatusKind, StatusBadge } from '@/components/StatusBadge';
import { db, schema } from '@/db';
import type { ContentType } from '@/db/schema';
import { cardFace, CONTENT_TYPES } from '@/lib/anki/cards';
import { formatShortDate } from '@/lib/dates';
import { getI18n } from '@/lib/i18n/server';
import { classScope } from '@/lib/services/classes';
import { memberNames } from '@/lib/services/homework';
import { summarise } from '@/lib/services/lessons';
import { requireUser, userCourses } from '@/lib/session';
import { storage } from '@/lib/storage';
import { timeZone } from '@/lib/time-zone';

export const metadata = { title: 'Lesson' };

export default async function LessonPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ edit?: string }> }) {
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

  const back = <BackLink href="/lessons">{t('lessons.title')}</BackLink>;
  const title = formatShortDate(row.date, locale);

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
    const { edit } = await searchParams;
    const students = await memberNames(row.courseId, 'student');
    return (
      <Studio
        // Following a link to another item starts the form again.
        key={edit}
        lessonId={id}
        code={row.courseCode}
        back={back}
        title={title}
        subtitle={time ? (summary.drafts ? t('studio.meta', { items, drafts, time }) : t('studio.metaNoDrafts', { items, time })) : t('studio.readyHint')}
        student={students.join(', ') || null}
        entries={entries.map(({ id, type, text, translation, explanation, example, status }) => ({ id, type, text, translation, explanation, example, status }))}
        editId={edit}
      />
    );
  }

  // A link to the other class's lesson switches class by itself.
  const { classes: options, current } = await classScope(user);
  const own = options.find((c) => c.id === row.courseId);
  const header = (
    <>
      {own && current && own.id !== current.id && <SwitchToClass code={own.code} name={own.name ?? t(`courses.${own.code}`)} />}
      <PageHeader
        back={back}
        title={title}
        subtitle={lessonMetaLine(summary, t)}
        action={
          summary.cardsSuggested > 0 ? (
            <LinkButton href={`/inbox?lesson=${id}`} leftSection={<Inbox size={16} strokeWidth={1.5} />}>
              {t('lessons.reviewCards', { count: summary.cardsSuggested })}
            </LinkButton>
          ) : (
            <StatusBadge kind={lessonStatusKind(summary.reviewed)} label={t(summary.reviewed ? 'status.reviewed' : 'status.unreviewed')} />
          )
        }
      />
    </>
  );

  if (row.courseCode === 'bemba') {
    const shots = await db.select().from(schema.sourceArtifact).where(eq(schema.sourceArtifact.lessonId, id)).orderBy(asc(schema.sourceArtifact.createdAt));
    const cards = await db.select({ from: schema.card.sourceArtifactId, status: schema.card.status }).from(schema.card).where(eq(schema.card.lessonId, id));
    const slides = await Promise.all(
      shots.map(async (s) => {
        const own = cards.filter((c) => c.from === s.id);
        const n = (status: string) => own.filter((c) => c.status === status).length;
        const cardLine = !own.length
          ? null
          : n('suggested')
            ? t('lessonMeta.cardsSuggested', { count: n('suggested') })
            : n('approved')
              ? t('lessonMeta.cardsApproved', { count: n('approved') })
              : t('lessonMeta.cardsInAnki', { count: own.length });
        return { id: s.id, url: await storage().presignGet(s.storageKey), name: s.filename, status: s.status, cards: cardLine, text: s.extractedText ?? '' };
      }),
    );
    return (
      <>
        {header}
        <LessonSlides slides={slides} />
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
  const groups = (['correction', ...CONTENT_TYPES.filter((c) => c !== 'correction')] as ContentType[])
    .map((type) => ({ type, items: entries.filter((x) => x.e.type === type) }))
    .filter((g) => g.items.length);

  return (
    <>
      {header}
      {groups.length === 0 ? (
        <Paper>
          <EmptyState text={t('lessons.noItems')} />
        </Paper>
      ) : (
        <Stack gap="var(--page-gap)">
          {groups.map((g) => (
            <Section key={g.type} title={t(`contentGroup.${g.type}`)} description={g.type === 'correction' ? t('lessons.correctionsDesc') : t('lessons.readyCount', { count: g.items.length })}>
              <div className={classes.rows} data-dense>
                {g.items.map(({ e, cardStatus }) => {
                  const more = [e.explanation, e.example].filter(Boolean);
                  return (
                    <div key={e.id} className={classes.row}>
                      {e.type === 'correction' ? (
                        <div className={classes.main}>
                          <s className={`${classes.sub} ${classes.struck}`}>{e.text}</s>
                          <span className={classes.title}>{e.translation}</span>
                          {more.map((x) => (
                            <span key={x} className={classes.sub}>
                              {x}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <div className={classes.pair}>
                          <span className={classes.title}>{e.type === 'cloze' ? cardFace({ front: e.text, back: '', noteType: 'cloze' }).front : e.text}</span>
                          <Text span c="dimmed" className={classes.title}>
                            {e.translation || e.explanation}
                          </Text>
                          {(e.translation ? more : more.slice(1)).map((x) => (
                            <span key={x} className={classes.sub} style={{ gridColumn: '1 / -1' }}>
                              {x}
                            </span>
                          ))}
                        </div>
                      )}
                      {cardStatus && <Badge style={{ flexShrink: 0 }}>{t(`status.${cardStatus}`)}</Badge>}
                    </div>
                  );
                })}
              </div>
            </Section>
          ))}
        </Stack>
      )}
    </>
  );
}
