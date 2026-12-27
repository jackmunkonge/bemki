'use client';
import { Button, Group } from '@mantine/core';
import { Download, Upload } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { createReadingBatch } from '@/app/actions/capture';
import { useI18n } from '@/lib/i18n/client';
import { todayLocalISO } from '@/lib/client-dates';
import { toast } from '@/components/toast';
import { ImportSheet } from './ImportSheet';
import { GATHER_EVENT } from './gather';

/** Download batch and Import results. On the capture page, `primary` makes the download the page's one filled button. */
export function BatchActions({ waiting, primary = false }: { waiting: number; primary?: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const [downloading, startDownload] = useTransition();
  const [importOpen, setImportOpen] = useState(false);

  const download = () =>
    startDownload(async () => {
      try {
        document.dispatchEvent(new Event(GATHER_EVENT));
        const batch = await createReadingBatch();
        if (!batch) return;
        const { default: JSZip } = await import('jszip');
        const zip = new JSZip();
        const images = zip.folder('screenshots')!;
        await Promise.all(
          batch.files.map(async (f) => {
            const r = await fetch(f.url);
            if (!r.ok) throw new Error(`Download failed: ${f.name}`);
            images.file(f.name, await r.blob());
          }),
        );
        zip.file('PROMPT.md', batch.prompt);
        zip.file('schema.json', batch.schema);
        const blob = await zip.generateAsync({ type: 'blob' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `bemki-batch-${todayLocalISO()}.zip`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
        router.refresh();
      } catch {
        toast(t('common.somethingWrong'));
      }
    });

  const downloadButton = (
    <Button variant={primary ? 'filled' : 'light'} leftSection={<Download size={16} strokeWidth={1.5} />} onClick={download} loading={downloading} disabled={waiting === 0}>
      {t('capture.downloadBatch')}
    </Button>
  );
  const importButton = (
    <Button variant={primary ? 'light' : 'subtle'} color={primary ? undefined : 'gray'} c={primary ? undefined : 'var(--bemki-ink)'} leftSection={<Upload size={16} strokeWidth={1.5} />} onClick={() => setImportOpen(true)}>
      {t('capture.importResults')}
    </Button>
  );
  return (
    <>
      <Group gap={8}>
        {primary ? importButton : downloadButton}
        {primary ? downloadButton : importButton}
      </Group>
      <ImportSheet opened={importOpen} onClose={() => setImportOpen(false)} />
    </>
  );
}
