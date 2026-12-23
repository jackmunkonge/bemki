'use client';
import { Button, FileButton, Group, Modal, Stack, Text, Textarea } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { Download, Upload } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { createReadingBatch, importReadingResults } from '@/app/actions/capture';
import { useI18n } from '@/lib/i18n/client';
import { todayLocalISO } from '@/lib/client-dates';

/** Download batch (light) next to Import results (subtle). */
export function BatchActions({ waiting, primary = false }: { waiting: number; primary?: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const [downloading, startDownload] = useTransition();
  const [importOpen, setImportOpen] = useState(false);

  const download = () =>
    startDownload(async () => {
      try {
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
        notifications.show({ message: t('common.somethingWrong'), color: 'red' });
      }
    });

  return (
    <>
      <Group gap={8}>
        <Button
          variant={primary ? 'filled' : 'light'}
          leftSection={<Download size={16} strokeWidth={1.5} />}
          onClick={download}
          loading={downloading}
          disabled={waiting === 0}
        >
          {t('capture.downloadBatch')}
        </Button>
        <Button variant="subtle" color="gray" c="var(--bemki-ink)" leftSection={<Upload size={16} strokeWidth={1.5} />} onClick={() => setImportOpen(true)}>
          {t('capture.importResults')}
        </Button>
      </Group>
      <ImportModal opened={importOpen} onClose={() => setImportOpen(false)} />
    </>
  );
}

function ImportModal({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = (raw: string) =>
    start(async () => {
      setError(null);
      const r = await importReadingResults(raw);
      if (!r.ok) {
        setError(t(`capture.errors.${r.error}`, { version: r.version ?? '', detail: r.detail ?? '' }));
        return;
      }
      const s = r.summary;
      const lines = [
        s.screenshotsRead === 0 && s.cardsCreated === 0 ? t('capture.importedNothing') : t('capture.imported', { screenshots: s.screenshotsRead, cards: s.cardsCreated }),
      ];
      if (s.leftInQueue) lines.push(t('capture.leftInQueue', { count: s.leftInQueue }));
      if (s.unknown) lines.push(t('capture.unknownIds', { count: s.unknown }));
      notifications.show({ message: lines.join('. '), autoClose: 8000 });
      setText('');
      onClose();
      router.refresh();
    });

  return (
    <Modal opened={opened} onClose={onClose} title={t('capture.importTitle')} size="lg">
      <Stack gap={16}>
        <Text fz="sm" c="dimmed">
          {t('capture.importDesc')}
        </Text>
        <FileButton accept="application/json,.json" onChange={async (file) => file && submit(await file.text())}>
          {(props) => (
            <Button {...props} variant="light" leftSection={<Upload size={16} strokeWidth={1.5} />} loading={pending}>
              {t('capture.chooseFile')}
            </Button>
          )}
        </FileButton>
        <Textarea label={t('capture.orPaste')} autosize minRows={4} maxRows={12} value={text} onChange={(e) => setText(e.currentTarget.value)} styles={{ input: { fontFamily: 'ui-monospace, monospace', fontSize: 12 } }} />
        {error && (
          <Text fz="sm" c="var(--bemki-error)">
            {error}
          </Text>
        )}
        <Group justify="flex-end">
          <Button variant="subtle" color="gray" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button onClick={() => submit(text)} disabled={!text.trim()} loading={pending}>
            {t('capture.import')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
