'use client';
import { Anchor, Autocomplete, Button, Pill, Select, Text, Textarea, TextInput } from '@mantine/core';
import { ChevronDown, Merge } from 'lucide-react';
import { useRef, useState } from 'react';
import type { NoteType } from '@/db/schema';
import { NOTE_TYPES } from '@/lib/anki/cards';
import { useI18n } from '@/lib/i18n/client';
import type { CardError, InboxCard } from './InboxClient';
import classes from './inbox.module.css';

type Edit = Partial<Pick<InboxCard, 'front' | 'back' | 'notes' | 'noteType' | 'deck' | 'tags'>>;

/** The open card's fields. The index card above follows every keystroke; a field saves when it loses focus. */
export function CardEditor({
  card,
  problem,
  decks,
  onChange,
  onSave,
  onMerge,
  merging,
}: {
  card: InboxCard;
  problem: CardError;
  decks: string[];
  onChange: (edit: Edit) => void;
  onSave: (edit?: Edit) => void;
  onMerge?: () => void;
  merging: boolean;
}) {
  const { t } = useI18n();
  const [adding, setAdding] = useState(false);
  const added = useRef(false);
  const cloze = card.noteType === 'cloze';
  const lang = t(`courses.${card.courseCode}`);
  const translated = ['vocab', 'phrase', 'idiom'].includes(card.contentType);
  const blur = { onBlur: () => onSave() };
  const now = (edit: Edit) => {
    onChange(edit);
    onSave(edit);
  };
  const addTag = (raw: string) => {
    if (added.current) return;
    added.current = true;
    setAdding(false);
    const tag = raw.trim().replace(/\s+/g, '_');
    if (tag && !card.tags.includes(tag)) now({ tags: [...card.tags, tag] });
  };
  const error = problem === 'cloze' ? t('inbox.clozeMissing') : problem === 'front' ? t('inbox.frontMissing') : undefined;

  return (
    <div className={classes.editor}>
      {onMerge && (
        <div className={classes.duplicate}>
          <div>
            <Text fw={600} lh="24px">
              {t('inbox.duplicateOf', { count: card.duplicates.length })}
            </Text>
            <Text fz="sm" lh="20px" c="dimmed">
              {t('inbox.mergeHint')}
            </Text>
          </div>
          <Button variant="light" leftSection={<Merge size={16} strokeWidth={1.5} />} onClick={onMerge} disabled={merging} style={{ flexShrink: 0 }}>
            {t('inbox.merge')}
          </Button>
        </div>
      )}
      {card.source && (
        <div className={classes.source}>
          <span className="tabular">{t('slides.position', { n: card.source.n, total: card.source.total })}</span>
          <Anchor href={card.source.url} target="_blank" rel="noreferrer">
            {t('inbox.fullSize')}
          </Anchor>
        </div>
      )}
      {card.exportedOn && (
        <Text fz="sm" lh="20px" c="dimmed">
          {[t('inbox.inAnkiSince', { date: card.exportedOn }), t('inbox.exportedNote')].join('. ')}
        </Text>
      )}
      {cloze ? (
        <Textarea data-card-front label={t('inbox.clozeText')} autosize minRows={2} value={card.front} error={error} onChange={(e) => onChange({ front: e.currentTarget.value })} {...blur} />
      ) : (
        <TextInput data-card-front label={translated ? t('inbox.frontLang', { lang }) : t('inbox.front')} value={card.front} error={error} onChange={(e) => onChange({ front: e.currentTarget.value })} {...blur} />
      )}
      <TextInput
        label={cloze ? t('inbox.backExtra') : translated ? t('inbox.backLang', { lang: t('inbox.english') }) : t('inbox.back')}
        value={card.back}
        onChange={(e) => onChange({ back: e.currentTarget.value })}
        {...blur}
      />
      <Textarea label={t('inbox.notes')} autosize minRows={2} value={card.notes} onChange={(e) => onChange({ notes: e.currentTarget.value })} {...blur} />
      <div className={classes.pairOfFields}>
        <Select
          label={t('inbox.noteType')}
          data={NOTE_TYPES.map((n) => ({ value: n, label: t(`noteType.${n}`) }))}
          value={card.noteType}
          allowDeselect={false}
          rightSection={<ChevronDown size={16} strokeWidth={1.5} />}
          onChange={(x) => x && now({ noteType: x as NoteType })}
        />
        <Autocomplete label={t('inbox.deck')} data={decks} value={card.deck} rightSection={<ChevronDown size={16} strokeWidth={1.5} />} onChange={(deck) => onChange({ deck })} {...blur} />
      </div>
      <div>
        <Text fz="sm" lh="20px" fw={600} mb={8}>
          {t('inbox.tags')}
        </Text>
        <div className={classes.tags}>
          {card.tags.map((tag) => (
            <Pill key={tag} withRemoveButton onRemove={() => now({ tags: card.tags.filter((x) => x !== tag) })} removeButtonProps={{ 'aria-label': t('inbox.removeTag', { tag }) }}>
              {tag}
            </Pill>
          ))}
          {adding ? (
            <TextInput
              size="xs"
              w={140}
              autoFocus
              aria-label={t('inbox.addTag')}
              onBlur={(e) => addTag(e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') addTag(e.currentTarget.value);
                if (e.key === 'Escape') addTag('');
              }}
            />
          ) : (
            <Anchor
              component="button"
              onClick={() => {
                added.current = false;
                setAdding(true);
              }}
            >
              {t('inbox.addTag')}
            </Anchor>
          )}
        </div>
      </div>
    </div>
  );
}
