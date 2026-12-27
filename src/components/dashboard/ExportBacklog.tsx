'use client';
import { Button, Text } from '@mantine/core';
import { Download } from 'lucide-react';
import { useState } from 'react';
import { exportCards } from '@/app/actions/export';
import { CardEdges } from '@/components/CardEdges';
import { Section } from '@/components/Section';
import { toast } from '@/components/toast';
import type { CourseCode } from '@/db/schema';
import { useI18n } from '@/lib/i18n/client';
import { saveFile } from '@/lib/save-file';
import classes from './dashboard.module.css';

/** Approved cards not yet in Anki, and the CSV that takes them there. */
export function ExportBacklog({ count, code, lastExported }: { count: number; code: CourseCode; lastExported: string }) {
  const { t } = useI18n();
  // While exporting, the strip keeps the count it started with, so the sweep isn't cut short by the refresh.
  const [leaving, setLeaving] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      const file = await exportCards({ format: 'csv', courses: [code], includeExported: false });
      if (!file) return;
      setLeaving(file.count);
      saveFile(file);
      setTimeout(() => {
        setLeaving(null);
        toast(t('export.exported', { count: file.count }));
      }, 400);
    } catch {
      toast(t('common.notSaved'), { label: t('common.tryAgain'), onClick: () => void run() });
    } finally {
      setBusy(false);
    }
  };

  const shown = leaving ?? count;
  return (
    <Section title={t('dashboard.exportBacklog')} description={shown ? t('dashboard.backlog', { count: shown }) : t('dashboard.backlogClear')} className={classes.backlog}>
      <div className={classes.backlogBody}>
        {shown > 0 ? <CardEdges count={shown} sweeping={leaving !== null} /> : <span />}
        <div className={classes.backlogActions}>
          <Button variant="light" leftSection={<Download size={16} strokeWidth={1.5} />} onClick={run} loading={busy} disabled={count === 0}>
            {t('export.exportCsv')}
          </Button>
          <Text fz="sm" lh="20px" c="dimmed">
            {lastExported}
          </Text>
        </div>
      </div>
    </Section>
  );
}
