'use client';
import { Button, Group, SegmentedControl, Textarea } from '@mantine/core';
import { Pencil, Trash2, Upload } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { handIn, setHomeworkStatus } from '@/app/actions/homework';
import { Sheet, SheetActions } from '@/components/Sheet';
import { toast } from '@/components/toast';
import type { Homework } from '@/db/schema';
import { useI18n } from '@/lib/i18n/client';
import { anyTooBig, FilePicker } from './FilePicker';
import { HomeworkSheet, useDeleteHomework, type EditableHomework } from './HomeworkForm';
import { uploadAttachments } from './upload';

const quiet = { variant: 'subtle', color: 'gray', c: 'var(--bemki-ink)' } as const;

/** Edit and Delete for whoever manages homework, Hand in for the student. */
export function DetailActions({ hw, about, isStudent, canManage, handedIn, notifies }: { hw: EditableHomework; about?: string; isStudent: boolean; canManage: boolean; handedIn: boolean; notifies: string | null }) {
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);
  const remove = useDeleteHomework(hw.id);
  return (
    <Group gap={8}>
      {canManage && (
        <Button {...quiet} leftSection={<Pencil size={16} strokeWidth={1.5} />} onClick={() => setEditing(true)}>
          {t('common.edit')}
        </Button>
      )}
      {canManage && !isStudent && (
        <Button {...quiet} leftSection={<Trash2 size={16} strokeWidth={1.5} />} onClick={remove}>
          {t('common.delete')}
        </Button>
      )}
      {isStudent && <HandIn hwId={hw.id} again={handedIn} notifies={notifies} />}
      {canManage && <HomeworkSheet opened={editing} onClose={() => setEditing(false)} courses={[]} about={about} defaultDue={hw.dueDate} existing={hw} canDelete={isStudent} />}
    </Group>
  );
}

function HandIn({ hwId, again, notifies }: { hwId: string; again: boolean; notifies: string | null }) {
  const { t } = useI18n();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  // Handed-in work leaves upwards; a cancelled sheet goes back down.
  const [sent, setSent] = useState(false);
  const [note, setNote] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      const submissionId = await handIn(hwId, note);
      const uploaded = files.length ? await uploadAttachments(hwId, files, 'submission', submissionId).catch(() => 0) : 0;
      setSent(true);
      setOpen(false);
      setNote('');
      setFiles([]);
      toast(t(uploaded < files.length ? 'homework.filesFailed' : 'homework.handedInToast'));
      router.refresh();
    } catch {
      toast(t('common.somethingWrong'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button
        leftSection={<Upload size={16} strokeWidth={1.5} />}
        onClick={() => {
          setSent(false);
          setOpen(true);
        }}
      >
        {t(again ? 'homework.handInAgain' : 'homework.handIn')}
      </Button>
      <Sheet opened={open} onClose={() => setOpen(false)} lift={sent} title={t('homework.handInTitle')} description={notifies ? t('homework.notifies', { name: notifies }) : undefined}>
        <Textarea label={t('homework.handInNote')} autosize minRows={4} maxRows={12} value={note} onChange={(e) => setNote(e.currentTarget.value)} data-autofocus />
        <FilePicker label={t('homework.handInFiles')} files={files} onChange={setFiles} />
        <SheetActions>
          <Button {...quiet} onClick={() => setOpen(false)}>
            {t('common.cancel')}
          </Button>
          <Button loading={busy} disabled={(!note.trim() && !files.length) || anyTooBig(files)} onClick={submit}>
            {t('homework.handIn')}
          </Button>
        </SheetActions>
      </Sheet>
    </>
  );
}

type Status = Homework['status'];

/** Saves as soon as it is picked, and goes back if it doesn't save. Give it the status as `key`, so a hand-in updates it. */
export function StatusControl({ id, status }: { id: string; status: Status }) {
  const { t } = useI18n();
  const [value, setValue] = useState(status);
  const pick = async (next: Status) => {
    const was = value;
    setValue(next);
    try {
      await setHomeworkStatus(id, next);
      toast(t('homework.statusChanged'));
    } catch {
      setValue(was);
      toast(t('common.notSaved'), { label: t('common.tryAgain'), onClick: () => void pick(next) });
    }
  };
  return (
    <SegmentedControl
      fullWidth
      value={value}
      aria-label={t('homework.status')}
      onChange={(v) => void pick(v as Status)}
      data={(['not_started', 'in_progress', 'done'] as const).map((s) => ({ value: s, label: t(`status.${s}`) }))}
    />
  );
}
