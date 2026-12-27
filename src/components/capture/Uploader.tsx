'use client';
import { Progress, Stack, Text } from '@mantine/core';
import { DatePickerInput } from '@mantine/dates';
import { Dropzone } from '@mantine/dropzone';
import { ChevronDown, Images } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { confirmScreenshotUploads, requestScreenshotUpload } from '@/app/actions/capture';
import { useI18n } from '@/lib/i18n/client';
import { toast } from '@/components/toast';
import classes from './capture.module.css';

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
        toast(`${file.name}: ${t('common.somethingWrong')}`);
      }
      setProgress((p) => (p ? { ...p, done: p.done + 1 } : p));
    }
    try {
      if (uploaded.length) {
        const { added } = await confirmScreenshotUploads({ date, files: uploaded });
        toast(t('capture.uploaded', { count: added }));
      }
    } catch {
      toast(t('common.somethingWrong'));
    }
    setProgress(null);
    router.refresh();
  };

  return (
    <Stack gap={20}>
      <DatePickerInput label={t('capture.lessonDate')} value={date} onChange={setDate} valueFormat="ddd D MMM" rightSection={<ChevronDown size={16} strokeWidth={1.5} />} rightSectionPointerEvents="none" />
      <Dropzone
        onDrop={upload}
        onReject={(rejections) => rejections.forEach((r) => toast(t('capture.tooBig', { name: r.file.name })))}
        maxSize={MAX}
        accept={ACCEPT}
        disabled={!!progress || !date}
        className={classes.drop}
      >
        <Images size={20} strokeWidth={1.5} color="var(--bemki-ink-muted)" />
        <Text fw={600} lh="24px" mt={8}>
          <span className={classes.withMouse}>{t('capture.dropzone')}</span>
          <span className={classes.withTouch}>{t('capture.dropzonePhone')}</span>
        </Text>
        <Text fz="sm" lh="20px" c="dimmed" mt={4}>
          {t('capture.dropzoneHint')}
        </Text>
      </Dropzone>
      {progress && (
        <Stack gap={8} role="status">
          <Text fz="sm" lh="20px" c="dimmed" className="tabular">
            {t('capture.uploading', { done: progress.done, total: progress.total })}
          </Text>
          <Progress value={(progress.done / progress.total) * 100} color="bemki" size="sm" radius="xl" aria-hidden />
        </Stack>
      )}
    </Stack>
  );
}
