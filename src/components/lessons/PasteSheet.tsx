'use client';
import { Button, Select, Text, Textarea } from '@mantine/core';
import { TriangleAlert } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Sheet, SheetActions } from '@/components/Sheet';
import type { ContentType } from '@/db/schema';
import { cardFace, CONTENT_TYPES } from '@/lib/anki/cards';
import { useI18n } from '@/lib/i18n/client';
import { parseBulkPaste, type ParsedEntry } from '@/lib/paste/parser';
import classes from './studio.module.css';

const NEEDS = { meaning: 'studio.pasteNeedsMeaning', arrow: 'studio.pasteNeedsArrow', gap: 'studio.pasteNeedsGap' } as const;
/** How many rows a phone previews before "and 2 more". */
const PHONE_ROWS = 3;

export function PasteSheet({ opened, onClose, onAdd }: { opened: boolean; onClose: () => void; /** Resolves to false when nothing was saved. */ onAdd: (items: ParsedEntry[]) => Promise<boolean> }) {
  const { t } = useI18n();
  const [text, setText] = useState('');
  const [type, setType] = useState<ContentType>('vocab');
  const [busy, setBusy] = useState(false);
  const { entries, errors } = useMemo(() => parseBulkPaste(text, type), [text, type]);
  const n = entries.length;

  const add = async () => {
    setBusy(true);
    if (await onAdd(entries)) {
      setText('');
      onClose();
    }
    setBusy(false);
  };
  const sub = (e: ParsedEntry) => (e.type === 'correction' ? t('studio.pasteWas', { text: e.text }) : e.translation || e.explanation);
  const title = (e: ParsedEntry) => (e.type === 'correction' ? e.translation : e.type === 'cloze' ? cardFace({ front: e.text, back: '' }).front : e.text);

  return (
    <Sheet opened={opened} onClose={onClose} title={t('studio.pasteTitle')} description={t('studio.pasteHelp')} width={880}>
      <div className={classes.paste}>
        <div className={classes.fields}>
          <Textarea label={t('studio.pasteLines')} placeholder={t('studio.pastePlaceholder')} autosize minRows={5} maxRows={12} value={text} onChange={(e) => setText(e.currentTarget.value)} classNames={{ input: classes.lines }} data-autofocus />
          <Select label={t('studio.pasteDefaultType')} data={CONTENT_TYPES.map((c) => ({ value: c, label: t(`contentType.${c}`) }))} value={type} allowDeselect={false} onChange={(v) => v && setType(v as ContentType)} />
        </div>
        <div className={classes.found} aria-live="polite">
          <Text fz="sm" lh="20px" fw={600}>
            {t('studio.pastePreview', { count: n })}
          </Text>
          {n > 0 && (
            <ul className={classes.foundRows}>
              {entries.map((e, i) => (
                <li key={i} className="bemki-fade">
                  <span>
                    <b>{title(e)}</b>
                    <span>{sub(e)}</span>
                  </span>
                  <small>{t(`contentType.${e.type}`)}</small>
                </li>
              ))}
            </ul>
          )}
          {n > PHONE_ROWS && (
            <Text fz="sm" lh="20px" c="dimmed" hiddenFrom="sm">
              {t('studio.pasteMore', { count: n - PHONE_ROWS })}
            </Text>
          )}
          {errors.map((e) => (
            <div key={e.line} className={classes.unread}>
              <TriangleAlert size={16} strokeWidth={1.5} aria-hidden />
              {t(NEEDS[e.needs], { line: e.line })}
            </div>
          ))}
        </div>
      </div>
      <SheetActions>
        <Button variant="subtle" color="gray" c="var(--bemki-ink)" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button disabled={!n} loading={busy} onClick={add}>
          {t('studio.pasteAdd', { count: n })}
        </Button>
      </SheetActions>
    </Sheet>
  );
}
