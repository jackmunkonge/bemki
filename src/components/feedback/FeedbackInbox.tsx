'use client';
import { Button, Group, SegmentedControl, Select, Stack, Text, Textarea } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState, useTransition } from 'react';
import { replyToFeedback, setFeedbackStatus } from '@/app/actions/feedback';
import type { FeedbackStatus } from '@/db/schema';
import { useI18n } from '@/lib/i18n/client';

const STATUSES: FeedbackStatus[] = ['new', 'planned', 'done', 'wont_do'];

export function FeedbackFilters({ counts }: { counts: Partial<Record<FeedbackStatus, number>> }) {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const set = (key: string, value: string | null) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete('id');
    router.replace(`${pathname}?${next}`);
  };
  return (
    <Group justify="space-between" gap={12} mb={16}>
      <SegmentedControl
        value={params.get('status') ?? 'new'}
        onChange={(v) => set('status', v)}
        styles={{ root: { background: 'var(--bemki-sunken)' } }}
        data={STATUSES.map((s) => ({
          value: s,
          label: (
            <Group gap={6} wrap="nowrap" justify="center">
              <span>{t(`feedback.statuses.${s}`)}</span>
              <Text span fz="xs" c="dimmed" className="tabular">
                {counts[s] ?? 0}
              </Text>
            </Group>
          ),
        }))}
      />
      <Group gap={8}>
        <Select
          placeholder={t('feedback.allTypes')}
          data={(['bug', 'feature'] as const).map((v) => ({ value: v, label: t(`feedback.types.${v}`) }))}
          value={params.get('type')}
          onChange={(v) => set('type', v)}
          clearable
          w={170}
        />
        <Select
          placeholder={t('feedback.anyImportance')}
          data={[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: t('feedback.importanceN', { n }) }))}
          value={params.get('rating')}
          onChange={(v) => set('rating', v)}
          clearable
          w={170}
        />
      </Group>
    </Group>
  );
}

export function StatusControl({ id, status, senderName }: { id: string; status: FeedbackStatus; senderName: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [value, setValue] = useState(status);
  const [, start] = useTransition();
  return (
    <Stack gap={8}>
      <Text fz="sm" fw={600}>
        {t('feedback.status')}
      </Text>
      <SegmentedControl
        value={value}
        onChange={(v) =>
          start(async () => {
            setValue(v as FeedbackStatus);
            await setFeedbackStatus(id, v);
            notifications.show({ message: t('common.saved') });
            router.refresh();
          })
        }
        styles={{ root: { background: 'var(--bemki-sunken)', alignSelf: 'flex-start' } }}
        data={STATUSES.map((s) => ({ value: s, label: t(`feedback.statuses.${s}`) }))}
      />
      <Text fz="xs" c="dimmed">
        {t('feedback.statusNote', { name: senderName })}
      </Text>
    </Stack>
  );
}

export function ReplyForm({ id, senderName }: { id: string; senderName: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [body, setBody] = useState('');
  const [pending, start] = useTransition();
  return (
    <Stack gap={12}>
      <Textarea label={t('feedback.reply', { name: senderName })} placeholder={t('feedback.replyPlaceholder')} autosize minRows={3} value={body} onChange={(e) => setBody(e.currentTarget.value)} />
      <Group justify="flex-end">
        <Button
          disabled={!body.trim()}
          loading={pending}
          onClick={() =>
            start(async () => {
              await replyToFeedback(id, body);
              setBody('');
              notifications.show({ message: t('feedback.replied') });
              router.refresh();
            })
          }
        >
          {t('feedback.sendReply')}
        </Button>
      </Group>
    </Stack>
  );
}
