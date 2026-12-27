import { Anchor, Text } from '@mantine/core';
import { asc, desc, eq } from 'drizzle-orm';
import { notFound } from 'next/navigation';
import { SwitchToClass } from '@/components/ClassSwitcher';
import columns from '@/components/columns.module.css';
import { fileSize, FileRow } from '@/components/FileRow';
import { DetailActions, StatusControl } from '@/components/homework/DetailActions';
import { dueLine } from '@/components/homework/due';
import classes from '@/components/homework/homework.module.css';
import { BackLink } from '@/components/links';
import { PageHeader } from '@/components/PageHeader';
import { Section } from '@/components/Section';
import { homeworkStatusKind, StatusBadge } from '@/components/StatusBadge';
import { db, schema } from '@/db';
import { formatShortDate, formatStamp, todayISO } from '@/lib/dates';
import { getI18n } from '@/lib/i18n/server';
import { classScope } from '@/lib/services/classes';
import { homeworkAbout, memberNames } from '@/lib/services/homework';
import { canManageHomework, requireUser } from '@/lib/session';
import { storage } from '@/lib/storage';
import { timeZone } from '@/lib/time-zone';

export const metadata = { title: 'Homework' };

/** Files a browser can show safely. Anything else downloads. */
const SHOWN_IN_BROWSER = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];

export default async function HomeworkDetail({ params }: { params: Promise<{ id: string }> }) {
  const tz = await timeZone();
  const { id } = await params;
  const user = await requireUser();
  const { t, locale } = await getI18n(user.locale);
  const { classes: options, current } = await classScope(user);
  const [row] = await db
    .select({ hw: schema.homework, setBy: schema.user.name })
    .from(schema.homework)
    .leftJoin(schema.user, eq(schema.user.id, schema.homework.createdBy))
    .where(eq(schema.homework.id, id));
  const own = options.find((c) => c.id === row?.hw.courseId);
  if (!row || !own) notFound();
  const { hw } = row;
  const teacher = user.role === 'teacher';

  const [subs, files, teachers, students] = await Promise.all([
    db
      .select({ s: schema.submission, name: schema.user.name })
      .from(schema.submission)
      .leftJoin(schema.user, eq(schema.user.id, schema.submission.userId))
      .where(eq(schema.submission.homeworkId, id))
      .orderBy(desc(schema.submission.submittedAt)),
    db.select().from(schema.homeworkAttachment).where(eq(schema.homeworkAttachment.homeworkId, id)).orderBy(asc(schema.homeworkAttachment.createdAt)),
    memberNames(own.id, 'teacher'),
    memberNames(own.id, 'student'),
  ]);
  const withUrls = await Promise.all(
    files.map(async (f) => ({ ...f, url: await storage().presignGet(f.storageKey, { filename: f.filename, download: !SHOWN_IN_BROWSER.includes(f.contentType) }) })),
  );
  const brief = withUrls.filter((f) => f.kind === 'brief');

  const fileList = (list: typeof withUrls) =>
    list.length > 0 && (
      <div className={classes.files}>
        {list.map((f) => (
          <FileRow
            key={f.id}
            name={f.filename}
            info={fileSize(f.size)}
            action={
              <Anchor href={f.url} target="_blank" rel="noreferrer" aria-label={`${t('common.open')}: ${f.filename}`}>
                {t('common.open')}
              </Anchor>
            }
          />
        ))}
      </div>
    );

  const stamp = (at: Date, by: string | null, byId: string | null) => {
    const date = formatStamp(at, locale, tz);
    if (byId === user.id) return t('homework.byYou', { date });
    return by ? t('homework.byName', { date, name: by }) : date;
  };
  const events = [
    ...subs.map(({ s, name }) => ({ id: s.id, label: t('homework.handedInDone'), when: stamp(s.submittedAt, name, s.userId) })),
    { id: hw.id, label: t('homework.created'), when: stamp(hw.createdAt, row.setBy, hw.createdBy) },
  ];

  const today = todayISO(tz);
  const due = hw.status === 'done' ? t('homework.due', { date: formatShortDate(hw.dueDate, locale) }) : dueLine(hw.dueDate, today, t, locale);
  const setBy = hw.createdBy === user.id ? t('homework.setByYou') : row.setBy && t('homework.setBy', { name: row.setBy });

  const instructions = (
    <Section key="instructions" title={t('homework.instructions')}>
      <Text className={classes.prose} c={hw.instructions ? undefined : 'dimmed'}>
        {hw.instructions || t('homework.noInstructions')}
      </Text>
      {fileList(brief)}
    </Section>
  );
  const work = (
    <Section
      key="work"
      title={t('homework.yourWork')}
      description={subs[0] ? stamp(subs[0].s.submittedAt, subs[0].name, subs[0].s.userId) : t('homework.noSubmission')}
      right={teacher && <StatusBadge kind={homeworkStatusKind(hw.status)} label={t(`status.${hw.status}`)} />}
    >
      {subs.length === 0 && !teacher && (
        <Text fz="sm" lh="20px" c="dimmed">
          {t('homework.handInHint')}
        </Text>
      )}
      {subs.map(({ s, name }, i) => (
        <div key={s.id} className={i ? classes.earlier : classes.latest}>
          {i > 0 && (
            <Text fz="sm" lh="20px" c="dimmed">
              {stamp(s.submittedAt, name, s.userId)}
            </Text>
          )}
          {s.note && <Text className={classes.prose}>{s.note}</Text>}
          {fileList(withUrls.filter((f) => f.submissionId === s.id))}
        </div>
      ))}
    </Section>
  );

  return (
    <>
      {current && own.id !== current.id && <SwitchToClass code={own.code} name={own.name ?? t(`courses.${own.code}`)} />}
      <PageHeader
        back={<BackLink href="/homework">{t('homework.title')}</BackLink>}
        title={hw.title}
        subtitle={[due, setBy].filter(Boolean).join('. ')}
        action={
          <DetailActions
            hw={{ id: hw.id, courseId: hw.courseId, title: hw.title, instructions: hw.instructions, dueDate: hw.dueDate, files: brief.map(({ id, filename, size }) => ({ id, filename, size })) }}
            about={homeworkAbout(t, t(`courses.${own.code}`), { teacher, teacherName: own.name, students })}
            isStudent={!teacher}
            canManage={canManageHomework(user)}
            handedIn={subs.length > 0}
            notifies={teachers[0] ?? null}
          />
        }
      />
      <div className={columns.columns} data-aside>
        {/* A teacher reads the work first, once there is some */}
        <div className={columns.stack}>{teacher && subs.length > 0 ? [work, instructions] : [instructions, work]}</div>
        <div className={columns.stack}>
          {!teacher && (
            <Section title={t('homework.status')}>
              <StatusControl key={hw.status} id={hw.id} status={hw.status} />
            </Section>
          )}
          <Section title={t('homework.timeline')}>
            <ol className={classes.events}>
              {events.map((e) => (
                <li key={e.id} className={classes.event}>
                  <Text fz="sm" lh="20px" fw={600}>
                    {e.label}
                  </Text>
                  <Text fz="sm" lh="20px" c="dimmed">
                    {e.when}
                  </Text>
                </li>
              ))}
            </ol>
          </Section>
        </div>
      </div>
    </>
  );
}
