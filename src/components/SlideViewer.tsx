'use client';
import { ActionIcon, Modal, Text } from '@mantine/core';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
import { useI18n } from '@/lib/i18n/client';
import classes from './slides.module.css';

export type Slide = { id: string; url: string; name: string };

const SWIPE = 48;

/** One screenshot at full size over the page. Swipe or use the arrow keys to move between slides. */
export function SlideViewer({ slides, index, onIndex, onClose, origin, action }: { slides: Slide[]; index: number | null; onIndex: (i: number) => void; onClose: () => void; /** The thumbnail it grows from. */ origin?: DOMRect | null; action?: (slide: Slide) => ReactNode }) {
  const { t } = useI18n();
  const start = useRef<number | null>(null);
  const slide = index === null ? undefined : slides[index];
  const go = (by: number) => index !== null && slides[index + by] && onIndex(index + by);

  /** Grows the picture from its thumbnail once it has its size. */
  const grow = (img: HTMLImageElement | null) => {
    if (!img || !origin || img.dataset.grown || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    img.dataset.grown = '1';
    const to = img.getBoundingClientRect();
    if (!to.width) return;
    const dx = origin.x + origin.width / 2 - (to.x + to.width / 2);
    const dy = origin.y + origin.height / 2 - (to.y + to.height / 2);
    img.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${origin.width / to.width})` }, { transform: 'none' }], { duration: 240, easing: 'cubic-bezier(0.2, 0, 0, 1)' });
  };

  return (
    <Modal
      opened={!!slide}
      onClose={onClose}
      fullScreen
      withCloseButton={false}
      padding={0}
      transitionProps={{ transition: 'fade', duration: 150 }}
      styles={{ content: { background: 'var(--bemki-sunken)' }, body: { height: '100%' } }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') go(-1);
        if (e.key === 'ArrowRight') go(1);
      }}
    >
      {slide && index !== null && (
        <div className={classes.viewer}>
          <div className={classes.bar}>
            <Text fz="sm" fw={600} style={{ flex: 1 }}>
              {t('slides.position', { n: index + 1, total: slides.length })}
            </Text>
            {action?.(slide)}
            <ActionIcon onClick={onClose} aria-label={t('common.close')} c="var(--bemki-ink)" data-autofocus>
              <X size={20} strokeWidth={1.5} />
            </ActionIcon>
          </div>
          <div
            className={classes.stage}
            onPointerDown={(e) => (start.current = e.clientX)}
            onPointerUp={(e) => {
              const dx = e.clientX - (start.current ?? e.clientX);
              start.current = null;
              if (Math.abs(dx) > SWIPE) go(dx < 0 ? 1 : -1);
            }}
            onPointerCancel={() => (start.current = null)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img key={slides.length > 1 ? 'slide' : slide.id} src={slide.url} alt={slide.name} draggable={false} onLoad={(e) => grow(e.currentTarget)} />
          </div>
          {slides.length > 1 && (
            <div className={classes.nav}>
              <ActionIcon variant="default" size={44} radius="xl" onClick={() => go(-1)} disabled={index === 0} aria-label={t('slides.prev')}>
                <ChevronLeft size={20} strokeWidth={1.5} />
              </ActionIcon>
              <ActionIcon variant="default" size={44} radius="xl" onClick={() => go(1)} disabled={index === slides.length - 1} aria-label={t('slides.next')}>
                <ChevronRight size={20} strokeWidth={1.5} />
              </ActionIcon>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
