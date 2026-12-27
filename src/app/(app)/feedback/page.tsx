import { Anchor, Badge, Paper, Stack, Text } from '@mantine/core';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { FileText, Image as ImageIcon, Video } from 'lucide-react';
import { EmptyState } from '@/components/EmptyState';
import { FeedbackFilters, ReplyForm, StatusControl } from '@/components/feedback/FeedbackInbox';
import { SendFeedbackButton } from '@/components/feedback/FeedbackModal';
import classes from '@/components/feedback/feedback.module.css';
import { fileSize, FileRow } from '@/components/FileRow';
import { BackLink, LinkRow } from '@/components/links';
import { PageHeader } from '@/components/PageHeader';
import { SectionHead } from '@/components/Section';
import { StatusBadge } from '@/components/StatusBadge';
import { db, schema } from '@/db';
import type { Feedback, FeedbackStatus, Locale } from '@/db/schema';
import { firstName } from '@/lib/calendar/format';
import { timeInZone } from '@/lib/calendar/zoned';
import { formatShortDate, formatStamp, isoDateOf } from '@/lib/dates';
import type { T } from '@/lib/i18n/core';
import { getI18n } from '@/lib/i18n/server';
import { requireAdmin } from '@/lib/session';
import { storage } from '@/lib/storage';
import { timeZone } from '@/lib/time-zone';

export const metadata = { title: 'Feedback' };

const STATUSES: FeedbackStatus[] = ['new', 'planned', 'done', 'wont_do'];
const PAGES = ['lessons', 'capture', 'inbox', 'homework', 'calendar', 'export', 'notifications', 'feedback', 'settings'] as const;
const KIND_ICON = { file: FileText, screenshot: ImageIcon, recording: Video };

/** Where the sender was: "on the Tue 23 Dec lesson", "on Card inbox". */
async function pageLabel(page: string, t: T, locale: Locale) {
  if (!page) return null;
  const [, first = '', id] = page.split('/');
  if (first === 'lessons' && id) {
    const [lesson] = await db.select({ date: schema.lesson.date }).from(schema.lesson).where(eq(schema.lesson.id, id));
    if (lesson) return t('feedback.onLesson', { date: formatShortDate(lesson.date, locale) });
  }
  const known = PAGES.find((p) => p === first);
  return t('feedback.on', { page: known ? t(`nav.${known}`) : first ? page : t('nav.dashboard') });
}

export default async function FeedbackPage({ searchParams }: { searchParams: Promise<{ status?: string; type?: string; rating?: string; id?: string }> }) {
  const user = await requireAdmin();
  const { t, locale } = await getI18n(user.locale);
  const tz = await timeZone();
  const sp = await searchParams;
  const status: FeedbackStatus = STATUSES.includes(sp.status as FeedbackStatus) ? (sp.status as FeedbackStatus) : 'new';
  const type = sp.type === 'bug' || sp.type === 'feature' ? sp.type : null;
  const rating = sp.rating && /^[1-5]$/.test(sp.rating) ? Number(sp.rating) : null;

  const [countRows, items, [selected]] = await Promise.all([
    db.select({ status: schema.feedback.status, n: sql<number>`count(*)::int` }).from(schema.feedback).groupBy(schema.feedback.status),
    db
      .select({ f: schema.feedback, name: schema.user.name })
      .from(schema.feedback)
      .leftJoin(schema.user, eq(schema.user.id, schema.feedback.userId))
      .where(and(eq(schema.feedback.status, status), type ? eq(schema.feedback.type, type) : undefined, rating ? eq(schema.feedback.rating, rating) : undefined))
      .orderBy(desc(schema.feedback.rating), desc(schema.feedback.createdAt)),
    sp.id
      ? db.select({ f: schema.feedback, name: schema.user.name }).from(schema.feedback).leftJoin(schema.user, eq(schema.user.id, schema.feedback.userId)).where(eq(schema.feedback.id, sp.id))
      : [],
  ]);
  const counts = Object.fromEntries(countRows.map((r) => [r.status, r.n])) as Partial<Record<FeedbackStatus, number>>;

  const base = new URLSearchParams(Object.entries({ status: sp.status, type: sp.type, rating: sp.rating }).filter(([, v]) => v) as [string, string][]);
  const hrefFor = (id: string) => `/feedback?${new URLSearchParams([...base, ['id', id]])}`;
  const listHref = base.size ? `/feedback?${base}` : '/feedback';
  const summary = (f: Feedback) => (f.type === 'bug' ? f.happened : f.description).split(/\r?\n/)[0];
  const someone = t('feedback.someone');

  const report = selected && {
    title: t(`feedback.types.${selected.f.type}`),
    meta: [selected.name ?? someone, formatStamp(selected.f.createdAt, locale, tz), await pageLabel(selected.f.page, t, locale)].filter(Boolean).join(', '),
  };
  const newCount = counts.new ?? 0;

  return (
    <div className={classes.page} data-open={!!selected || undefined}>
      <div className={classes.head}>
        <PageHeader
          title={t('feedback.title')}
          subtitle={newCount ? t('feedback.subtitle', { count: newCount }) : t('feedback.subtitleClear')}
          action={<SendFeedbackButton label={t('feedback.send')} />}
        />
        <FeedbackFilters counts={counts} />
      </div>
      {report && (
        <div className={classes.back}>
          <PageHeader back={<BackLink href={listHref}>{t('feedback.title')}</BackLink>} title={report.title} subtitle={report.meta} />
        </div>
      )}
      <div className={classes.grid}>
        <Paper className={`${classes.listBox} ${items.length ? classes.list : ''}`}>
          {items.length === 0 ? (
            <EmptyState text={t('feedback.empty')} />
          ) : (
            items.map(({ f, name }) => (
              <LinkRow key={f.id} href={hrefFor(f.id)} className={classes.item} data-open={f.id === selected?.f.id || undefined} aria-current={f.id === selected?.f.id || undefined}>
                <span className={classes.text}>
                  <span className={classes.summary}>{summary(f)}</span>
                  <span className={classes.meta}>{[t(`feedback.types.${f.type}`), name ?? someone, formatShortDate(isoDateOf(f.createdAt, tz), locale)].join(', ')}</span>
                </span>
                {f.rating ? (
                  <Badge styles={{ root: { background: 'var(--bemki-sunken)', color: 'var(--bemki-ink)', flexShrink: 0 } }}>{t('feedback.importanceN', { n: f.rating })}</Badge>
                ) : (
                  f.status === 'new' && <StatusBadge kind="pending" label={t('feedback.statuses.new')} />
                )}
              </LinkRow>
            ))
          )}
        </Paper>
        <div className={classes.detail}>
          {selected && report ? (
            <Paper p={{ base: 16, sm: 24 }}>
              <Stack gap={20} className={classes.wideOnly}>
                <SectionHead title={report.title} description={report.meta} />
                <Report f={selected.f} sender={selected.name ? firstName(selected.name) : null} own={selected.f.userId === user.id} t={t} locale={locale} tz={tz} />
              </Stack>
            </Paper>
          ) : (
            <Paper>
              <EmptyState text={t('feedback.pick')} />
            </Paper>
          )}
        </div>
      </div>
    </div>
  );
}

