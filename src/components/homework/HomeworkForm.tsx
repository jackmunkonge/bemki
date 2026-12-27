'use client';
import { Button, Select, Textarea, TextInput } from '@mantine/core';
import { DatePickerInput } from '@mantine/dates';
import { ChevronDown, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { deleteAttachment, deleteHomework, saveHomework } from '@/app/actions/homework';
import { Sheet, SheetActions } from '@/components/Sheet';
import { toast } from '@/components/toast';
import type { CourseCode } from '@/db/schema';
import { useI18n } from '@/lib/i18n/client';
import { anyTooBig, FilePicker, type SavedFile } from './FilePicker';
import classes from './homework.module.css';
import { uploadAttachments } from './upload';

export type HomeworkClass = { id: string; code: CourseCode };
export type EditableHomework = { id: string; courseId: string; title: string; instructions: string; dueDate: string; files: SavedFile[] };

/** Deletes after asking, then goes back to the list. */
export function useDeleteHomework(id: string) {
  const { t } = useI18n();
  const router = useRouter();
  return async () => {
    if (!confirm(t('homework.confirmDelete'))) return;
    try {
      await deleteHomework(id);
      router.push('/homework');
      toast(t('homework.deleted'));
    } catch {
      toast(t('common.somethingWrong'));
    }
  };
}

type FormProps = { opened: boolean; onClose: () => void; courses: HomeworkClass[]; about?: string; defaultDue: string; existing?: EditableHomework; canDelete?: boolean };

/** New and Edit are the same panel. It is mounted fresh each time it opens, so it always starts from what is saved. */
export function HomeworkSheet(props: FormProps) {
  const { t } = useI18n();
  return (
    <Sheet opened={props.opened} onClose={props.onClose} title={t(props.existing ? 'homework.edit' : 'homework.new')} description={props.about}>
      <Form {...props} />
    </Sheet>
  );
}

function Form({ onClose, courses, defaultDue, existing, canDelete }: FormProps) {
  const { t } = useI18n();
  const router = useRouter();
  const [v, setV] = useState({ courseId: existing?.courseId ?? courses[0]?.id ?? '', title: existing?.title ?? '', instructions: existing?.instructions ?? '', dueDate: existing?.dueDate ?? defaultDue });
  const [files, setFiles] = useState<File[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const remove = useDeleteHomework(existing?.id ?? '');

  const submit = async () => {
    setBusy(true);
    try {
      const id = await saveHomework({ ...v, id: existing?.id });
      const uploaded = files.length ? await uploadAttachments(id, files, 'brief').catch(() => 0) : 0;
      for (const f of removed) await deleteAttachment(f);
      onClose();
      if (existing) router.refresh();
      else router.push(`/homework/${id}`);
      if (uploaded < files.length) toast(t('homework.filesFailed'));
      else if (existing) toast(t('common.saved'));
    } catch {
      toast(t('common.somethingWrong'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className={classes.form}
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      {courses.length > 1 && !existing && (
        <Select label={t('settings.courses')} data={courses.map((c) => ({ value: c.id, label: t(`courses.${c.code}`) }))} value={v.courseId} allowDeselect={false} onChange={(x) => x && setV({ ...v, courseId: x })} />
      )}
      <TextInput label={t('homework.titleLabel')} value={v.title} maxLength={300} onChange={(e) => setV({ ...v, title: e.currentTarget.value })} data-autofocus />
      <Textarea label={t('homework.instructions')} autosize minRows={3} maxRows={10} value={v.instructions} onChange={(e) => setV({ ...v, instructions: e.currentTarget.value })} />
      <DatePickerInput label={t('homework.dueLabel')} value={v.dueDate} onChange={(d) => d && setV({ ...v, dueDate: d })} valueFormat="ddd D MMM" rightSection={<ChevronDown size={16} strokeWidth={1.5} />} rightSectionPointerEvents="none" />
      <FilePicker files={files} onChange={setFiles} saved={existing?.files.filter((f) => !removed.includes(f.id))} onRemoveSaved={(id) => setRemoved([...removed, id])} />
      {existing && canDelete && (
        <div>
          <Button variant="subtle" color="gray" c="var(--bemki-error)" ml={-16} onClick={remove}>
            {t('homework.deleteThis')}
          </Button>
        </div>
      )}
      <SheetActions>
        <Button variant="subtle" color="gray" c="var(--bemki-ink)" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" loading={busy} disabled={!v.title.trim() || !v.courseId || anyTooBig(files)}>
          {t(existing ? 'common.save' : 'homework.add')}
        </Button>
      </SheetActions>
    </form>
  );
}

export function NewHomeworkButton({ courses, about, defaultDue }: { courses: HomeworkClass[]; about?: string; defaultDue: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button leftSection={<Plus size={16} strokeWidth={1.5} />} onClick={() => setOpen(true)}>
        {t('homework.new')}
      </Button>
      <HomeworkSheet opened={open} onClose={() => setOpen(false)} courses={courses} about={about} defaultDue={defaultDue} />
    </>
  );
}
