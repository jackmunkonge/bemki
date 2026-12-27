import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { SwitchToClass } from '@/components/ClassSwitcher';
import { InboxClient, type InboxCard } from '@/components/inbox/InboxClient';
import { db, schema } from '@/db';
import { duplicateGroups } from '@/lib/anki/dedupe';
import { formatShortDate, isoDateOf } from '@/lib/dates';
import { timeZone } from '@/lib/time-zone';
import { getI18n } from '@/lib/i18n/server';
import { storage } from '@/lib/storage';
import { classScope } from '@/lib/services/classes';
import { requireStudent } from '@/lib/session';

export const metadata = { title: 'Card inbox' };

const STATUSES = ['suggested', 'approved', 'exported'] as const;
type Status = (typeof STATUSES)[number];

export default async function InboxPage({ searchParams }: { searchParams: Promise<{ status?: string; lesson?: string }> }) {
  const tz = await timeZone();
  const user = await requireStudent();
  const { t, locale } = await getI18n(user.locale);
  const sp = await searchParams;
  const status: Status = STATUSES.includes(sp.status as Status) ? (sp.status as Status) : 'suggested';
  const { classes, courseIds } = await classScope(user);
  const [lesson] = sp.lesson
    ? await db.select({ date: schema.lesson.date, courseId: schema.lesson.courseId }).from(schema.lesson).where(and(eq(schema.lesson.id, sp.lesson), inArray(schema.lesson.courseId, classes.map((c) => c.id))))
    : [];
  // A link to the other class's lesson switches class by itself.
  const other = lesson && !courseIds.includes(lesson.courseId) ? classes.find((c) => c.id === lesson.courseId) : undefined;

  const counts = Object.fromEntries(
    (
      await db
        .select({ status: schema.card.status, n: sql<number>`count(*)::int` })
        .from(schema.card)
        .where(inArray(schema.card.courseId, courseIds))
        .groupBy(schema.card.status)
    ).map((r) => [r.status, r.n]),
  ) as Partial<Record<Status, number>>;

  const rows = await db
    .select({
      card: schema.card,
      courseCode: schema.course.code,
      lessonDate: schema.lesson.date,
      artifact: { id: schema.sourceArtifact.id, key: schema.sourceArtifact.storageKey, readAt: schema.sourceArtifact.readAt, lessonId: schema.sourceArtifact.lessonId },
    })
    .from(schema.card)
    .innerJoin(schema.course, eq(schema.course.id, schema.card.courseId))
    .leftJoin(schema.lesson, eq(schema.lesson.id, schema.card.lessonId))
    .leftJoin(schema.sourceArtifact, eq(schema.sourceArtifact.id, schema.card.sourceArtifactId))
    .where(and(inArray(schema.card.courseId, courseIds), eq(schema.card.status, status), sp.lesson ? eq(schema.card.lessonId, sp.lesson) : undefined))
    .orderBy(desc(schema.lesson.date), asc(schema.card.createdAt), asc(schema.card.front))
    .limit(status === 'exported' ? 300 : 1000);

  // "Slide 2 of 9": each screenshot's place among its lesson's screenshots.
  const lessonIds = [...new Set(rows.map((r) => r.artifact?.lessonId).filter(Boolean))] as string[];
  const slides = lessonIds.length
    ? await db
        .select({ id: schema.sourceArtifact.id, lessonId: schema.sourceArtifact.lessonId })
        .from(schema.sourceArtifact)
        .where(inArray(schema.sourceArtifact.lessonId, lessonIds))
        .orderBy(asc(schema.sourceArtifact.createdAt))
    : [];
  const slidePos = new Map<string, { n: number; total: number }>();
  for (const id of lessonIds) {
    const inLesson = slides.filter((s) => s.lessonId === id);
    inLesson.forEach((s, i) => slidePos.set(s.id, { n: i + 1, total: inLesson.length }));
  }
  const urls = new Map<string, string>();
  await Promise.all(
    [...new Map(rows.filter((r) => r.artifact?.id).map((r) => [r.artifact!.id, r.artifact!.key])).entries()].map(async ([id, key]) => {
      urls.set(id, await storage().presignGet(key));
    }),
  );

  // Duplicates are found across every status: a new card can repeat one already in Anki.
  const everyCard = courseIds.length
    ? await db.select({ id: schema.card.id, courseId: schema.card.courseId, front: schema.card.front, status: schema.card.status }).from(schema.card).where(inArray(schema.card.courseId, courseIds))
    : [];
  const byId = new Map(everyCard.map((c) => [c.id, c]));
  const dupes = new Map<string, string[]>();
  for (const g of duplicateGroups(everyCard)) for (const id of g) dupes.set(id, g.filter((x) => x !== id));

  const cards: InboxCard[] = rows.map(({ card, courseCode, lessonDate, artifact }) => ({
    id: card.id,
    front: card.front,
    back: card.back,
    notes: card.notes,
    noteType: card.noteType,
    contentType: card.contentType,
    deck: card.deck,
    status: card.status,
    courseCode,
    lessonId: card.lessonId,
    lessonDate,
    lessonLabel: lessonDate ? formatShortDate(lessonDate, locale) : '',
    tags: card.tags,
    exportedOn: card.exportedAt ? formatShortDate(isoDateOf(card.exportedAt, tz), locale) : null,
    duplicates: (dupes.get(card.id) ?? []).map((id) => ({ id, front: byId.get(id)!.front, status: byId.get(id)!.status })),
    source: artifact?.id
      ? { url: urls.get(artifact.id)!, ...(slidePos.get(artifact.id) ?? { n: 1, total: 1 }), readOn: artifact.readAt ? formatShortDate(isoDateOf(artifact.readAt, tz), locale) : null }
      : null,
  }));
  const decks = (await db.selectDistinct({ deck: schema.card.deck }).from(schema.card).where(inArray(schema.card.courseId, courseIds)).orderBy(schema.card.deck)).map((d) => d.deck);
  const tags = [...new Set(rows.flatMap((r) => r.card.tags))].sort();

  return (
    <>
      {other && <SwitchToClass code={other.code} name={other.name ?? t(`courses.${other.code}`)} />}
      <InboxClient
        key={`${status}:${sp.lesson ?? ''}`}
        cards={cards}
        status={status}
        counts={counts}
        decks={decks}
        tags={tags}
        lesson={lesson ? formatShortDate(lesson.date, locale) : null}
      />
    </>
  );
}
