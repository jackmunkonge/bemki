import { Box, Group, List, ListItem, Paper, SimpleGrid, Stack, Text } from '@mantine/core';
import { asc, desc, eq, ne } from 'drizzle-orm';
import { Images, Upload } from 'lucide-react';
import { BatchActions } from '@/components/capture/BatchActions';
import { QueueItem } from '@/components/capture/QueueItem';
import { Uploader } from '@/components/capture/Uploader';
import { CardHead } from '@/components/CardHead';
import { PageHeader } from '@/components/PageHeader';
import { db, schema } from '@/db';
import { formatShortDate, todayISO } from '@/lib/dates';
import { timeZone } from '@/lib/time-zone';
import { getI18n } from '@/lib/i18n/server';
import { storage } from '@/lib/storage';
import { requireStudent } from '@/lib/session';

export const metadata = { title: 'Capture' };

export default async function CapturePage() {
  const tz = await timeZone();
  const user = await requireStudent();
  const { t, locale } = await getI18n(user.locale);
  const waiting = await db
    .select({ a: schema.sourceArtifact, date: schema.lesson.date })
    .from(schema.sourceArtifact)
    .innerJoin(schema.lesson, eq(schema.lesson.id, schema.sourceArtifact.lessonId))
    .where(ne(schema.sourceArtifact.status, 'read'))
    .orderBy(desc(schema.lesson.date), asc(schema.sourceArtifact.createdAt));
  const withUrls = await Promise.all(waiting.map(async (w) => ({ ...w, url: await storage().presignGet(w.a.storageKey) })));
  const byDate = new Map<string, typeof withUrls>();
  for (const w of withUrls) byDate.set(w.date, [...(byDate.get(w.date) ?? []), w]);

  return (
    <>
      <PageHeader title={t('capture.title')} subtitle={t('capture.subtitle')} />
      <Box className="capture-grid">
        <Paper p={{ base: 16, sm: 20 }}>
          <Stack gap={20}>
            <CardHead icon={<Images size={18} strokeWidth={1.5} />} title={t('capture.queue')} description={waiting.length ? t('capture.queueDesc', { count: waiting.length }) : t('capture.queueEmpty')} />
            {[...byDate.entries()].map(([date, items]) => (
              <Box key={date}>
                <Text fz="sm" fw={600} mb={8}>
                  {formatShortDate(date, locale)}
                </Text>
                <SimpleGrid cols={{ base: 2, sm: 3, lg: 4 }} spacing={12}>
                  {items.map((w) => (
                    <QueueItem key={w.a.id} id={w.a.id} url={w.url} inBatch={w.a.status === 'in_batch'} />
                  ))}
                </SimpleGrid>
              </Box>
            ))}
            <BatchActions waiting={waiting.length} primary />
          </Stack>
        </Paper>
        <Stack gap="var(--page-gap)">
          <Paper p={{ base: 16, sm: 20 }}>
            <Stack gap={20}>
              <CardHead icon={<Upload size={18} strokeWidth={1.5} />} title={t('capture.upload')} description={t('capture.uploadDesc')} />
              <Uploader defaultDate={todayISO(tz)} />
            </Stack>
          </Paper>
          <Paper p={{ base: 16, sm: 20 }}>
            <Stack gap={12}>
              <Text fw={600} fz={17}>
                {t('capture.howTitle')}
              </Text>
              <List type="ordered" spacing={8} fz="sm" c="dimmed">
                <ListItem>{t('capture.how1')}</ListItem>
                <ListItem>{t('capture.how2')}</ListItem>
                <ListItem>{t('capture.how3')}</ListItem>
              </List>
            </Stack>
          </Paper>
        </Stack>
      </Box>
      <style>{`
        .capture-grid { display: grid; gap: var(--page-gap); grid-template-columns: 1fr; align-items: start; }
        @media (min-width: 75em) { .capture-grid { grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); } }
      `}</style>
    </>
  );
}
