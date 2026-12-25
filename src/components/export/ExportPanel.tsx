'use client';
import { Alert, Anchor, Autocomplete, Box, Button, Checkbox, Group, List, ListItem, Progress, SegmentedControl, Stack, Table, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { Download, Send } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useMemo, useState, useTransition } from 'react';
import { ankiConnectNotes, downloadExport, exportCards, markSentToAnki, saveDeckMapping } from '@/app/actions/export';
import type { ContentType, CourseCode, NoteType } from '@/db/schema';
import { ANKICONNECT_CODE, AnkiConnectError, sendNotes } from '@/lib/anki/ankiconnect';
import { COURSE_FLAG } from '@/lib/courses';
import { useI18n } from '@/lib/i18n/client';

export type DeckRow = { deck: string; courseCode: CourseCode; noteType: NoteType; status: 'approved' | 'exported'; n: number };
type Format = 'csv' | 'apkg';

function save(filename: string, data: string, encoding: 'text' | 'base64') {
  const blob =
    encoding === 'base64'
      ? new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: 'application/octet-stream' })
      : // A BOM so spreadsheet apps read the accents right; Anki ignores it.
        new Blob(['\ufeff', data], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

/** Which courses and whether to include cards exported before: shared by the file and AnkiConnect. */
function useSelection(rows: DeckRow[]) {
  const courses = [...new Set(rows.map((r) => r.courseCode))].sort((a) => (a === 'pt-br' ? -1 : 1));
  const [picked, setPicked] = useState<CourseCode[]>(courses);
  const [includeExported, setIncludeExported] = useState(false);
  const visible = rows.filter((r) => picked.includes(r.courseCode) && (includeExported || r.status === 'approved'));
  const approvedBy = (c: CourseCode) => rows.filter((r) => r.courseCode === c && (includeExported || r.status === 'approved')).reduce((s, r) => s + r.n, 0);
  return { courses, picked, setPicked, includeExported, setIncludeExported, visible, count: visible.reduce((s, r) => s + r.n, 0), approvedBy };
}

export function ExportPanel({ rows, today }: { rows: DeckRow[]; today: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const sel = useSelection(rows);
  const [format, setFormat] = useState<Format>('csv');
  const [pending, start] = useTransition();
  const hasExported = rows.some((r) => r.status === 'exported');
  const filename = `bemki-${today}.${format}`;

  const table = useMemo(() => {
    const m = new Map<string, { deck: string; types: Set<NoteType>; n: number }>();
    for (const r of sel.visible) {
      const e = m.get(r.deck) ?? { deck: r.deck, types: new Set<NoteType>(), n: 0 };
      e.types.add(r.noteType);
      e.n += r.n;
      m.set(r.deck, e);
    }
    return [...m.values()].sort((a, b) => a.deck.localeCompare(b.deck));
  }, [sel.visible]);

  return (
    <Stack gap={20}>
      <SegmentedControl
        value={format}
        onChange={(v) => setFormat(v as Format)}
        styles={{ root: { background: 'var(--bemki-sunken)', alignSelf: 'flex-start' } }}
        data={[
          { value: 'csv', label: t('export.formatCsv') },
          { value: 'apkg', label: t('export.formatApkg') },
        ]}
      />
      {format === 'apkg' && (
        <Text fz="sm" c="dimmed" mt={-8}>
          {t('export.apkgHint')}
        </Text>
      )}
      {table.length > 0 && (
        <Box style={{ border: '1px solid var(--bemki-line)', borderRadius: 8, overflow: 'hidden' }}>
          <Table verticalSpacing={8} horizontalSpacing={12} fz="sm" styles={{ thead: { background: 'var(--bemki-sunken)' }, th: { fontWeight: 400, color: 'var(--bemki-ink-muted)' } }}>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t('export.deck')}</Table.Th>
                <Table.Th visibleFrom="sm">{t('export.noteTypes')}</Table.Th>
                <Table.Th ta="right">{t('export.cards')}</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {table.map((d) => (
                <Table.Tr key={d.deck}>
                  <Table.Td>{d.deck}</Table.Td>
                  <Table.Td visibleFrom="sm" c="dimmed">
                    {[...d.types].map((n) => t(`noteType.${n}`)).join(', ')}
                  </Table.Td>
                  <Table.Td ta="right" className="tabular">
                    {d.n}
                  </Table.Td>
                </Table.Tr>
              ))}
              <Table.Tr>
                <Table.Td>{t('export.total')}</Table.Td>
                <Table.Td visibleFrom="sm" />
                <Table.Td ta="right" className="tabular">
                  {sel.count}
                </Table.Td>
              </Table.Tr>
            </Table.Tbody>
          </Table>
        </Box>
      )}
      <Selection sel={sel} hasExported={hasExported} />
      <Group gap={16}>
        <Button
          leftSection={<Download size={16} strokeWidth={1.5} />}
          disabled={sel.count === 0}
          loading={pending}
          onClick={() =>
            start(async () => {
              const r = await exportCards({ format, courses: sel.picked, includeExported: sel.includeExported });
              if (!r) {
                notifications.show({ message: t('export.nothing') });
                return;
              }
              save(r.filename, r.data, r.encoding);
              notifications.show({ message: t('export.exported', { count: r.count }) });
              router.refresh();
            })
          }
        >
          {t('export.exportCount', { count: sel.count })}
        </Button>
        <Text fz="sm" c="dimmed">
          {filename}
        </Text>
      </Group>
    </Stack>
  );
}

function Selection({ sel, hasExported }: { sel: ReturnType<typeof useSelection>; hasExported: boolean }) {
  const { t } = useI18n();
  return (
    <Stack gap={12}>
      <Text fz="sm" fw={600}>
        {t('export.include')}
      </Text>
      <Group gap={16}>
        {sel.courses.map((c) => (
          <Checkbox
            key={c}
            color="bemki"
            checked={sel.picked.includes(c)}
            onChange={(e) => sel.setPicked(e.currentTarget.checked ? [...sel.picked, c] : sel.picked.filter((x) => x !== c))}
            label={`${COURSE_FLAG[c]} · ${sel.approvedBy(c)}`}
            aria-label={t(`courses.${c}`)}
          />
        ))}
      </Group>
      <Checkbox
        color="bemki"
        checked={sel.includeExported}
        disabled={!hasExported}
        onChange={(e) => sel.setIncludeExported(e.currentTarget.checked)}
        label={t('export.includeExported')}
        description={t('export.includeExportedHint')}
      />
    </Stack>
  );
}

export function HowToImport({ today }: { today: string }) {
  const { t } = useI18n();
  const steps: [string, string?][] = [[t('export.how1')], [t('export.howPick', { filename: `bemki-${today}.apkg / .csv` })], [t('export.howCheck'), t('export.howUpdated')]];
  return (
    <List type="ordered" spacing={12} fz="sm" styles={{ itemLabel: { color: 'var(--bemki-ink)' } }}>
      {steps.map(([main, hint], i) => (
        <ListItem key={i}>
          {main}
          {hint && (
            <Text fz="sm" c="dimmed">
              {hint}
            </Text>
          )}
        </ListItem>
      ))}
    </List>
  );
}

export function DownloadAgain({ jobId }: { jobId: string }) {
  const { t } = useI18n();
  const [pending, start] = useTransition();
  return (
    <Anchor
      component="button"
      fz="sm"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await downloadExport(jobId);
          if (r) save(r.filename, r.data, r.encoding);
          else notifications.show({ message: t('export.nothing') });
        })
      }
    >
      {t('export.download')}
    </Anchor>
  );
}

