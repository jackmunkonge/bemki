'use client';
import { Anchor, Button, Select, Switch, Text, Textarea, TextInput } from '@mantine/core';
import { Plus } from 'lucide-react';
import { useRef, useState, type Ref } from 'react';
import { SheetActions } from '@/components/Sheet';
import { PileCard } from '@/components/pile/PileCard';
import pile from '@/components/pile/pile.module.css';
import type { ContentType, CourseCode } from '@/db/schema';
import { cardFieldsFromEntry, CONTENT_TYPES, DEFAULT_NOTE_TYPE, isCloze } from '@/lib/anki/cards';
import { useI18n } from '@/lib/i18n/client';
import { SPRING_MS } from '@/lib/motion';
import { toCloze } from '@/lib/paste/parser';
import { emptyValues, FIELDS, isExtra, valuesOf, type Entry, type Values } from './fields';
import classes from './studio.module.css';

/**
 * Adds items one after another, or edits one. The card above the fields is the
 * one the student will get. `inSheet` is the phone's version.
 */
export function EntryForm({ editing, code, student, inSheet = false, onSave, onDone }: { editing: Entry | null; code: CourseCode; student: string | null; inSheet?: boolean; /** Resolves to false when it wasn't saved. */ onSave: (values: Values, ready: boolean) => Promise<boolean>; onDone: () => void }) {
  const { t } = useI18n();
  const [v, setV] = useState<Values>(editing ? valuesOf(editing) : emptyValues('vocab'));
  const [ready, setReady] = useState(editing ? editing.status === 'ready' : true);
  const [more, setMore] = useState(!inSheet || !!(editing?.example || editing?.explanation));
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<Values | null>(null);
  const first = useRef<HTMLInputElement>(null);
  const fields = FIELDS[v.type];
  const valid = fields.every((f) => !f.required || v[f.key].trim()) && (v.type !== 'cloze' || isCloze(toCloze(v.text)));

  const submit = async () => {
    if (!valid || busy) return;
    if (editing) {
      setBusy(true);
      if (await onSave(v, ready)) onDone();
      else setBusy(false);
      return;
    }
    // Cleared at once, so the next item can be typed while this one saves.
    setSent(v);
    setTimeout(() => setSent(null), SPRING_MS);
    setV(emptyValues(v.type));
    first.current?.focus();
    if (!(await onSave(v, ready))) setV((now) => (now.text || now.translation ? now : v));
  };

  const card = (x: Values) => {
    const face = cardFieldsFromEntry({ ...x, text: x.type === 'cloze' ? toCloze(x.text) : x.text });
    const filled = !!x.text.trim() && !!(x.translation.trim() || x.type === 'cloze' || x.type === 'grammar');
    return <PileCard front={face.front} back={face.back} noteType={DEFAULT_NOTE_TYPE[x.type]} code={code} rule={filled ? 'drawn' : 'waiting'} />;
  };

  return (
    <form
      className={classes.form}
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <div className={classes.preview} aria-hidden>
        <div className={`${pile.pile} ${classes.pile}`}>
          {[2, 1].map((pos) => (
            <div key={pos} className={pile.card} data-pos={pos}>
              <div className={pile.index} />
            </div>
          ))}
          <div className={pile.card} data-pos={0} style={{ cursor: 'default' }}>
            {card(v)}
          </div>
          {sent && <div className={`${pile.card} ${classes.sent}`}>{card(sent)}</div>}
        </div>
        <Text fz="xs" lh="16px" c="dimmed">
          {student ? t('studio.cardOf', { name: student }) : t('studio.cardOfStudent')}
        </Text>
      </div>
      <Select
        label={t('studio.type')}
        data={CONTENT_TYPES.map((c) => ({ value: c, label: t(`contentType.${c}`) }))}
        value={v.type}
        allowDeselect={false}
        onChange={(x) => x && setV({ ...v, type: x as ContentType })}
      />
      <div key={v.type} className={`${classes.fields} bemki-fade`}>
        {fields
          .filter((f) => more || !isExtra(f))
          .map((f, i) => {
            const common = {
              label: t(f.label),
              description: f.description && t(f.description),
              placeholder: f.placeholder && t(f.placeholder),
              value: v[f.key],
              onChange: (e: { currentTarget: { value: string } }) => {
                const { value } = e.currentTarget;
                setV((now) => ({ ...now, [f.key]: value }));
              },
            };
            return f.multiline ? <Textarea key={f.key} {...common} autosize minRows={2} /> : <TextInput key={f.key} {...common} ref={i === 0 ? (first as Ref<HTMLInputElement>) : undefined} data-autofocus={(i === 0 && inSheet) || undefined} autoComplete="off" />;
          })}
        {!more && fields.some(isExtra) && (
          <Anchor component="button" type="button" ta="left" onClick={() => setMore(true)}>
            {t('studio.moreFields')}
          </Anchor>
        )}
      </div>
      <Switch color="bemki" checked={ready} onChange={(e) => setReady(e.currentTarget.checked)} label={t('studio.readySwitch')} description={t('studio.readySwitchHint')} />
      {inSheet ? (
        <SheetActions>
          <Button variant="subtle" color="gray" c="var(--bemki-ink)" onClick={onDone}>
            {t(editing ? 'common.cancel' : 'common.close')}
          </Button>
          <Button type="submit" loading={busy} disabled={!valid}>
            {t(editing ? 'common.save' : 'studio.addItem')}
          </Button>
        </SheetActions>
      ) : (
        <div className={classes.submit}>
          <Button type="submit" loading={busy} disabled={!valid} leftSection={editing ? undefined : <Plus size={16} strokeWidth={1.5} />}>
            {t(editing ? 'common.save' : 'studio.addItem')}
          </Button>
          {editing ? (
            <Button variant="subtle" color="gray" c="var(--bemki-ink)" onClick={onDone}>
              {t('common.cancel')}
            </Button>
          ) : (
            <Text fz="sm" lh="20px" c="dimmed" visibleFrom="md">
              {t('studio.enterHint')}
            </Text>
          )}
        </div>
      )}
    </form>
  );
}
