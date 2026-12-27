'use client';
import { Anchor, Button, FileButton, Text } from '@mantine/core';
import { Paperclip } from 'lucide-react';
import { fileSize, FileRow } from '@/components/FileRow';
import { useI18n } from '@/lib/i18n/client';
import classes from './homework.module.css';
import { MAX_ATTACHMENT } from './upload';

/** Files saved earlier, shown beside the ones being added. */
export type SavedFile = { id: string; filename: string; size: number };

export const anyTooBig = (files: File[]) => files.some((f) => f.size > MAX_ATTACHMENT);

export function FilePicker({ label, files, onChange, saved = [], onRemoveSaved }: { label?: string; files: File[]; onChange: (f: File[]) => void; saved?: SavedFile[]; onRemoveSaved?: (id: string) => void }) {
  const { t } = useI18n();
  const remove = (name: string, onClick: () => void) => (
    <Anchor component="button" type="button" onClick={onClick} aria-label={`${t('common.remove')}: ${name}`}>
      {t('common.remove')}
    </Anchor>
  );
  return (
    <div className={classes.files}>
      {label && (
        <Text fz="sm" lh="20px" fw={600}>
          {label}
        </Text>
      )}
      {saved.map((f) => (
        <FileRow key={f.id} name={f.filename} info={fileSize(f.size)} action={remove(f.filename, () => onRemoveSaved?.(f.id))} />
      ))}
      {files.map((f, i) => (
        <FileRow key={`${f.name}-${i}`} name={f.name} info={fileSize(f.size)} error={f.size > MAX_ATTACHMENT} action={remove(f.name, () => onChange(files.filter((_, n) => n !== i)))} />
      ))}
      {files
        .filter((f) => f.size > MAX_ATTACHMENT)
        .map((f, i) => (
          <Text key={i} role="alert" fz="sm" lh="20px" c="var(--bemki-error)">
            {t('homework.tooBig', { name: f.name })}
          </Text>
        ))}
      <FileButton multiple onChange={(added) => onChange([...files, ...added])}>
        {(props) => (
          <Button {...props} variant="light" leftSection={<Paperclip size={16} strokeWidth={1.5} />}>
            {t('homework.addAttachment')}
          </Button>
        )}
      </FileButton>
    </div>
  );
}
