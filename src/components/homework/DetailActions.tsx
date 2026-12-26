'use client';
import { ActionIcon, Button, FileInput, Group, Menu, Modal, SegmentedControl, Stack, Textarea } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { Check, Ellipsis, Paperclip } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { deleteHomework, handIn, setHomeworkStatus } from '@/app/actions/homework';
import type { CourseCode } from '@/db/schema';
import { useI18n } from '@/lib/i18n/client';
import { HomeworkModal } from './HomeworkForm';
import { MAX_ATTACHMENT, uploadAttachments } from './upload';

type Hw = { id: string; courseId: string; title: string; instructions: string; dueDate: string; status: 'not_started' | 'in_progress' | 'done' };

export function DetailActions({ hw, isStudent, canManage, courses }: { hw: Hw; isStudent: boolean; canManage: boolean; courses: { id: string; code: CourseCode }[] }) {
  const { t } = useI18n();
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [handInOpen, setHandInOpen] = useState(false);
  const [pending, start] = useTransition();
  const canReopen = isStudent && hw.status === 'done';

  return (
    <Group gap={8}>
      {isStudent && hw.status !== 'done' && (
        <SegmentedControl
          value={hw.status}
          styles={{ root: { background: 'var(--bemki-sunken)' } }}
          data={[
            { value: 'not_started', label: t('status.not_started') },
            { value: 'in_progress', label: t('status.in_progress') },
          ]}
          onChange={(v) =>
            start(async () => {
              await setHomeworkStatus(hw.id, v as Hw['status']);
              router.refresh();
            })
          }
        />
      )}
      {isStudent && hw.status !== 'done' && (
        <Button leftSection={<Check size={16} strokeWidth={1.5} />} onClick={() => setHandInOpen(true)}>
          {t('homework.handIn')}
        </Button>
      )}
      {(canManage || canReopen) && (
        <Menu position="bottom-end" shadow="md">
          <Menu.Target>
            <ActionIcon variant="default" aria-label={canManage ? t('common.edit') : t('homework.status')} loading={pending}>
              <Ellipsis size={16} strokeWidth={1.5} />
            </ActionIcon>
          </Menu.Target>
          <Menu.Dropdown>
            {canManage && <Menu.Item onClick={() => setEditOpen(true)}>{t('common.edit')}</Menu.Item>}
            {canReopen && (
              <Menu.Item
                onClick={() =>
                  start(async () => {
                    await setHomeworkStatus(hw.id, 'in_progress');
                    router.refresh();
                  })
                }
              >
                {t('status.in_progress')}
              </Menu.Item>
            )}
            {canManage && <Menu.Divider />}
            {canManage && (
              <Menu.Item
                c="var(--bemki-error)"
                onClick={() =>
                  confirm(t('common.confirmDelete')) &&
                  start(async () => {
                    await deleteHomework(hw.id);
                    notifications.show({ message: t('homework.deleted') });
                    router.push('/homework');
                  })
                }
              >
                {t('common.delete')}
              </Menu.Item>
            )}
          </Menu.Dropdown>
        </Menu>
      )}
      {canManage && editOpen && <HomeworkModal opened onClose={() => setEditOpen(false)} courses={courses} defaultDue={hw.dueDate} existing={hw} />}
      <HandInModal hwId={hw.id} opened={handInOpen} onClose={() => setHandInOpen(false)} />
    </Group>
  );
}

function HandInModal({ hwId, opened, onClose }: { hwId: string; opened: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const [note, setNote] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [pending, start] = useTransition();
  return (
    <Modal opened={opened} onClose={onClose} title={t('homework.handInTitle')} size="lg">
      <Stack gap={16}>
        <Textarea label={t('homework.handInNote')} autosize minRows={3} value={note} onChange={(e) => setNote(e.currentTarget.value)} data-autofocus />
        <FileInput label={t('homework.handInFiles')} placeholder={t('homework.addAttachment')} multiple clearable value={files} onChange={setFiles} leftSection={<Paperclip size={16} strokeWidth={1.5} />} />
        <Group justify="flex-end">
          <Button variant="subtle" color="gray" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            loading={pending}
            onClick={() =>
              start(async () => {
                const big = files.find((f) => f.size > MAX_ATTACHMENT);
                if (big) {
                  notifications.show({ message: t('homework.tooBig', { name: big.name }), color: 'red' });
                  return;
                }
                const submissionId = await handIn(hwId, note);
                if (files.length) await uploadAttachments(hwId, files, 'submission', submissionId);
                notifications.show({ message: t('homework.handedInToast') });
                onClose();
                router.refresh();
              })
            }
          >
            {t('homework.handIn')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
