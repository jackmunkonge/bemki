'use client';
import { Button } from '@mantine/core';
import { RefreshCw } from 'lucide-react';
import { useEffect, useSyncExternalStore } from 'react';
import { PageMessage } from '@/components/PageMessage';
import { useI18n } from '@/lib/i18n/client';

const subscribe = (changed: () => void) => {
  window.addEventListener('online', changed);
  window.addEventListener('offline', changed);
  return () => {
    window.removeEventListener('online', changed);
    window.removeEventListener('offline', changed);
  };
};

export default function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  const { t } = useI18n();
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  useEffect(() => console.error(error), [error]);
  return (
    <PageMessage
      title={t(online ? 'errors.title' : 'errors.offline')}
      text={t(online ? 'errors.reload' : 'errors.offlineHint')}
      action={
        <Button variant="light" leftSection={<RefreshCw size={16} strokeWidth={1.5} />} onClick={() => retry()}>
          {t('common.tryAgain')}
        </Button>
      }
    />
  );
}
