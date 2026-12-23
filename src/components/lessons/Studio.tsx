'use client';
import { ActionIcon, Badge, Box, Button, Group, Menu, Modal, Paper, Select, Stack, Switch, Text, Textarea, TextInput, ThemeIcon } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { ArrowRight, ClipboardPaste, Ellipsis, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState, useTransition } from 'react';
import { addEntries, deleteEntry, setEntriesStatus, updateEntry, type EntryInput } from '@/app/actions/lessons';
import type { ContentEntry, ContentType } from '@/db/schema';
import { CONTENT_TYPES } from '@/lib/anki/cards';
import { useI18n } from '@/lib/i18n/client';
import type { MessageKey } from '@/lib/i18n/core';
import { parseBulkPaste } from '@/lib/paste/parser';

type Entry = Pick<ContentEntry, 'id' | 'type' | 'text' | 'translation' | 'explanation' | 'example' | 'status'>;
type Field = { key: keyof EntryInput; label: MessageKey; required?: boolean; multiline?: boolean; placeholder?: MessageKey; description?: MessageKey };

/** Which fields each content type asks for, and what they're called. */
const FIELDS: Record<ContentType, Field[]> = {
  vocab: [
    { key: 'text', label: 'studio.fields.text', required: true },
    { key: 'translation', label: 'studio.fields.english', required: true },
    { key: 'example', label: 'studio.fields.example' },
    { key: 'explanation', label: 'studio.fields.notes', multiline: true, placeholder: 'studio.fields.notesPlaceholder' },
  ],
  phrase: [
    { key: 'text', label: 'studio.fields.text', required: true },
    { key: 'translation', label: 'studio.fields.english', required: true },
    { key: 'example', label: 'studio.fields.example' },
    { key: 'explanation', label: 'studio.fields.notes', multiline: true, placeholder: 'studio.fields.notesPlaceholder' },
  ],
  idiom: [
    { key: 'text', label: 'studio.fields.text', required: true },
    { key: 'translation', label: 'studio.fields.translation', required: true },
    { key: 'example', label: 'studio.fields.example' },
    { key: 'explanation', label: 'studio.fields.notes', multiline: true, placeholder: 'studio.fields.notesPlaceholder' },
  ],
  correction: [
    { key: 'text', label: 'studio.fields.wrong', required: true },
    { key: 'translation', label: 'studio.fields.right', required: true },
    { key: 'explanation', label: 'studio.fields.why', multiline: true },
  ],
  grammar: [
    { key: 'text', label: 'studio.fields.point', required: true },
    { key: 'translation', label: 'studio.fields.rule', multiline: true },
    { key: 'example', label: 'studio.fields.example' },
  ],
  cloze: [
    { key: 'text', label: 'studio.fields.cloze', required: true, description: 'studio.fields.clozeHint' },
    { key: 'explanation', label: 'studio.fields.hint' },
  ],
};

const empty = (type: ContentType): EntryInput => ({ type, text: '', translation: '', explanation: '', example: '' });

export function Studio({ lessonId, entries }: { lessonId: string; entries: Entry[] }) {
  const { t } = useI18n();
  const [editing, setEditing] = useState<Entry | null>(null);

  const groups = CONTENT_TYPES.map((type) => ({ type, items: entries.filter((e) => e.type === type) })).filter((g) => g.items.length);

  return (
    <>
      <Box className="studio-grid">
        <Box className="studio-form">
          <EntryForm key={editing?.id ?? 'new'} lessonId={lessonId} editing={editing} onDone={() => setEditing(null)} />
        </Box>
        <Stack gap={24} className="studio-list">
          {groups.length === 0 && (
            <Paper p={24}>
              <Text c="dimmed" fz="sm" ta="center">
                {t('studio.empty')}
              </Text>
            </Paper>
          )}
          {groups.map((g) => {
            const drafts = g.items.filter((i) => i.status === 'draft').length;
            return (
              <Box key={g.type}>
                <Group justify="space-between" mb={8}>
                  <Text fz="sm" c="dimmed">
                    {t(`contentGroup.${g.type}`)}
                  </Text>
                  <Text fz="sm" c="dimmed" className="tabular">
                    {drafts ? t('studio.groupCount', { count: g.items.length, drafts: t('lessonMeta.drafts', { count: drafts }) }) : g.items.length}
                  </Text>
                </Group>
                <Paper p={0} style={{ overflow: 'hidden' }}>
                  {g.items.map((e, i) => (
                    <EntryRow key={e.id} entry={e} lessonId={lessonId} first={i === 0} onEdit={() => setEditing(e)} />
                  ))}
                </Paper>
              </Box>
            );
          })}
        </Stack>
      </Box>
      <style>{`
        .studio-grid { display: grid; gap: 24px; grid-template-columns: 1fr; }
        .studio-form { order: 0; }
        .entry-row { display: grid; grid-template-columns: minmax(0, 1fr) auto 28px; gap: 4px 12px; align-items: center; }
        .entry-main { grid-column: 1; }
        .entry-second { grid-column: 1; grid-row: 2; }
        .entry-badge { grid-column: 2; grid-row: 1; }
        @media (min-width: 48em) {
          .entry-row { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 72px 28px; }
          .entry-span { grid-column: 1 / span 2; }
          .entry-second { grid-column: 2; grid-row: 1; }
          .entry-badge { grid-column: 3; justify-self: end; }
        }
        @media (min-width: 75em) {
          .studio-grid { grid-template-columns: minmax(0, 1fr) 280px; align-items: start; }
          .studio-form { order: 2; position: sticky; top: 92px; }
        }
      `}</style>
    </>
  );
}

