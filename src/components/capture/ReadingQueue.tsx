'use client';
import { Button, Text, UnstyledButton } from '@mantine/core';
import { Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { deleteScreenshot } from '@/app/actions/capture';
import { SlideViewer, type Slide } from '@/components/SlideViewer';
import { toast } from '@/components/toast';
import { useI18n } from '@/lib/i18n/client';
import classes from './capture.module.css';
import { GATHER_EVENT } from './gather';

export type QueueGroup = { date: string; label: string; uploaded: string; slides: (Slide & { inBatch: boolean })[] };

/** Slides not read yet, on one sheet per lesson. */
export function ReadingQueue({ groups }: { groups: QueueGroup[] }) {
  const { t } = useI18n();
  const all = groups.flatMap((g) => g.slides);
  const [open, setOpen] = useState<{ id: string; from: DOMRect | null } | null>(null);
  // Slides that arrive while the page is open drop in one by one.
  const [first] = useState(() => new Set(all.map((s) => s.id)));
  const fresh = all.filter((s) => !first.has(s.id)).map((s) => s.id);
  const sheet = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const gather = () => {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      for (const mat of sheet.current?.querySelectorAll<HTMLElement>('[data-mat]') ?? []) {
        const to = mat.getBoundingClientRect();
        mat.querySelectorAll<HTMLElement>('[data-slide]').forEach((el, i) => {
          const r = el.getBoundingClientRect();
          const dx = to.x + to.width / 2 - (r.x + r.width / 2);
          const dy = to.y + to.height / 2 - (r.y + r.height / 2);
          el.animate([{ transform: 'none' }, { transform: `translate(${dx}px, ${dy}px) rotate(${((i % 3) - 1) * 3}deg)`, offset: 0.7 }, { transform: 'none' }], { duration: 1100, easing: 'cubic-bezier(0.2, 0, 0, 1)' });
        });
      }
    };
    document.addEventListener(GATHER_EVENT, gather);
    return () => document.removeEventListener(GATHER_EVENT, gather);
  }, []);

  const remove = async (id: string) => {
    if (!confirm(t('common.confirmDelete'))) return;
    setOpen(null);
    try {
      await deleteScreenshot(id);
    } catch {
      toast(t('common.notSaved'), { label: t('common.tryAgain'), onClick: () => void remove(id) });
    }
  };
  const index = open ? all.findIndex((s) => s.id === open.id) : -1;

  return (
    <div className={classes.queue} ref={sheet}>
      {groups.map((g) => (
        <div key={g.date}>
          <div className={classes.groupHead}>
            <Text lh="24px" fw={600}>
              {g.label}
            </Text>
            <Text fz="sm" lh="20px" c="dimmed">
              {g.uploaded}
            </Text>
          </div>
          <div className={classes.mat} data-mat>
            {g.slides.map((s, i) => (
              <UnstyledButton
                key={s.id}
                data-slide
                className={classes.slide}
                data-fresh={fresh.includes(s.id) || undefined}
                style={{ animationDelay: fresh.includes(s.id) ? `${fresh.indexOf(s.id) * 40}ms` : undefined }}
                aria-label={t('slides.open', { n: i + 1 })}
                onClick={(e) => setOpen({ id: s.id, from: e.currentTarget.querySelector('img')?.getBoundingClientRect() ?? null })}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.url} alt="" loading="lazy" />
                <span>{s.inBatch ? t('status.in_batch') : t('slides.name', { n: i + 1 })}</span>
              </UnstyledButton>
            ))}
          </div>
        </div>
      ))}
      <SlideViewer
        slides={all}
        index={index < 0 ? null : index}
        origin={open?.from}
        onIndex={(i) => setOpen({ id: all[i].id, from: null })}
        onClose={() => setOpen(null)}
        action={(s) => (
          <Button variant="subtle" color="gray" c="var(--bemki-ink)" leftSection={<Trash2 size={16} strokeWidth={1.5} />} onClick={() => void remove(s.id)}>
            {t('capture.delete')}
          </Button>
        )}
      />
    </div>
  );
}
