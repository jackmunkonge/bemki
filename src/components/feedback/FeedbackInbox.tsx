'use client';
import { Anchor, Button, Popover, SegmentedControl, Select, Stack, Text, Textarea } from '@mantine/core';
import { MessageSquare } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState, useTransition } from 'react';
import { replyToFeedback, setFeedbackStatus } from '@/app/actions/feedback';
import { toast } from '@/components/toast';
import type { FeedbackStatus } from '@/db/schema';
import { useI18n } from '@/lib/i18n/client';
import classes from './feedback.module.css';

const STATUSES: FeedbackStatus[] = ['new', 'planned', 'done', 'wont_do'];

/** Status in the open, type and importance behind Filters. All of it lives in the URL. */
export function FeedbackFilters({ counts }: { counts: Partial<Record<FeedbackStatus, number>> }) {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const set = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    next.delete('id');
    router.replace(`${pathname}?${next}`, { scroll: false });
  };
  const on = ['type', 'rating'].filter((k) => params.get(k)).length;
  return (
    <div className={classes.bar}>
      <SegmentedControl
        value={params.get('status') ?? 'new'}
        aria-label={t('feedback.status')}
        onChange={(v) => set({ status: v })}
        data={STATUSES.map((s) => ({
          value: s,
          label: (
            <>
              {t(`feedback.statuses.${s}`)}
              <span className={`${classes.count} tabular`}> {counts[s] ?? 0}</span>
            </>
          ),
        }))}
      />
      <Popover position="bottom-end" shadow="md" radius={12} width={280} trapFocus returnFocus>
        <Popover.Target>
          <Button className={classes.filterButton} data-on={on > 0 || undefined} variant="unstyled">
            {t('feedback.filters')}
            {on > 0 && <span className="tabular">&nbsp;{on}</span>}
          </Button>
        </Popover.Target>
        <Popover.Dropdown p={16}>
          <Stack gap={16}>
            <Select
              label={t('feedback.type')}
              placeholder={t('feedback.allTypes')}
              data={(['bug', 'feature'] as const).map((v) => ({ value: v, label: t(`feedback.types.${v}`) }))}
              value={params.get('type')}
              onChange={(v) => set({ type: v })}
              clearable
              comboboxProps={{ withinPortal: false }}
            />
            <Select
              label={t('feedback.importanceLabel')}
              placeholder={t('feedback.anyImportance')}
              data={([5, 4, 3, 2, 1] as const).map((n) => ({ value: String(n), label: t(`feedback.ratings.r${n}`) }))}
              value={params.get('rating')}
              onChange={(v) => set({ rating: v })}
              clearable
              comboboxProps={{ withinPortal: false }}
            />
            {on > 0 && (
              <Anchor component="button" ta="left" onClick={() => set({ type: null, rating: null })}>
                {t('inbox.clearFilters')}
              </Anchor>
            )}
          </Stack>
        </Popover.Dropdown>
      </Popover>
    </div>
  );
}

export function StatusControl({ id, status, senderName }: { id: string; status: FeedbackStatus; senderName: string | null }) {
  const { t } = useI18n();
  const router = useRouter();
  const [value, setValue] = useState(status);
  const pick = async (next: FeedbackStatus) => {
    const was = value;
    setValue(next);
    try {
      await setFeedbackStatus(id, next);
      toast(t('common.saved'));
      router.refresh();
    } catch {
      setValue(was);
      toast(t('common.notSaved'), { label: t('common.tryAgain'), onClick: () => void pick(next) });
    }
  };
  return (
    <div>
      <Text fz="sm" lh="20px" fw={600} mb={8}>
        {t('feedback.status')}
      </Text>
      <SegmentedControl fullWidth value={value} aria-label={t('feedback.status')} onChange={(v) => void pick(v as FeedbackStatus)} data={STATUSES.map((s) => ({ value: s, label: t(`feedback.statuses.${s}`) }))} />
      {senderName && (
        <Text fz="sm" lh="20px" mt={8} c="dimmed">
          {t('feedback.statusNote', { name: senderName })}
        </Text>
      )}
    </div>
  );
}

export function ReplyForm({ id, senderName }: { id: string; senderName: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [body, setBody] = useState('');
  const [pending, start] = useTransition();
  const send = () =>
    start(async () => {
      try {
        await replyToFeedback(id, body);
        setBody('');
        toast(t('feedback.replied'));
        router.refresh();
      } catch {
        toast(t('common.somethingWrong'), { label: t('common.tryAgain'), onClick: send });
      }
    });
  return (
    <Stack gap={16} align="flex-start">
      <Textarea w="100%" label={t('feedback.reply', { name: senderName })} placeholder={t('feedback.replyPlaceholder')} autosize minRows={3} value={body} onChange={(e) => setBody(e.currentTarget.value)} />
      <Button leftSection={<MessageSquare size={16} strokeWidth={1.5} />} disabled={!body.trim()} loading={pending} onClick={send}>
        {t('feedback.sendReply')}
      </Button>
    </Stack>
  );
}
