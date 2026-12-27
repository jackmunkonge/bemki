'use client';
import { Anchor, Button, Popover, Select, Stack, Switch } from '@mantine/core';
import type { NoteType } from '@/db/schema';
import { NOTE_TYPES } from '@/lib/anki/cards';
import { useI18n } from '@/lib/i18n/client';
import classes from './inbox.module.css';

export type FilterValues = { noteType: NoteType | null; tag: string | null; duplicates: boolean };
export const noFilters: FilterValues = { noteType: null, tag: null, duplicates: false };

/** Note type, tag and duplicates, behind one button. It turns soft accent while a filter is on. */
export function Filters({ value, onChange, tags, duplicates }: { value: FilterValues; onChange: (v: FilterValues) => void; tags: string[]; duplicates: number }) {
  const { t } = useI18n();
  const on = [value.noteType, value.tag, value.duplicates].filter(Boolean).length;
  return (
    <Popover position="bottom-end" shadow="md" radius={12} width={280} trapFocus returnFocus>
      <Popover.Target>
        <Button className={classes.filterButton} data-on={on > 0 || undefined} variant="unstyled">
          {t('inbox.filters')}
          {on > 0 && <span className="tabular">&nbsp;{on}</span>}
        </Button>
      </Popover.Target>
      <Popover.Dropdown p={16}>
        <Stack gap={16}>
          <Select
            label={t('inbox.noteType')}
            placeholder={t('inbox.allNoteTypes')}
            data={NOTE_TYPES.map((n) => ({ value: n, label: t(`noteType.${n}`) }))}
            value={value.noteType}
            onChange={(v) => onChange({ ...value, noteType: v as NoteType | null })}
            clearable
            comboboxProps={{ withinPortal: false }}
          />
          {tags.length > 0 && (
            <Select label={t('inbox.tags')} placeholder={t('inbox.allTags')} data={tags} value={value.tag} onChange={(tag) => onChange({ ...value, tag })} clearable searchable comboboxProps={{ withinPortal: false }} />
          )}
          <Switch
            color="bemki"
            checked={value.duplicates}
            disabled={!duplicates && !value.duplicates}
            onChange={(e) => onChange({ ...value, duplicates: e.currentTarget.checked })}
            label={t('inbox.showDuplicates')}
            description={t('inbox.duplicates', { count: duplicates })}
          />
          {on > 0 && (
            <Anchor component="button" ta="left" onClick={() => onChange(noFilters)}>
              {t('inbox.clearFilters')}
            </Anchor>
          )}
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}
