import { Text } from '@mantine/core';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { DownloadAgain, ExportClient } from '@/components/export/ExportClient';
import list from '@/components/list.module.css';
import { PageHeader } from '@/components/PageHeader';
import { Section } from '@/components/Section';
import { db, schema } from '@/db';
import { CONTENT_TYPES, defaultDeck } from '@/lib/anki/cards';
import { formatShortDate, isoDateOf, todayISO } from '@/lib/dates';
import { getI18n } from '@/lib/i18n/server';
import { classScope } from '@/lib/services/classes';
import { exportsFor } from '@/lib/services/dashboard';
import { requireStudent } from '@/lib/session';
import { timeZone } from '@/lib/time-zone';

export const metadata = { title: 'Export' };

export default async function ExportPage() {
  const tz = await timeZone();
  const user = await requireStudent();
  const { t, locale } = await getI18n(user.locale);
  const { current } = await classScope(user);
  if (!current) return <PageHeader title={t('export.title')} subtitle={t('export.subtitleClear')} />;

  const [rows, jobs, mappings] = await Promise.all([
    db
      .select({ deck: schema.card.deck, noteType: schema.card.noteType, status: schema.card.status, n: sql<number>`count(*)::int` })
      .from(schema.card)
      .where(and(eq(schema.card.courseId, current.id), inArray(schema.card.status, ['approved', 'exported'])))
      .groupBy(schema.card.deck, schema.card.noteType, schema.card.status),
    exportsFor(current.code, 6),
    db.select().from(schema.deckMapping).where(eq(schema.deckMapping.courseId, current.id)),
  ]);
  const decks = await db.selectDistinct({ deck: schema.card.deck }).from(schema.card).where(eq(schema.card.courseId, current.id)).orderBy(desc(schema.card.deck));
  const backlog = rows.filter((d) => d.status === 'approved').reduce((s, d) => s + d.n, 0);
  const day = (d: Date) => formatShortDate(isoDateOf(d, tz), locale);

  return (
    <>
      <PageHeader
        title={t('export.title')}
        subtitle={!backlog ? t('export.subtitleClear') : jobs[0] ? t('export.subtitleLast', { count: backlog, date: day(jobs[0].createdAt) }) : t('export.subtitle', { count: backlog })}
      />
      <ExportClient
        key={current.id}
        code={current.code}
        courseId={current.id}
        rows={rows.map((r) => ({ ...r, status: r.status as 'approved' | 'exported' }))}
        today={todayISO(tz)}
        decks={decks.map((d) => d.deck).reverse()}
        mappings={CONTENT_TYPES.map((type) => ({ type, deck: mappings.find((m) => m.contentType === type)?.deck ?? null, fallback: defaultDeck(current.deckPrefix, type) }))}
        history={
          <Section title={t('export.historyTitle')} description={jobs.length ? t('export.historyDesc') : t('export.historyEmpty')}>
            {jobs.length > 0 && (
              <div className={list.rows}>
                {jobs.map((j) => (
                  <div key={j.id} className={list.row}>
                    <div className={list.main}>
                      <Text lh="24px">{day(j.createdAt)}</Text>
                      <span className={list.sub}>
                        {t('export.historyLine', {
                          cards: t('export.historyRow', { count: j.byCourse[current.code] ?? j.cardCount }),
                          how: j.format === 'ankiconnect' ? t('export.viaAnki') : j.format === 'apkg' ? t('export.formatApkg') : t('export.formatCsv'),
                        })}
                      </span>
                    </div>
                    {j.cardIds.length > 0 && j.format !== 'ankiconnect' && <DownloadAgain jobId={j.id} />}
                  </div>
                ))}
              </div>
            )}
          </Section>
        }
      />
    </>
  );
}
