'use client';
import { ActionIcon, Box, Text, Tooltip } from '@mantine/core';
import { X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { deleteScreenshot } from '@/app/actions/capture';
import { useI18n } from '@/lib/i18n/client';

export function QueueItem({ id, url, inBatch }: { id: string; url: string; inBatch: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Box pos="relative" style={{ opacity: pending ? 0.4 : 1 }}>
      <Box component="a" href={url} target="_blank" rel="noreferrer" display="block" style={{ aspectRatio: '16 / 9', borderRadius: 6, overflow: 'hidden', border: '1px solid var(--bemki-line)', background: 'var(--bemki-sunken)' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      </Box>
      {inBatch && (
        <Tooltip label={t('capture.inBatchHint')}>
          <Text fz="xs" c="dimmed" mt={4}>
            {t('status.in_batch')}
          </Text>
        </Tooltip>
      )}
      <ActionIcon
        pos="absolute"
        top={6}
        right={6}
        size={24}
        variant="default"
        radius="xl"
        aria-label={t('capture.delete')}
        onClick={() =>
          confirm(t('common.confirmDelete')) &&
          start(async () => {
            await deleteScreenshot(id);
            router.refresh();
          })
        }
      >
        <X size={14} strokeWidth={1.5} />
      </ActionIcon>
    </Box>
  );
}
