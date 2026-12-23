import { Box, Group, List, ListItem, Paper, Stack, Text } from '@mantine/core';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { Download, History } from 'lucide-react';
import { CardHead } from '@/components/CardHead';
import { ExportPanel } from '@/components/export/ExportPanel';
import { PageHeader } from '@/components/PageHeader';
import { db, schema } from '@/db';
import { formatDateTime } from '@/lib/dates';
import { timeZone } from '@/lib/time-zone';
import { getI18n } from '@/lib/i18n/server';
import { requireStudent, userCourses } from '@/lib/session';

export const metadata = { title: 'Export' };

export default async function ExportPage() {
  const tz = await timeZone();
  const user = await requireStudent();
  const { t, locale } = await getI18n(user.locale);
  const courseIds = (await userCourses(user.id)).map((c) => c.id);
  const [byDeck, jobs] = await Promise.all([
    db
      .select({ deck: schema.card.deck, status: schema.card.status, n: sql<number>`count(*)::int` })
      .from(schema.card)
      .where(and(inArray(schema.card.courseId, courseIds), inArray(schema.card.status, ['approved', 'exported'])))
      .groupBy(schema.card.deck, schema.card.status)
      .orderBy(schema.card.deck),
    db.select().from(schema.exportJob).orderBy(desc(schema.exportJob.createdAt)).limit(10),
  ]);
  const backlog = byDeck.filter((d) => d.status === 'approved').reduce((s, d) => s + d.n, 0);
  const exported = byDeck.filter((d) => d.status === 'exported').reduce((s, d) => s + d.n, 0);
  const decks = [...new Set(byDeck.map((d) => d.deck))].map((deck) => ({
    deck,
    approved: byDeck.find((d) => d.deck === deck && d.status === 'approved')?.n ?? 0,
    exported: byDeck.find((d) => d.deck === deck && d.status === 'exported')?.n ?? 0,
  }));

  return (
    <>
      <PageHeader title={t('export.title')} subtitle={backlog ? t('export.subtitle', { count: backlog }) : t('export.subtitleClear')} />
      <Box className="export-grid">
        <Stack gap="var(--page-gap)">
          <Paper p={{ base: 16, sm: 20 }}>
            <Stack gap={20}>
              <CardHead icon={<Download size={18} strokeWidth={1.5} />} title={t('export.csvTitle')} description={t('export.csvDesc')} />
              <ExportPanel backlog={backlog} exported={exported} />
            </Stack>
          </Paper>
          {decks.length > 0 && (
            <Paper p={{ base: 16, sm: 20 }}>
              <Text fw={600} fz={17} mb={12}>
                {t('export.byDeck')}
              </Text>
              <Stack gap={0}>
                {decks.map((d, i) => (
                  <Group key={d.deck} justify="space-between" py={10} style={{ borderTop: i ? '1px solid var(--bemki-line)' : undefined }}>
                    <Text fz="sm" ff="monospace">
                      {d.deck}
                    </Text>
                    <Group gap={16}>
                      <Text fz="sm" className="tabular" fw={d.approved ? 600 : 400} c={d.approved ? undefined : 'dimmed'}>
                        {t('status.approved')} {d.approved}
                      </Text>
                      <Text fz="sm" c="dimmed" className="tabular">
                        {t('status.exported')} {d.exported}
                      </Text>
                    </Group>
                  </Group>
                ))}
              </Stack>
            </Paper>
          )}
        </Stack>
        <Stack gap="var(--page-gap)">
          <Paper p={{ base: 16, sm: 20 }}>
            <Text fw={600} fz={17} mb={12}>
              {t('export.howTitle')}
            </Text>
            <List type="ordered" spacing={8} fz="sm" c="dimmed">
              <ListItem>{t('export.how1')}</ListItem>
              <ListItem>{t('export.how2')}</ListItem>
              <ListItem>{t('export.how3')}</ListItem>
            </List>
          </Paper>
          <Paper p={{ base: 16, sm: 20 }}>
            <Stack gap={16}>
              <CardHead icon={<History size={18} strokeWidth={1.5} />} title={t('export.history')} />
              {jobs.length === 0 ? (
                <Text fz="sm" c="dimmed">
                  {t('export.historyEmpty')}
                </Text>
              ) : (
                <Stack gap={8}>
                  {jobs.map((j) => (
                    <Group key={j.id} justify="space-between">
                      <Text fz="sm">{formatDateTime(j.createdAt, locale, tz)}</Text>
                      <Text fz="sm" c="dimmed" className="tabular">
                        {t('export.historyRow', { count: j.cardCount })}
                      </Text>
                    </Group>
                  ))}
                </Stack>
              )}
            </Stack>
          </Paper>
        </Stack>
      </Box>
      <style>{`
        .export-grid { display: grid; gap: var(--page-gap); grid-template-columns: 1fr; align-items: start; }
        @media (min-width: 75em) { .export-grid { grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); } }
      `}</style>
    </>
  );
}
