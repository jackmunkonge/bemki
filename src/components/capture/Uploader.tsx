'use client';
import { Group, Progress, Stack, Text } from '@mantine/core';
import { DatePickerInput } from '@mantine/dates';
import { Dropzone } from '@mantine/dropzone';
import { notifications } from '@mantine/notifications';
import { Calendar, ImagePlus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { confirmScreenshotUploads, requestScreenshotUpload } from '@/app/actions/capture';
import { useI18n } from '@/lib/i18n/client';

const MAX = 15 * 1024 * 1024;
const ACCEPT = ['image/png', 'image/jpeg', 'image/webp'];

/** Files go straight from the browser to storage by presigned URL, never through the server. */
export function Uploader({ defaultDate }: { defaultDate: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [date, setDate] = useState<string | null>(defaultDate);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  const upload = async (files: File[]) => {
    if (!date || !files.length) return;
    setProgress({ done: 0, total: files.length });
    const uploaded: { key: string; filename: string; contentType: string }[] = [];
    for (const file of files) {
      try {
        const { key, url } = await requestScreenshotUpload({ filename: file.name, contentType: file.type, size: file.size });
        const r = await fetch(url, { method: 'PUT', body: file, headers: { 'content-type': file.type } });
        if (!r.ok) throw new Error(String(r.status));
        uploaded.push({ key, filename: file.name, contentType: file.type });
      } catch {
        notifications.show({ message: `${file.name}: ${t('common.somethingWrong')}`, color: 'red' });
      }
      setProgress((p) => (p ? { ...p, done: p.done + 1 } : p));
    }
    if (uploaded.length) {
      const { added } = await confirmScreenshotUploads({ date, files: uploaded });
      notifications.show({ message: t('capture.uploaded', { count: added }) });
    }
    setProgress(null);
    router.refresh();
  };

  return (
    <Stack gap={16}>
      <DatePickerInput label={t('capture.lessonDate')} value={date} onChange={setDate} valueFormat="ddd D MMM YYYY" leftSection={<Calendar size={16} strokeWidth={1.5} />} maw={260} />
      <Dropzone
        onDrop={upload}
        onReject={(rejections) => rejections.forEach((r) => notifications.show({ message: t('capture.tooBig', { name: r.file.name }), color: 'red' }))}
        maxSize={MAX}
        accept={ACCEPT}
        disabled={!!progress || !date}
        radius="md"
        styles={{ root: { borderColor: 'var(--bemki-line)', background: 'var(--bemki-paper)' } }}
      >
        <Group justify="center" gap={16} mih={120} style={{ pointerEvents: 'none' }}>
          <ImagePlus size={24} strokeWidth={1.5} color="var(--bemki-ink-muted)" />
          <div>
            <Text>{t('capture.dropzone')}</Text>
            <Text fz="sm" c="dimmed">
              {t('capture.dropzoneHint')}
            </Text>
          </div>
        </Group>
      </Dropzone>
      {progress && (
        <Stack gap={4}>
          <Text fz="sm" c="dimmed">
            {t('capture.uploading', { done: progress.done, total: progress.total })}
          </Text>
          <Progress value={(progress.done / progress.total) * 100} color="bemki" size="sm" />
        </Stack>
      )}
    </Stack>
  );
}
