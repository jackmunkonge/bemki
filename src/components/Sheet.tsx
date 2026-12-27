'use client';
import { ActionIcon, Modal, Text } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { X } from 'lucide-react';
import { useRef, type PointerEvent, type ReactNode } from 'react';
import { useI18n } from '@/lib/i18n/client';
import { SPRING_MS } from '@/lib/motion';
import classes from './sheet.module.css';

const CLOSE_AT = 96;

/**
 * A panel over the page: centred from tablet up, a sheet from the bottom on a
 * phone, where pulling it down closes it. `lift` sends it off upwards instead,
 * for work that has been handed in.
 */
export function Sheet({ opened, onClose, title, description, width = 560, lift = false, children }: { opened: boolean; onClose: () => void; title: ReactNode; description?: ReactNode; width?: number; lift?: boolean; children: ReactNode }) {
  const { t } = useI18n();
  const phone = useMediaQuery('(max-width: 47.99em)', false, { getInitialValueInEffect: false });
  const drag = useRef<{ y: number; el: HTMLElement } | null>(null);

  const down = (e: PointerEvent<HTMLElement>) => {
    const el = e.currentTarget.closest<HTMLElement>('[data-sheet]');
    if (!phone || !el || (e.target as HTMLElement).closest('button')) return;
    drag.current = { y: e.clientY, el };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d) return;
    d.el.style.transition = 'none';
    d.el.style.transform = `translateY(${Math.max(0, e.clientY - d.y)}px)`;
  };
  const up = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    if (e.type !== 'pointercancel' && e.clientY - d.y >= CLOSE_AT) return onClose();
    d.el.style.transition = 'transform 200ms var(--bemki-ease)';
    d.el.style.transform = '';
  };

  return (
    <Modal.Root
      opened={opened}
      onClose={onClose}
      centered={!phone}
      size={width}
      transitionProps={{
        duration: phone || lift ? SPRING_MS : 200,
        transition: {
          in: { opacity: 1, transform: 'none' },
          out: lift ? { opacity: 0, transform: 'translateY(-100dvh)' } : phone ? { opacity: 1, transform: 'translateY(100%)' } : { opacity: 0, transform: 'translateY(8px)' },
          common: {},
          transitionProperty: 'transform, opacity',
        },
        timingFunction: phone || lift ? 'var(--bemki-spring)' : 'var(--bemki-ease)',
      }}
      classNames={{ content: classes.content, inner: classes.inner, body: classes.body }}
    >
      <Modal.Overlay backgroundOpacity={0.35} color="#2B2622" transitionProps={{ duration: 200 }} />
      <Modal.Content data-sheet>
        <div className={classes.head} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <div className={classes.titles}>
            <Modal.Title fz={17} lh="24px" fw={600}>
              {title}
            </Modal.Title>
            {description && (
              <Text fz="sm" lh="20px" c="dimmed">
                {description}
              </Text>
            )}
          </div>
          <ActionIcon onClick={onClose} aria-label={t('common.close')} c="var(--bemki-ink)" className={classes.close}>
            <X size={20} strokeWidth={1.5} />
          </ActionIcon>
        </div>
        <Modal.Body>{children}</Modal.Body>
      </Modal.Content>
    </Modal.Root>
  );
}

/** Cancel and the main button at the end of a sheet: right-aligned, or half each on a phone. */
export function SheetActions({ children }: { children: ReactNode }) {
  return <div className={classes.actions}>{children}</div>;
}
