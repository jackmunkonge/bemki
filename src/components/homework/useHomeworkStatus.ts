'use client';
import { useRef, useState } from 'react';
import { setHomeworkStatus } from '@/app/actions/homework';
import { toast } from '@/components/toast';
import type { Homework } from '@/db/schema';
import { useI18n } from '@/lib/i18n/client';

type Status = Homework['status'];

/**
 * Homework that can be ticked off in place. The change shows at once and goes
 * back if it doesn't save. A row ticked here stays on screen even when the
 * server's list has dropped it, until the page is left.
 */
export function useHomeworkStatus<H extends Pick<Homework, 'id' | 'title' | 'status' | 'dueDate'>>(items: H[]) {
  const { t } = useI18n();
  const [local, setLocal] = useState<Record<string, { item: H; status: Status }>>({});
  // What to go back to when a ticked row is reopened.
  const before = useRef<Record<string, Status>>({});

  const known = new Set(items.map((h) => h.id));
  const rows = [...items, ...Object.values(local).filter((l) => !known.has(l.item.id)).map((l) => l.item)]
    .map((h) => ({ ...h, status: local[h.id]?.status ?? h.status }))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const save = async (item: H, status: Status) => {
    const was = item.status;
    setLocal((l) => ({ ...l, [item.id]: { item, status } }));
    if (status === 'done') {
      before.current[item.id] = was;
      toast(t('homework.doneToast'), {
        label: t('common.undo'),
        onClick: () => {
          void save({ ...item, status: 'done' }, was);
        },
      });
    }
    try {
      await setHomeworkStatus(item.id, status);
    } catch {
      setLocal((l) => ({ ...l, [item.id]: { item, status: was } }));
      toast(t('common.notSaved'), { label: t('common.tryAgain'), onClick: () => void save(item, status) });
    }
  };

  const toggle = (item: H) => {
    if (item.status === 'done') {
      void save(item, before.current[item.id] ?? 'not_started');
    } else void save(item, 'done');
  };

  return { rows, toggle, save };
}
