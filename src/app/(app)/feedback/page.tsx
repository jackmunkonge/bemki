import { Anchor, Badge, Box, Group, Paper, Stack, Text, ThemeIcon } from '@mantine/core';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { ArrowLeft, Bug, Eye, Image as ImageIcon, Lightbulb, Paperclip, Video } from 'lucide-react';
import { EmptyState } from '@/components/EmptyState';
import { FeedbackFilters, ReplyForm, StatusControl } from '@/components/feedback/FeedbackInbox';
import { SendFeedbackButton } from '@/components/feedback/FeedbackModal';
import { LinkAnchor, LinkRow } from '@/components/links';
import { PageHeader } from '@/components/PageHeader';
import { db, schema } from '@/db';
import type { FeedbackStatus } from '@/db/schema';
import { formatDateTime, formatShortDate, isoDateOf } from '@/lib/dates';
import { getI18n } from '@/lib/i18n/server';
import { requireAdmin } from '@/lib/session';
import { storage } from '@/lib/storage';
import { timeZone } from '@/lib/time-zone';

export const metadata = { title: 'Feedback' };

const STATUSES: FeedbackStatus[] = ['new', 'planned', 'done', 'wont_do'];
const pad = { base: 16, sm: 20 };

function size(bytes: number) {
  return bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export default async function FeedbackPage({ searchParams }: { searchParams: Promise<{ status?: string; type?: string; rating?: string; id?: string }> }) {
  const user = await requireAdmin();
  const { t, locale } = await getI18n(user.locale);
  const tz = await timeZone();
  const sp = await searchParams;
  const status: FeedbackStatus = STATUSES.includes(sp.status as FeedbackStatus) ? (sp.status as FeedbackStatus) : 'new';
  const type = sp.type === 'bug' || sp.type === 'feature' ? sp.type : null;
  const rating = sp.rating && /^[1-5]$/.test(sp.rating) ? Number(sp.rating) : null;

  const counts = Object.fromEntries(
    (await db.select({ status: schema.feedback.status, n: sql<number>`count(*)::int` }).from(schema.feedback).groupBy(schema.feedback.status)).map((r) => [r.status, r.n]),
  ) as Partial<Record<FeedbackStatus, number>>;

  const items = await db
    .select({
      f: schema.feedback,
      name: schema.user.name,
      files: sql<number>`(select count(*)::int from ${schema.feedbackAttachment} where ${schema.feedbackAttachment.feedbackId} = ${schema.feedback.id})`,
    })
    .from(schema.feedback)
    .leftJoin(schema.user, eq(schema.user.id, schema.feedback.userId))
    .where(and(eq(schema.feedback.status, status), type ? eq(schema.feedback.type, type) : undefined, rating ? eq(schema.feedback.rating, rating) : undefined))
    .orderBy(desc(schema.feedback.rating), desc(schema.feedback.createdAt));

  const selectedId = sp.id ?? null;
  const [selected] = selectedId
    ? await db
        .select({ f: schema.feedback, name: schema.user.name })
        .from(schema.feedback)
        .leftJoin(schema.user, eq(schema.user.id, schema.feedback.userId))
        .where(eq(schema.feedback.id, selectedId))
    : [];

  const base = new URLSearchParams(Object.entries({ status: sp.status, type: sp.type, rating: sp.rating }).filter(([, v]) => v) as [string, string][]);
  const hrefFor = (id: string) => {
    const p = new URLSearchParams(base);
    p.set('id', id);
    return `/feedback?${p}`;
  };
  const summary = (f: typeof schema.feedback.$inferSelect) => (f.type === 'bug' ? f.happened : f.description).split(/\r?\n/)[0];

  const list =
    items.length === 0 ? (
      <Paper>
        <EmptyState text={t('feedback.empty')} />
      </Paper>
    ) : (
      <Paper p={0} style={{ overflow: 'hidden' }}>
        {items.map(({ f, name, files }, i) => (
          <LinkRow
            key={f.id}
            href={hrefFor(f.id)}
            className="row-hover"
            display="block"
            px={16}
            py={12}
            style={{ borderTop: i ? '1px solid var(--bemki-line)' : undefined, background: f.id === selected?.f.id ? 'var(--bemki-sunken)' : undefined }}
          >
            <Group gap={12} wrap="nowrap" align="flex-start">
              <Box c="var(--bemki-ink-muted)" mt={2}>
                {f.type === 'bug' ? <Bug size={16} strokeWidth={1.5} /> : <Lightbulb size={16} strokeWidth={1.5} />}
              </Box>
              <Box style={{ flex: 1, minWidth: 0 }}>
                <Text fz="sm" lineClamp={2}>
                  {summary(f)}
                </Text>
                <Group gap={8} mt={4}>
                  <Text fz="xs" c="dimmed">
                    {[t(`feedback.types.${f.type}`), name ?? t('feedback.someone'), formatShortDate(isoDateOf(f.createdAt, tz), locale)].join(' · ')}
                  </Text>
                  {files > 0 && (
                    <Group gap={2} c="dimmed">
                      <Paperclip size={12} strokeWidth={1.5} />
                      <Text fz="xs">{files}</Text>
                    </Group>
                  )}
                  {f.rating && <Badge variant="outline">{t('feedback.importanceN', { n: f.rating })}</Badge>}
                </Group>
              </Box>
              {f.status === 'new' && <Box w={8} h={8} mt={6} style={{ borderRadius: 99, background: 'var(--bemki-accent)', flexShrink: 0 }} aria-label={t('feedback.statuses.new')} />}
            </Group>
          </LinkRow>
        ))}
      </Paper>
    );

  let detail: React.ReactNode = (
    <Paper>
      <EmptyState text={t('feedback.pick')} />
    </Paper>
  );
  if (selected) {
    const f = selected.f;
    const sender = selected.name ?? t('feedback.someone');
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
    const qa: [string, string][] =
      f.type === 'bug'
        ? [
            [t('feedback.did'), f.did],
            [t('feedback.expected'), f.expected],
            [t('feedback.happened'), f.happened],
          ]
        : [
            [t('feedback.help'), f.description],
            [t('feedback.importance'), f.rating ? `${f.rating} · ${t(`feedback.ratings.r${f.rating as 1 | 2 | 3 | 4 | 5}`)}` : ''],
          ];
    detail = (
      <Paper p={pad}>
        <Stack gap={24}>
          <Group gap={12} wrap="nowrap" align="flex-start">
            <ThemeIcon c="var(--bemki-ink-muted)" bg="var(--bemki-sunken)">
              {f.type === 'bug' ? <Bug size={18} strokeWidth={1.5} /> : <Lightbulb size={18} strokeWidth={1.5} />}
            </ThemeIcon>
            <Box>
              <Text fz={17} lh="24px" fw={600}>
                {t(`feedback.types.${f.type}`)}
              </Text>
              <Text fz="sm" c="dimmed">
                {[sender, formatDateTime(f.createdAt, locale, tz), f.page ? t('feedback.on', { page: f.page }) : null].filter(Boolean).join(' · ')}
              </Text>
            </Box>
          </Group>
          <StatusControl key={f.id} id={f.id} status={f.status} senderName={sender.split(' ')[0]} />
          <Stack gap={16}>
            {qa.map(([q, a]) => (
              <Box key={q}>
                <Text fz="sm" c="dimmed">
                  {q}
                </Text>
                <Text style={{ whiteSpace: 'pre-wrap' }}>{a}</Text>
              </Box>
            ))}
          </Stack>
          {files.length > 0 && (
            <Stack gap={8}>
              {files.map((a, i) => (
                <Group key={a.id} gap={12} p={8} wrap="nowrap" style={{ border: '1px solid var(--bemki-line)', borderRadius: 8 }}>
                  <ThemeIcon c="var(--bemki-ink-muted)" bg="var(--bemki-sunken)">
                    {a.kind === 'recording' ? <Video size={18} strokeWidth={1.5} /> : a.kind === 'screenshot' ? <ImageIcon size={18} strokeWidth={1.5} /> : <Paperclip size={18} strokeWidth={1.5} />}
                  </ThemeIcon>
                  <Box style={{ flex: 1, minWidth: 0 }}>
                    <Text fz="sm" truncate>
                      {a.kind === 'file' ? a.filename : t(`feedback.${a.kind}`)}
                    </Text>
                    <Text fz="xs" c="dimmed">
                      {formatDateTime(a.createdAt, locale, tz)} · {size(a.size)}
                    </Text>
                  </Box>
                  <Anchor href={urls[i]} target="_blank" rel="noreferrer" fz="sm">
                    <Group gap={4} wrap="nowrap">
                      <Eye size={16} strokeWidth={1.5} />
                      {t('feedback.view')}
                    </Group>
                  </Anchor>
                </Group>
              ))}
            </Stack>
          )}
          {replies.length > 0 && (
            <Stack gap={12}>
              <Text fz="sm" fw={600}>
                {t('feedback.replies')}
              </Text>
              {replies.map(({ r, name }) => (
                <Box key={r.id} pl={12} style={{ borderLeft: '2px solid var(--bemki-line)' }}>
                  <Text fz="xs" c="dimmed">
                    {name ?? t('feedback.someone')} · {formatDateTime(r.createdAt, locale, tz)}
                  </Text>
                  <Text fz="sm" style={{ whiteSpace: 'pre-wrap' }}>
                    {r.body}
                  </Text>
                </Box>
              ))}
            </Stack>
          )}
          {f.userId && f.userId !== user.id && <ReplyForm id={f.id} senderName={sender.split(' ')[0]} />}
        </Stack>
      </Paper>
    );
  }

  const newCount = counts.new ?? 0;
  return (
    <>
      {/* On phone and tablet an open report is its own page, with a way back to the list. */}
      <Box className={selected ? 'fb-has-detail' : undefined}>
        <Box className="fb-list-head">
          <PageHeader
            title={t('feedback.title')}
            subtitle={newCount ? t('feedback.subtitle', { count: newCount }) : t('feedback.subtitleClear')}
            action={<SendFeedbackButton label={t('feedback.send')} />}
          />
          <FeedbackFilters counts={counts} />
        </Box>
        {selected && (
          <Box className="fb-back" mb={12}>
            <LinkAnchor href={`/feedback${base.toString() ? `?${base}` : ''}`} fz="sm">
              <Group gap={4}>
                <ArrowLeft size={14} strokeWidth={1.5} />
                {t('feedback.title')}
              </Group>
            </LinkAnchor>
          </Box>
        )}
        <Box className="fb-grid">
          <Box className="fb-list">{list}</Box>
          <Box className="fb-detail">{detail}</Box>
        </Box>
      </Box>
      <style>{`
        .fb-grid { display: grid; gap: var(--page-gap); grid-template-columns: minmax(0, 1fr); align-items: start; }
        .fb-detail { display: none; }
        .fb-back { display: none; }
        .fb-has-detail .fb-list, .fb-has-detail .fb-list-head { display: none; }
        .fb-has-detail .fb-detail, .fb-has-detail .fb-back { display: block; }
        @media (min-width: 75em) {
          .fb-grid { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
          .fb-detail { display: block; position: sticky; top: 92px; }
          .fb-has-detail .fb-list, .fb-has-detail .fb-list-head { display: block; }
          .fb-has-detail .fb-back { display: none; }
        }
      `}</style>
    </>
  );
}
