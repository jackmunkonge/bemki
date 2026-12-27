'use client';
import { Button, CopyButton, Textarea } from '@mantine/core';
import { Copy } from 'lucide-react';
import { useI18n } from '@/lib/i18n/client';
import classes from './settings/settings.module.css';

/** A link to hand on: read-only, wrapping when it is long, with Copy beside it. */
export function CopyField({ label, value }: { label: string; value: string }) {
  const { t } = useI18n();
  return (
    <div className={classes.copy}>
      <Textarea label={label} value={value} readOnly autosize minRows={1} onFocus={(e) => e.currentTarget.select()} />
      <CopyButton value={value} timeout={2000}>
        {({ copied, copy }) => (
          <Button
            variant="light"
            leftSection={<Copy size={16} strokeWidth={1.5} />}
            onClick={copy}
          >
            <span aria-live="polite">{copied ? t('common.copied') : t('common.copy')}</span>
          </Button>
        )}
      </CopyButton>
    </div>
  );
}