async function Report({ f, sender, own, t, locale, tz }: { f: Feedback; sender: string | null; own: boolean; t: T; locale: Locale; tz: string }) {
  const [files, replies] = await Promise.all([
    db.select().from(schema.feedbackAttachment).where(eq(schema.feedbackAttachment.feedbackId, f.id)).orderBy(asc(schema.feedbackAttachment.createdAt)),
    db
      .select({ r: schema.feedbackReply, name: schema.user.name })
      .from(schema.feedbackReply)
      .leftJoin(schema.user, eq(schema.user.id, schema.feedbackReply.userId))
      .where(eq(schema.feedbackReply.feedbackId, f.id))
      .orderBy(asc(schema.feedbackReply.createdAt)),
  ]);
  const urls = await Promise.all(files.map((a) => storage().presignGet(a.storageKey, { filename: a.filename })));
  const answers: [string, string][] =
    f.type === 'bug'
      ? [
          [t('feedback.did'), f.did],
          [t('feedback.expected'), f.expected],
          [t('feedback.happened'), f.happened],
        ]
      : [
          [t('feedback.help'), f.description],
          ...(f.rating ? [[t('feedback.importance'), t(`feedback.ratings.r${f.rating as 1 | 2 | 3 | 4 | 5}`)] as [string, string]] : []),
        ];
  // Nobody is told about their own report.
  const tell = own ? null : sender;
  return (
    <>
      <StatusControl key={`${f.id}-${f.status}`} id={f.id} status={f.status} senderName={tell} />
      {answers.map(([q, a]) => (
        <div key={q}>
          <Text fz="sm" lh="20px" c="dimmed">
            {q}
          </Text>
          <Text lh="24px" mt={4} style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            {a}
          </Text>
        </div>
      ))}
      {files.map((a, i) => {
        const name = a.kind === 'file' ? a.filename : t(`feedback.${a.kind}`);
        return (
          <FileRow
            key={a.id}
            icon={KIND_ICON[a.kind]}
            name={name}
            info={a.kind === 'file' ? fileSize(a.size) : t('feedback.fileMeta', { time: timeInZone(a.createdAt, tz), size: fileSize(a.size) })}
            action={
              <Anchor href={urls[i]} target="_blank" rel="noreferrer" aria-label={`${t('feedback.view')}: ${name}`}>
                {t('feedback.view')}
              </Anchor>
            }
          />
        );
      })}
      {replies.length > 0 && (
        <div>
          <Text fz="sm" lh="20px" fw={600} mb={8}>
            {t('feedback.replies')}
          </Text>
          <Stack gap={16}>
            {replies.map(({ r, name }) => (
              <div key={r.id} className={classes.reply}>
                <Text lh="24px" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                  {r.body}
                </Text>
                <Text fz="sm" lh="20px" c="dimmed">
                  {[name ?? t('feedback.someone'), formatStamp(r.createdAt, locale, tz)].join(', ')}
                </Text>
              </div>
            ))}
          </Stack>
        </div>
      )}
      {tell && <ReplyForm key={f.id} id={f.id} senderName={tell} />}
    </>
  );
}
