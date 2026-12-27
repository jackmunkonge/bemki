'use client';
import { Autocomplete, Button, Menu, Popover, Stack, Text } from '@mantine/core';
import { Check, FolderInput, Layers, Tag, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { NoteType } from '@/db/schema';
import { NOTE_TYPES } from '@/lib/anki/cards';
import { useI18n } from '@/lib/i18n/client';
import classes from './inbox.module.css';

const icon = { size: 16, strokeWidth: 1.5 };

/** Replaces the filters while cards are ticked. On a phone it sticks to the bottom. */
export function BulkBar({
  count,
  status,
  decks,
  tags,
  busy,
  onApprove,
  onNoteType,
  onTag,
  onDeck,
  onDelete,
}: {
  count: number;
  status: 'suggested' | 'approved' | 'exported';
  decks: string[];
  tags: string[];
  busy: boolean;
  onApprove: () => void;
  onNoteType: (n: NoteType) => void;
  onTag: (v: string) => void;
  onDeck: (v: string) => void;
  onDelete: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className={`${classes.bulk} bemki-rise`} role="toolbar" aria-label={t('inbox.selected', { count })}>
      <Text fz="sm" fw={600} className={`${classes.bulkCount} tabular`}>
        {t('inbox.selected', { count })}
      </Text>
      <div className={classes.bulkTools}>
        <Menu shadow="md" position="bottom-start" radius={12}>
          <Menu.Target>
            <Tool icon={<Layers {...icon} />} label={t('inbox.setNoteType')} disabled={busy} />
          </Menu.Target>
          <Menu.Dropdown>
            {NOTE_TYPES.map((n) => (
              <Menu.Item key={n} onClick={() => onNoteType(n)}>
                {t(`noteType.${n}`)}
              </Menu.Item>
            ))}
          </Menu.Dropdown>
        </Menu>
        <BulkInput icon={<FolderInput {...icon} />} label={t('inbox.moveToDeck')} title={t('inbox.moveToDeckTitle')} data={decks} onSubmit={onDeck} disabled={busy} />
        <BulkInput icon={<Tag {...icon} />} label={t('inbox.addTag')} title={t('inbox.addTagTitle')} data={tags} onSubmit={onTag} disabled={busy} />
        {status !== 'exported' && <Tool icon={<Trash2 {...icon} />} label={t('inbox.deleteSelected')} onClick={onDelete} disabled={busy} />}
      </div>
      {status === 'suggested' && (
        <Button className={classes.bulkApprove} leftSection={<Check {...icon} />} onClick={onApprove} loading={busy}>
          {t('inbox.approveSelected', { count })}
        </Button>
      )}
    </div>
  );
}

/** An icon with its name, or the icon alone on a phone. */
function Tool({ icon, label, ...props }: { icon: ReactNode; label: string; disabled?: boolean; onClick?: () => void; ref?: React.Ref<HTMLButtonElement> }) {
  return (
    <Button variant="subtle" color="gray" c="var(--bemki-ink)" px={12} aria-label={label} title={label} {...props}>
      {icon}
      <span className={classes.toolLabel}>{label}</span>
    </Button>
  );
}

/** A small popover with one field, for "Add tag" and "Move to deck". */
function BulkInput({ icon, label, title, data, onSubmit, disabled }: { icon: ReactNode; label: string; title: string; data: string[]; onSubmit: (v: string) => void; disabled: boolean }) {
  const { t } = useI18n();
  const [opened, setOpened] = useState(false);
  const [value, setValue] = useState('');
  const submit = () => {
    if (!value.trim()) return;
    onSubmit(value.trim());
    setValue('');
    setOpened(false);
  };
  return (
    <Popover opened={opened} onChange={setOpened} position="bottom-start" shadow="md" radius={12} trapFocus returnFocus>
      <Popover.Target>
        <Tool icon={icon} label={label} disabled={disabled} onClick={() => setOpened((o) => !o)} />
      </Popover.Target>
      <Popover.Dropdown p={16}>
        <Stack gap={12} w={240}>
          <Autocomplete label={title} data={data} value={value} onChange={setValue} onKeyDown={(e) => e.key === 'Enter' && submit()} comboboxProps={{ withinPortal: false }} />
          <Button variant="light" onClick={submit} disabled={!value.trim()}>
            {t('common.save')}
          </Button>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}