/** Header actions: Mark all ready (when there are drafts) and Bulk paste. */
export function StudioActions({ lessonId, drafts }: { lessonId: string; drafts: number }) {
  const { t } = useI18n();
  const router = useRouter();
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <Group gap={8}>
      {drafts > 0 && (
        <Button
          variant="light"
          loading={pending}
          onClick={() =>
            start(async () => {
              await setEntriesStatus(lessonId, 'all', 'ready');
              router.refresh();
            })
          }
        >
          {t('studio.markAllReady')}
        </Button>
      )}
      <Button variant="default" leftSection={<ClipboardPaste size={16} strokeWidth={1.5} />} onClick={() => setPasteOpen(true)}>
        {t('studio.bulkPaste')}
      </Button>
      <PasteModal lessonId={lessonId} opened={pasteOpen} onClose={() => setPasteOpen(false)} />
    </Group>
  );
}

function EntryRow({ entry, lessonId, first, onEdit }: { entry: Entry; lessonId: string; first: boolean; onEdit: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  const act = (fn: () => Promise<unknown>) =>
    start(async () => {
      await fn();
      router.refresh();
    });
  const isCorrection = entry.type === 'correction';
  const sub = isCorrection ? entry.explanation : entry.type === 'cloze' ? entry.explanation : '';
  return (
    <Box px={16} py={10} className="entry-row" style={{ borderTop: first ? undefined : '1px solid var(--bemki-line)', opacity: pending ? 0.5 : 1 }}>
      <Box className={isCorrection || entry.type === 'cloze' ? 'entry-main entry-span' : 'entry-main'}>
        {isCorrection ? (
          <Group gap={8} wrap="wrap">
            <Text fz="sm" c="dimmed" td="line-through">
              {entry.text}
            </Text>
            <ArrowRight size={14} strokeWidth={1.5} color="var(--bemki-ink-subtle)" />
            <Text fz="sm">{entry.translation}</Text>
          </Group>
        ) : (
          <Text fz="sm">{entry.text}</Text>
        )}
        {sub && (
          <Text fz="xs" c="dimmed" mt={2}>
            {sub}
          </Text>
        )}
      </Box>
      {!isCorrection && entry.type !== 'cloze' && (
        <Text fz="sm" c="dimmed" className="entry-second">
          {entry.translation}
        </Text>
      )}
      <Box className="entry-badge">{entry.status === 'draft' && <Badge>{t('status.draft')}</Badge>}</Box>
      <Menu position="bottom-end" shadow="md">
        <Menu.Target>
          <ActionIcon size={28} aria-label={t('common.edit')} color="gray">
            <Ellipsis size={16} strokeWidth={1.5} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item onClick={onEdit}>{t('common.edit')}</Menu.Item>
          {entry.status === 'draft' ? (
            <Menu.Item onClick={() => act(() => setEntriesStatus(lessonId, [entry.id], 'ready'))}>{t('studio.markReady')}</Menu.Item>
          ) : (
            <Menu.Item onClick={() => act(() => setEntriesStatus(lessonId, [entry.id], 'draft'))}>{t('studio.markDraft')}</Menu.Item>
          )}
          <Menu.Divider />
          <Menu.Item c="var(--bemki-error)" onClick={() => confirm(t('common.confirmDelete')) && act(() => deleteEntry(entry.id))}>
            {t('common.delete')}
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
    </Box>
  );
}

function EntryForm({ lessonId, editing, onDone }: { lessonId: string; editing: Entry | null; onDone: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const [values, setValues] = useState<EntryInput>(editing ? { ...editing } : empty('vocab'));
  const [ready, setReady] = useState(editing ? editing.status === 'ready' : true);
  const [pending, start] = useTransition();
  const firstField = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  const fields = FIELDS[values.type];
  const valid = fields.every((f) => !f.required || String(values[f.key] ?? '').trim());

  const submit = () => {
    if (!valid) return;
    start(async () => {
      try {
        if (editing) {
          await updateEntry(editing.id, values);
          if ((editing.status === 'ready') !== ready) await setEntriesStatus(lessonId, [editing.id], ready ? 'ready' : 'draft');
          onDone();
        } else {
          await addEntries(lessonId, [values], ready ? 'ready' : 'draft');
          setValues(empty(values.type));
          firstField.current?.focus();
        }
        router.refresh();
      } catch {
        notifications.show({ message: t('common.somethingWrong'), color: 'red' });
      }
    });
  };

  return (
    <Paper p={16}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Stack gap={16}>
          <Group gap={12} wrap="nowrap" align="flex-start">
            <ThemeIcon size={32} c="var(--bemki-ink-muted)" bg="var(--bemki-sunken)">
              <Plus size={16} strokeWidth={1.5} />
            </ThemeIcon>
            <Box>
              <Text fw={600}>{editing ? t('studio.editItem') : t('studio.addItem')}</Text>
              <Text fz="xs" c="dimmed">
                {editing ? t('studio.editItemDesc') : t('studio.addItemDesc')}
              </Text>
            </Box>
          </Group>
          <Select
            label={t('studio.type')}
            data={CONTENT_TYPES.map((c) => ({ value: c, label: t(`contentType.${c}`) }))}
            value={values.type}
            allowDeselect={false}
            onChange={(v) => v && setValues({ ...values, type: v as ContentType })}
          />
          {fields.map((f, i) => {
            const common = {
              label: t(f.label),
              required: f.required,
              description: f.description ? t(f.description) : undefined,
              placeholder: f.placeholder ? t(f.placeholder) : undefined,
              value: String(values[f.key] ?? ''),
            };
            return f.multiline ? (
              <Textarea
                key={f.key}
                {...common}
                autosize
                minRows={2}
                ref={i === 0 ? (firstField as React.Ref<HTMLTextAreaElement>) : undefined}
                onChange={(e) => setValues({ ...values, [f.key]: e.currentTarget.value })}
              />
            ) : (
              <TextInput
                key={f.key}
                {...common}
                ref={i === 0 ? (firstField as React.Ref<HTMLInputElement>) : undefined}
                onChange={(e) => setValues({ ...values, [f.key]: e.currentTarget.value })}
              />
            );
          })}
          <Switch
            checked={ready}
            onChange={(e) => setReady(e.currentTarget.checked)}
            label={t('studio.readySwitch')}
            description={t('studio.readySwitchHint')}
            color="bemki"
          />
          <Group gap={12}>
            <Button type="submit" loading={pending} disabled={!valid} leftSection={editing ? undefined : <Plus size={16} strokeWidth={1.5} />}>
              {editing ? t('common.save') : t('studio.addItem')}
            </Button>
            {editing ? (
              <Button variant="subtle" color="gray" onClick={onDone}>
                {t('common.cancel')}
              </Button>
            ) : (
              <Text fz="xs" c="dimmed">
                {t('studio.enterHint')}
              </Text>
            )}
          </Group>
        </Stack>
      </form>
    </Paper>
  );
}

function PasteModal({ lessonId, opened, onClose }: { lessonId: string; opened: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const [text, setText] = useState('');
  const [type, setType] = useState<ContentType>('vocab');
  const [pending, start] = useTransition();
  const parsed = useMemo(() => parseBulkPaste(text, type), [text, type]);
  const n = parsed.entries.length;

  return (
    <Modal opened={opened} onClose={onClose} title={t('studio.pasteTitle')} size="xl">
      <Stack gap={16}>
        <Text fz="sm" c="dimmed">
          {t('studio.pasteHelp')}
        </Text>
        <Select
          label={t('studio.pasteDefaultType')}
          data={CONTENT_TYPES.map((c) => ({ value: c, label: t(`contentType.${c}`) }))}
          value={type}
          allowDeselect={false}
          onChange={(v) => v && setType(v as ContentType)}
          maw={280}
        />
        <Textarea
          autosize
          minRows={6}
          maxRows={16}
          value={text}
          onChange={(e) => setText(e.currentTarget.value)}
          placeholder={t('studio.pastePlaceholder')}
          data-autofocus
        />
        {text.trim() && (
          <Stack gap={8}>
            <Text fz="sm" fw={600}>
              {t('studio.pastePreview', { count: n })}
            </Text>
            {n > 0 && (
              <Paper p={0} shadow="none" style={{ maxHeight: 220, overflow: 'auto' }}>
                {parsed.entries.map((e, i) => (
                  <Group key={i} px={12} py={8} gap={12} wrap="nowrap" style={{ borderTop: i ? '1px solid var(--bemki-line)' : undefined }}>
                    <Badge variant="outline" style={{ flexShrink: 0 }}>
                      {t(`contentType.${e.type}`)}
                    </Badge>
                    <Text fz="sm" style={{ flex: 1 }} truncate>
                      {e.text}
                    </Text>
                    <Text fz="sm" c="dimmed" style={{ flex: 1 }} truncate>
                      {e.translation || e.explanation}
                    </Text>
                  </Group>
                ))}
              </Paper>
            )}
            {parsed.errors.length > 0 && (
              <Text fz="sm" c="var(--bemki-error)">
                {t('studio.pasteErrors', { count: parsed.errors.length, lines: parsed.errors.map((e) => e.line).join(', ') })}
              </Text>
            )}
          </Stack>
        )}
        <Group justify="flex-end">
          <Button variant="subtle" color="gray" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            disabled={n === 0}
            loading={pending}
            onClick={() =>
              start(async () => {
                const added = await addEntries(lessonId, parsed.entries, 'draft');
                notifications.show({ message: t('studio.added', { count: added }) });
                setText('');
                onClose();
                router.refresh();
              })
            }
          >
            {t('studio.pasteAdd', { count: n })}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
