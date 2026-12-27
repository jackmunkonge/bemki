'use client';
import { Modal, UnstyledButton } from '@mantine/core';
import { useDisclosure, useHotkeys } from '@mantine/hooks';
import { BookOpen, ClipboardList, Inbox, NotebookPen, Search as SearchIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type KeyboardEvent } from 'react';
import { searchEverything } from '@/app/actions/search';
import { useI18n } from '@/lib/i18n/client';
import type { SearchHit } from '@/lib/services/search';
import classes from './search.module.css';

const ICON = { card: Inbox, item: NotebookPen, homework: ClipboardList, lesson: BookOpen };

/** The header's search: a box on desktop, an icon on tablet. Ctrl or Cmd K opens it anywhere. */
export function Search() {
  const { t } = useI18n();
  const [opened, { open, close }] = useDisclosure();
  useHotkeys([['mod+K', open]], []);
  return (
    <>
      <UnstyledButton className={classes.trigger} onClick={open} aria-label={t('search.placeholder')} aria-keyshortcuts="Meta+K Control+K">
        <SearchIcon size={18} strokeWidth={1.5} />
        <span className={classes.triggerText}>{t('search.placeholder')}</span>
      </UnstyledButton>
      <Modal.Root
        opened={opened}
        onClose={close}
        size={640}
        yOffset={120}
        transitionProps={{
          duration: 200,
          transition: { in: { opacity: 1, transform: 'none' }, out: { opacity: 0, transform: 'translateY(-8px)' }, transitionProperty: 'transform, opacity' },
          timingFunction: 'var(--bemki-ease)',
        }}
        classNames={{ content: classes.panel }}
      >
        <Modal.Overlay backgroundOpacity={0.35} color="#2B2622" transitionProps={{ duration: 200 }} />
        <Modal.Content aria-label={t('search.label')}>
          <Panel onClose={close} />
        </Modal.Content>
      </Modal.Root>
    </>
  );
}

function Panel({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const [q, setQ] = useState('');
  // The last answer stays up while the next one loads, so the panel doesn't flicker.
  const [found, setFound] = useState<{ q: string; hits: SearchHit[]; failed?: boolean } | null>(null);
  const [at, setAt] = useState(0);
  const needle = q.trim();
  const shown = needle ? found : null;

  useEffect(() => {
    if (!needle) return;
    let current = true;
    const id = setTimeout(async () => {
      const next = await searchEverything(needle).then(
        (hits) => ({ q: needle, hits }),
        () => ({ q: needle, hits: [], failed: true }),
      );
      if (!current) return;
      setFound(next);
      setAt(0);
    }, 150);
    return () => {
      current = false;
      clearTimeout(id);
    };
  }, [needle]);

  const go = (hit: SearchHit) => {
    onClose();
    router.push(hit.href);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const hits = shown?.hits ?? [];
    if (!hits.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setAt((i) => (i + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length);
    }
    // Only opens what answers the words in the box.
    if (e.key === 'Enter' && shown?.q === needle) go(hits[at]);
  };

  return (
    <>
      <div className={classes.bar}>
        <SearchIcon size={20} strokeWidth={1.5} aria-hidden />
        <input
          className={classes.input}
          value={q}
          onChange={(e) => setQ(e.currentTarget.value)}
          onKeyDown={onKeyDown}
          data-autofocus
          role="combobox"
          aria-label={t('search.placeholder')}
          placeholder={t('search.placeholder')}
          aria-expanded={!!shown?.hits.length}
          aria-controls="search-results"
          aria-activedescendant={shown?.hits.length ? `search-${at}` : undefined}
          autoComplete="off"
          spellCheck={false}
        />
        <button type="button" className={classes.esc} onClick={onClose} aria-label={t('common.close')}>
          Esc
        </button>
      </div>
      <div id="search-results" role="listbox" aria-label={t('search.results')}>
        {shown?.hits.map((hit, i) => {
          const Icon = ICON[hit.kind];
          return (
            <div key={hit.kind + hit.id} id={`search-${i}`} role="option" aria-selected={i === at} className={classes.hit} onMouseMove={() => setAt(i)} onClick={() => go(hit)}>
              <Icon size={20} strokeWidth={1.5} aria-hidden />
              <span className={classes.text}>
                <span className={classes.title}>{hit.title}</span>
                <span className={classes.info}>{hit.info}</span>
              </span>
            </div>
          );
        })}
      </div>
      {shown && !shown.hits.length && (
        <p className={classes.none} role="status">
          {shown.failed ? t('common.somethingWrong') : t('search.none', { q: shown.q })}
        </p>
      )}
    </>
  );
}
