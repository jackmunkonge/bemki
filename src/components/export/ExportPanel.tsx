'use client';
import { Button, Stack, Switch } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { Download } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { exportCsv } from '@/app/actions/export';
import { useI18n } from '@/lib/i18n/client';

export function ExportPanel({ backlog, exported }: { backlog: number; exported: number }) {
  const { t } = useI18n();
  const router = useRouter();
  const [includeExported, setIncludeExported] = useState(false);
  const [pending, start] = useTransition();
  const available = backlog + (includeExported ? exported : 0);
  return (
    <Stack gap={20} align="flex-start">
      <Switch
        checked={includeExported}
        onChange={(e) => setIncludeExported(e.currentTarget.checked)}
        label={t('export.includeExported')}
        description={t('export.includeExportedHint')}
        disabled={exported === 0}
        color="bemki"
      />
      <Button
        leftSection={<Download size={16} strokeWidth={1.5} />}
        disabled={available === 0}
        loading={pending}
        onClick={() =>
          start(async () => {
            const r = await exportCsv(includeExported);
            if (!r) {
              notifications.show({ message: t('export.nothing') });
              return;
            }
            // A BOM so spreadsheet apps read the accents right; Anki ignores it.
            const blob = new Blob(['\ufeff', r.csv], { type: 'text/csv;charset=utf-8' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = r.filename;
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
            notifications.show({ message: t('export.exported', { count: r.count }) });
            router.refresh();
          })
        }
      >
        {t('export.exportCsv')}
      </Button>
    </Stack>
  );
}