export function AnkiConnectPanel({ rows }: { rows: DeckRow[] }) {
  const { t } = useI18n();
  const router = useRouter();
  const sel = useSelection(rows);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const send = () =>
    start(async () => {
      setError(null);
      try {
        const notes = await ankiConnectNotes({ courses: sel.picked, includeExported: sel.includeExported });
        setProgress({ done: 0, total: notes.length });
        const r = await sendNotes(notes, setProgress);
        await markSentToAnki(r.sent);
        notifications.show({ message: [t('export.ankiSent', { count: r.sent.length }), r.failed.length ? t('export.ankiFailed', { count: r.failed.length }) : null].filter(Boolean).join('. ') });
        router.refresh();
      } catch (e) {
        if (e instanceof AnkiConnectError) {
          setError(e.code === 'missing_model' ? t('export.ankiErrors.missing_model', { names: e.message }) : e.code === 'failed' ? t('export.ankiErrors.failed', { detail: e.message }) : t(`export.ankiErrors.${e.code}`));
        } else setError(t('common.somethingWrong'));
      } finally {
        setProgress(null);
      }
    });

  return (
    <Stack gap={20}>
      <List type="ordered" spacing={8} fz="sm">
        <ListItem>{t('export.ankiSetup1', { code: ANKICONNECT_CODE })}</ListItem>
        <ListItem>{t('export.ankiSetup2')}</ListItem>
        <ListItem>{t('export.ankiSetup3')}</ListItem>
      </List>
      <Selection sel={sel} hasExported={rows.some((r) => r.status === 'exported')} />
      {error && (
        <Alert color="red" variant="light" styles={{ message: { color: 'var(--bemki-error)' } }}>
          {error}
        </Alert>
      )}
      {progress && (
        <Stack gap={4}>
          <Progress value={(progress.done / Math.max(progress.total, 1)) * 100} color="bemki" size="sm" />
          <Text fz="xs" c="dimmed">
            {t('export.ankiSending', { done: progress.done, total: progress.total })}
          </Text>
        </Stack>
      )}
      <Box>
        <Button variant="light" leftSection={<Send size={16} strokeWidth={1.5} />} disabled={sel.count === 0} loading={pending} onClick={send}>
          {t('export.ankiSend', { count: sel.count })}
        </Button>
        <Text fz="xs" c="dimmed" mt={8}>
          {t('export.ankiDesktopOnly')}
        </Text>
      </Box>
    </Stack>
  );
}

export function DeckMappingForm({
  courses,
  decks,
}: {
  courses: { id: string; code: CourseCode; mappings: { type: ContentType; deck: string | null; fallback: string }[] }[];
  decks: string[];
}) {
  const { t } = useI18n();
  const [values, setValues] = useState(() => Object.fromEntries(courses.flatMap((c) => c.mappings.map((m) => [`${c.id}:${m.type}`, m.deck ?? '']))));
  const [, start] = useTransition();
  const commit = (courseId: string, type: ContentType, deck: string) =>
    start(async () => {
      await saveDeckMapping(courseId, type, deck);
      notifications.show({ message: t('common.saved') });
    });
  return (
    <Stack gap={24}>
      {courses.map((c) => (
        <Stack key={c.id} gap={12}>
          <Text fz="sm" fw={600}>
            {COURSE_FLAG[c.code]} {t(`courses.${c.code}`)}
          </Text>
          <Box style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
            {c.mappings.map((m) => {
              const key = `${c.id}:${m.type}`;
              return (
                <Autocomplete
                  key={key}
                  label={t(`contentGroup.${m.type}`)}
                  placeholder={m.fallback}
                  data={decks}
                  value={values[key]}
                  onChange={(v) => setValues({ ...values, [key]: v })}
                  onBlur={() => values[key] !== (m.deck ?? '') && commit(c.id, m.type, values[key])}
                />
              );
            })}
          </Box>
        </Stack>
      ))}
    </Stack>
  );
}
