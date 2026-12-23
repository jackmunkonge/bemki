'use client';
import { Button, FileInput, Group, Modal, Select, Stack, Textarea, TextInput } from '@mantine/core';
import { DatePickerInput } from '@mantine/dates';
import { notifications } from '@mantine/notifications';
import { Calendar, Paperclip, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { saveHomework } from '@/app/actions/homework';
import type { CourseCode } from '@/db/schema';
import { COURSE_FLAG } from '@/lib/courses';
import { useI18n } from '@/lib/i18n/client';
import { MAX_ATTACHMENT, uploadAttachments } from './upload';

type Course = { id: string; code: CourseCode };
type Existing = { id: string; courseId: string; title: string; instructions: string; dueDate: string };

export function HomeworkModal({ opened, onClose, courses, defaultDue, existing }: { opened: boolean; onClose: () => void; courses: Course[]; defaultDue: string; existing?: Existing }) {
  const { t } = useI18n();
  const router = useRouter();
  const [v, setV] = useState({ courseId: existing?.courseId ?? courses[0]?.id ?? '', title: existing?.title ?? '', instructions: existing?.instructions ?? '', dueDate: existing?.dueDate ?? defaultDue });
  const [files, setFiles] = useState<File[]>([]);
  const [pending, start] = useTransition();

  const submit = () =>
    start(async () => {
      const big = files.find((f) => f.size > MAX_ATTACHMENT);
      if (big) {
        notifications.show({ message: t('homework.tooBig', { name: big.name }), color: 'red' });
        return;
      }
      try {
        const id = await saveHomework({ ...v, id: existing?.id });
        if (files.length) await uploadAttachments(id, files, 'brief');
        onClose();
        if (existing) router.refresh();
        else router.push(`/homework/${id}`);
      } catch {
        notifications.show({ message: t('common.somethingWrong'), color: 'red' });
      }
    });

  return (
    <Modal opened={opened} onClose={onClose} title={existing ? t('homework.edit') : t('homework.new')} size="lg">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Stack gap={16}>
          {courses.length > 1 && !existing && (
            <Select
              label={t('homework.course')}
              data={courses.map((c) => ({ value: c.id, label: `${COURSE_FLAG[c.code]} ${t(`courses.${c.code}`)}` }))}
              value={v.courseId}
              allowDeselect={false}
              onChange={(x) => x && setV({ ...v, courseId: x })}
            />
          )}
          <TextInput label={t('homework.titleLabel')} required value={v.title} onChange={(e) => setV({ ...v, title: e.currentTarget.value })} data-autofocus />
          <Textarea label={t('homework.instructions')} autosize minRows={3} maxRows={10} value={v.instructions} onChange={(e) => setV({ ...v, instructions: e.currentTarget.value })} />
          <DatePickerInput label={t('homework.dueLabel')} required value={v.dueDate} onChange={(d) => d && setV({ ...v, dueDate: d })} valueFormat="ddd D MMM YYYY" leftSection={<Calendar size={16} strokeWidth={1.5} />} maw={260} />
          <FileInput label={t('homework.attachments')} placeholder={t('homework.addAttachment')} multiple clearable value={files} onChange={setFiles} leftSection={<Paperclip size={16} strokeWidth={1.5} />} />
          <Group justify="flex-end">
            <Button variant="subtle" color="gray" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={pending} disabled={!v.title.trim() || !v.courseId}>
              {existing ? t('common.save') : t('homework.new')}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}

export function NewHomeworkButton({ courses, defaultDue }: { courses: Course[]; defaultDue: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button leftSection={<Plus size={16} strokeWidth={1.5} />} onClick={() => setOpen(true)}>
        {t('homework.new')}
      </Button>
      {open && <HomeworkModal opened onClose={() => setOpen(false)} courses={courses} defaultDue={defaultDue} />}
    </>
  );
}
