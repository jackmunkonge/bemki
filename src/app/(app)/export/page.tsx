import { Box, Group, Paper, Stack, Text, Timeline, TimelineItem } from '@mantine/core';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { Download, FolderTree, History, Send } from 'lucide-react';
import { CardHead } from '@/components/CardHead';
import { AnkiConnectPanel, DeckMappingForm, DownloadAgain, ExportPanel, HowToImport, type DeckRow } from '@/components/export/ExportPanel';
import { PageHeader } from '@/components/PageHeader';
import { db, schema } from '@/db';
import type { CourseCode } from '@/db/schema';
import { CONTENT_TYPES, defaultDeck } from '@/lib/anki/cards';
import { COURSE_FLAG } from '@/lib/courses';
import { formatShortDate, isoDateOf, todayISO } from '@/lib/dates';
import { getI18n } from '@/lib/i18n/server';
import { requireStudent, userCourses } from '@/lib/session';
import { timeZone } from '@/lib/time-zone';

export const metadata = { title: 'Export' };

const pad = { base: 16, sm: 20 };

export default async function ExportPage() {
  const tz = await timeZone();
  const user = await requireStudent();
  const { t, locale } = await getI18n(user.locale);
  const courses = await userCourses(user.id);
  const courseIds = courses.map((c) => c.id);
  const [rows, jobs, mappings, decks] = await Promise.all([
    db
      .select({ deck: schema.card.deck, courseCode: schema.course.code, noteType: schema.card.noteType, status: schema.card.status, n: sql<number>`count(*)::int` })
      .from(schema.card)
      .innerJoin(schema.course, eq(schema.course.id, schema.card.courseId))
      .where(and(inArray(schema.card.courseId, courseIds), inArray(schema.card.status, ['approved', 'exported'])))
      .groupBy(schema.card.deck, schema.course.code, schema.card.noteType, schema.card.status),
    db.select().from(schema.exportJob).orderBy(desc(schema.exportJob.createdAt)).limit(6),
    courseIds.length ? db.select().from(schema.deckMapping).where(inArray(schema.deckMapping.courseId, courseIds)) : [],
    db.selectDistinct({ deck: schema.card.deck }).from(schema.card).orderBy(schema.card.deck),
  ]);
  const deckRows = rows as DeckRow[];
  const backlog = deckRows.filter((d) => d.status === 'approved').reduce((s, d) => s + d.n, 0);
  const today = todayISO(tz);
  const last = jobs[0];

  const subtitle = !backlog
    ? t('export.subtitleClear')
    : last
      ? t('export.subtitleLast', { count: backlog, date: formatShortDate(isoDateOf(last.createdAt, tz), locale) })
      : t('export.subtitle', { count: backlog });

  const history = (
    <Paper p={pad}>
      <Stack gap={20}>
        <CardHead icon={<History size={18} strokeWidth={1.5} />} title={t('export.historyTitle')} description={t('export.historyDesc')} />
        {jobs.length === 0 ? (
          <Text fz="sm" c="dimmed">
            {t('export.historyEmpty')}
          </Text>
        ) : (
          <Timeline bulletSize={20} lineWidth={2} styles={{ itemBody: { paddingLeft: 4 } }}>
            {jobs.map((j, i) => {
              const per = Object.entries(j.byCourse) as [CourseCode, number][];
              return (
                <TimelineItem
                  key={j.id}
                  bullet={<Box w={20} h={20} style={{ borderRadius: 99, background: i === 0 ? 'var(--bemki-accent)' : 'var(--bemki-surface)', border: i === 0 ? 'none' : '1.5px solid var(--bemki-line)' }} />}
                  styles={{ itemBullet: { background: 'transparent', border: 'none' } }}
                >
                  <Group justify="space-between" wrap="nowrap" align="flex-start">
                    <Box>
                      <Text>{formatShortDate(isoDateOf(j.createdAt, tz), locale)}</Text>
                      <Text fz="sm" c="dimmed">
                        {[
                          t('export.historyRow', { count: j.cardCount }),
                          per.length ? per.map(([c, n]) => `${COURSE_FLAG[c]} ${n}`).join(', ') : null,
                          j.format === 'ankiconnect' ? t('export.viaAnki') : j.format === 'apkg' ? '.apkg' : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    </Box>
                    {j.cardIds.length > 0 && <DownloadAgain jobId={j.id} />}
                  </Group>
                </TimelineItem>
              );
            })}
          </Timeline>
        )}
      </Stack>
    </Paper>
  );

  const mappingCourses = courses.map((c) => ({
    id: c.id,
    code: c.code,
    mappings: CONTENT_TYPES.map((type) => ({ type, deck: mappings.find((m) => m.courseId === c.id && m.contentType === type)?.deck ?? null, fallback: defaultDeck(c.deckPrefix, type) })),
  }));

  return (
    <>
      <PageHeader title={t('export.title')} subtitle={subtitle} />
      <Box className="export-grid">
        <Stack gap="var(--page-gap)">
          <Paper p={pad}>
            <Stack gap={20}>
              <CardHead icon={<Download size={18} strokeWidth={1.5} />} title={t('export.fileTitle')} description={t('export.fileDesc')} />
              <ExportPanel rows={deckRows} today={today} />
            </Stack>
          </Paper>
          <Box hiddenFrom="lg">
            <Paper p={pad}>
              <Stack gap={16}>
                <CardHead icon={<Download size={18} strokeWidth={1.5} />} title={t('export.howTitle')} description={t('export.howDesc')} />
                <HowToImport today={today} />
              </Stack>
            </Paper>
          </Box>
          <Paper p={pad}>
            <Stack gap={20}>
              <CardHead icon={<Send size={18} strokeWidth={1.5} />} title={t('export.ankiTitle')} description={t('export.ankiDesc')} />
              <AnkiConnectPanel rows={deckRows} />
            </Stack>
          </Paper>
        </Stack>
        <Stack gap="var(--page-gap)">
          <Box visibleFrom="lg">
            <Paper p={pad}>
              <Stack gap={16}>
                <CardHead icon={<Download size={18} strokeWidth={1.5} />} title={t('export.howTitle')} description={t('export.howDesc')} />
                <HowToImport today={today} />
              </Stack>
            </Paper>
          </Box>
          {history}
          <Paper p={pad}>
            <Stack gap={20}>
              <CardHead icon={<FolderTree size={18} strokeWidth={1.5} />} title={t('export.decksTitle')} description={t('export.decksDesc')} />
              <DeckMappingForm courses={mappingCourses} decks={decks.map((d) => d.deck)} />
            </Stack>
          </Paper>
        </Stack>
      </Box>
      <style>{`
        .export-grid { display: grid; gap: var(--page-gap); grid-template-columns: minmax(0, 1fr); align-items: start; }
        @media (min-width: 75em) { .export-grid { grid-template-columns: minmax(0, 62fr) minmax(0, 38fr); } }
      `}</style>
    </>
  );
}
