'use client';
import {
  ActionIcon,
  Anchor,
  Autocomplete,
  Box,
  Button,
  Checkbox,
  Group,
  Menu,
  Modal,
  Paper,
  SegmentedControl,
  Select,
  Stack,
  Text,
  Textarea,
  TextInput,
  UnstyledButton,
} from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { ArrowLeft, ArrowRight, Check, ChevronDown, Image as ImageIcon, Search, Trash2 } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState, useTransition } from 'react';
import { approveCards, deleteCards, setCardsNoteType, updateCard } from '@/app/actions/cards';
import { CourseFlag } from '@/components/CourseFlag';
import { EmptyState } from '@/components/EmptyState';
import type { ContentType, CourseCode, NoteType } from '@/db/schema';
import { NOTE_TYPES } from '@/lib/anki/cards';
import { COURSE_FLAG } from '@/lib/courses';
import { useI18n } from '@/lib/i18n/client';

export type InboxCard = {
  id: string;
  front: string;
  back: string;
  notes: string;
  noteType: NoteType;
  contentType: ContentType;
  deck: string;
  status: 'suggested' | 'approved' | 'exported';
  courseCode: CourseCode;
  lessonId: string | null;
  lessonDate: string | null;
  lessonLabel: string;
  source: { url: string; n: number; total: number; readOn: string | null } | null;
};

const COLLAPSED = 5;

export function InboxClient({
  cards: initial,
  status,
  counts,
  decks,
  initialCourse,
}: {
  cards: InboxCard[];
  status: 'suggested' | 'approved' | 'exported';
  counts: Partial<Record<string, number>>;
  decks: string[];
  initialCourse: string | null;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const wide = useMediaQuery('(min-width: 62em)', true);
  const [cards, setCards] = useState(initial);
  const [q, setQ] = useState('');
  const [course, setCourse] = useState<string | null>(initialCourse);
  const [noteType, setNoteType] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [leaving, setLeaving] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => setCards(initial), [initial]);

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return cards.filter(
      (c) =>
        (!course || c.courseCode === course) &&
        (!noteType || c.noteType === noteType) &&
        (!needle || `${c.front} ${c.back} ${c.notes} ${c.deck}`.toLowerCase().includes(needle)),
    );
  }, [cards, q, course, noteType]);

  const groups = useMemo(() => {
    const m = new Map<string, InboxCard[]>();
    for (const c of visible) {
      const key = c.lessonId ?? 'none';
      m.set(key, [...(m.get(key) ?? []), c]);
    }
    return [...m.entries()];
  }, [visible]);

  // Wide screens always show a card in the editor; phones open it on tap.
  const active = visible.find((c) => c.id === activeId) ?? (wide ? visible[0] : undefined);
  const activeIndex = active ? visible.indexOf(active) : -1;

  const setTab = (v: string) => {
    const next = new URLSearchParams(params.toString());
    if (v === 'suggested') next.delete('status');
    else next.set('status', v);
    next.delete('lesson');
    router.replace(next.toString() ? `${pathname}?${next}` : pathname);
  };

  /** Rows that leave the list fade out first, so it's clear where they went. */
  const removeFromList = (ids: string[]) => {
    setLeaving(new Set(ids));
    setTimeout(() => {
      setCards((cs) => cs.filter((c) => !ids.includes(c.id)));
      setLeaving(new Set());
      setSelected(new Set());
      router.refresh();
    }, 180);
  };

  const approve = (ids: string[], thenNext = false) =>
    start(async () => {
      const r = await approveCards(ids);
      const msg = [t('inbox.approved', { count: r.approved })];
      if (r.skipped) msg.push(t('inbox.skippedCloze', { count: r.skipped }));
      notifications.show({ message: msg.join('. ') });
      if (thenNext && active) {
        const next = visible[activeIndex + 1] ?? visible[activeIndex - 1];
        setActiveId(next && !ids.includes(next.id) ? next.id : null);
      }
      removeFromList(ids);
    });

  const remove = (ids: string[]) =>
    start(async () => {
      if (!confirm(t('common.confirmDelete'))) return;
      const r = await deleteCards(ids);
      notifications.show({ message: t('inbox.deleted', { count: r.deleted }) });
      removeFromList(ids);
    });

  const bulkNoteType = (nt: NoteType) =>
    start(async () => {
      const ids = [...selected];
      await setCardsNoteType(ids, nt);
      setCards((cs) => cs.map((c) => (ids.includes(c.id) && (nt !== 'cloze' || /\{\{c\d+::/.test(c.front)) ? { ...c, noteType: nt } : c)));
      router.refresh();
    });

  const allSelected = visible.length > 0 && visible.every((c) => selected.has(c.id));

  const editor = active ? (
    <CardEditor
      key={active.id}
      card={active}
      index={activeIndex}
      total={visible.length}
      decks={decks}
      onPrev={() => setActiveId(visible[activeIndex - 1]?.id ?? active.id)}
      onNext={() => setActiveId(visible[activeIndex + 1]?.id ?? active.id)}
      onSaved={(c) => setCards((cs) => cs.map((x) => (x.id === c.id ? c : x)))}
      onApprove={status === 'suggested' ? () => approve([active.id], true) : undefined}
      onRemove={status !== 'exported' ? () => remove([active.id]) : undefined}
      busy={pending}
    />
  ) : null;

  return (
    <>
      <Group justify="space-between" gap={12} mb={16}>
        <SegmentedControl
          value={status}
          onChange={setTab}
          styles={{ root: { background: 'var(--bemki-sunken)' } }}
          data={(['suggested', 'approved', 'exported'] as const).map((s) => ({
            value: s,
            label: (
              <Group gap={6} wrap="nowrap" justify="center">
                <span>{t(`status.${s}`)}</span>
                <Text span fz="xs" c="dimmed" className="tabular">
                  {counts[s] ?? 0}
                </Text>
              </Group>
            ),
          }))}
        />
        <Group gap={8} wrap="wrap">
          <TextInput
            placeholder={t('inbox.search')}
            leftSection={<Search size={16} strokeWidth={1.5} />}
            value={q}
            onChange={(e) => setQ(e.currentTarget.value)}
            w={{ base: '100%', xs: 200 }}
          />
          <Select
            placeholder={t('inbox.allCourses')}
            data={(['pt-br', 'bemba'] as const).map((c) => ({ value: c, label: `${COURSE_FLAG[c]} ${t(`courses.${c}`)}` }))}
            value={course}
            onChange={setCourse}
            clearable
            w={170}
          />
          <Select
            placeholder={t('inbox.allNoteTypes')}
            data={NOTE_TYPES.map((n) => ({ value: n, label: t(`noteType.${n}`) }))}
            value={noteType}
            onChange={setNoteType}
            clearable
            w={210}
          />
        </Group>
      </Group>

      {visible.length === 0 ? (
        <Paper>
          <EmptyState text={status === 'suggested' && cards.length === 0 ? t('inbox.emptySuggested') : t('inbox.empty')} />
        </Paper>
      ) : (
        <Box className="inbox-grid">
          <Paper p={0} style={{ overflow: 'hidden' }}>
            <Group
              px={16}
              py={10}
              gap={12}
              justify="space-between"
              wrap="nowrap"
              style={{ borderBottom: '1px solid var(--bemki-line)', background: selected.size ? 'var(--bemki-accent-soft)' : undefined, minHeight: 52 }}
            >
              <Group gap={12} wrap="nowrap">
                <Checkbox
                  aria-label={t('inbox.selectAll')}
                  checked={allSelected}
                  indeterminate={selected.size > 0 && !allSelected}
                  onChange={() => setSelected(allSelected ? new Set() : new Set(visible.map((c) => c.id)))}
                  color="bemki"
                />
                <Text fz="sm" c={selected.size ? 'bemki.8' : 'dimmed'}>
                  {selected.size ? t('inbox.selected', { count: selected.size }) : t('inbox.selectAll')}
                </Text>
                {selected.size > 0 && (
                  <>
                    <Menu shadow="md" position="bottom-start">
                      <Menu.Target>
                        <Button variant="subtle" color="gray" c="var(--bemki-ink)" size="compact-sm" rightSection={<ChevronDown size={14} strokeWidth={1.5} />}>
                          {t('inbox.setNoteType')}
                        </Button>
                      </Menu.Target>
                      <Menu.Dropdown>
                        {NOTE_TYPES.map((n) => (
                          <Menu.Item key={n} onClick={() => bulkNoteType(n)}>
                            {t(`noteType.${n}`)}
                          </Menu.Item>
                        ))}
                      </Menu.Dropdown>
                    </Menu>
                    {status !== 'exported' && (
                      <Button variant="subtle" color="gray" c="var(--bemki-ink)" size="compact-sm" leftSection={<Trash2 size={14} strokeWidth={1.5} />} onClick={() => remove([...selected])}>
                        {t('inbox.remove')}
                      </Button>
                    )}
                  </>
                )}
              </Group>
              {status === 'suggested' && selected.size > 0 && (
                <Button size="compact-md" h={32} leftSection={<Check size={16} strokeWidth={1.5} />} onClick={() => approve([...selected])} loading={pending}>
                  {t('inbox.approveSelected', { count: selected.size })}
                </Button>
              )}
            </Group>

            {groups.map(([key, items], gi) => {
              const open = expanded.has(key) || items.length <= COLLAPSED + 1;
              const shown = open ? items : items.slice(0, COLLAPSED);
              const first = items[0];
              return (
                <Box key={key} style={{ borderTop: gi ? '1px solid var(--bemki-line)' : undefined }}>
                  <Group justify="space-between" px={16} pt={12} pb={4}>
                    <Group gap={8}>
                      <Text fz="sm" fw={600}>
                        {first.lessonLabel || '—'}
                      </Text>
                      <CourseFlag code={first.courseCode} title={t(`courses.${first.courseCode}`)} />
                    </Group>
                    <Text fz="xs" c="dimmed" className="tabular">
                      {t('inbox.groupCards', { count: items.length })}
                    </Text>
                  </Group>
                  {shown.map((c) => (
                    <Group
                      key={c.id}
                      px={16}
                      py={8}
                      gap={12}
                      wrap="nowrap"
                      align="flex-start"
                      className={leaving.has(c.id) ? 'bemki-leaving' : 'row-hover'}
                      style={{ background: active?.id === c.id && wide ? 'var(--bemki-sunken)' : undefined, cursor: 'pointer' }}
                      onClick={() => setActiveId(c.id)}
                    >
                      <Checkbox
                        mt={4}
                        color="bemki"
                        aria-label={c.front}
                        checked={selected.has(c.id)}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() => {
                          const next = new Set(selected);
                          if (next.has(c.id)) next.delete(c.id);
                          else next.add(c.id);
                          setSelected(next);
                        }}
                      />
                      <Box style={{ flex: 1, minWidth: 0 }}>
                        <Text fz="sm">{c.front}</Text>
                        <Text fz="xs" c="dimmed" lineClamp={2}>
                          {c.back}
                        </Text>
                      </Box>
                      <Text fz="xs" c="dimmed" mt={2} visibleFrom="sm" style={{ whiteSpace: 'nowrap' }}>
                        {t(`noteType.${c.noteType}`)}
                      </Text>
                      {c.source && <ImageIcon size={14} strokeWidth={1.5} color="var(--bemki-ink-subtle)" style={{ marginTop: 4, flexShrink: 0 }} />}
                    </Group>
                  ))}
                  {!open && (
                    <Anchor component="button" px={16} pb={12} pt={4} display="block" fz="sm" onClick={() => setExpanded(new Set(expanded).add(key))}>
                      {t('inbox.showMore', { count: items.length - COLLAPSED })}
                    </Anchor>
                  )}
                  {open && <Box h={8} />}
                </Box>
              );
            })}
          </Paper>

          {wide ? (
            <Box style={{ position: 'sticky', top: 92, alignSelf: 'start' }}>{editor}</Box>
          ) : (
            <Modal opened={!!activeId && !!active} onClose={() => setActiveId(null)} fullScreen title={t('inbox.title')} transitionProps={{ transition: 'fade', duration: 150 }}>
              {editor}
            </Modal>
          )}
        </Box>
      )}
      <style>{`
        .inbox-grid { display: grid; gap: 24px; grid-template-columns: 1fr; align-items: start; }
        @media (min-width: 62em) { .inbox-grid { grid-template-columns: minmax(0, 1fr) minmax(0, 0.85fr); } }
      `}</style>
    </>
  );
}

function CardEditor({
  card,
  index,
  total,
  decks,
  onPrev,
  onNext,
  onSaved,
  onApprove,
  onRemove,
  busy,
}: {
  card: InboxCard;
  index: number;
  total: number;
  decks: string[];
  onPrev: () => void;
  onNext: () => void;
  onSaved: (c: InboxCard) => void;
  onApprove?: () => void;
  onRemove?: () => void;
  busy: boolean;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [v, setV] = useState({ front: card.front, back: card.back, notes: card.notes, noteType: card.noteType, deck: card.deck });
  const [saving, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const dirty = v.front !== card.front || v.back !== card.back || v.notes !== card.notes || v.noteType !== card.noteType || v.deck !== card.deck;
  const cloze = v.noteType === 'cloze';
  const lang = t(`courses.${card.courseCode}`);
  const translated = ['vocab', 'phrase', 'idiom'].includes(card.contentType);

  const save = (then?: () => void) =>
    start(async () => {
      setError(null);
      if (dirty) {
        const r = await updateCard(card.id, v);
        if (r.error) {
          setError(r.error === 'cloze' ? t('inbox.clozeMissing') : t('common.somethingWrong'));
          return;
        }
        onSaved({ ...card, ...v, status: card.status === 'exported' ? 'approved' : card.status });
        if (!then) notifications.show({ message: t('common.saved') });
        router.refresh();
      }
      then?.();
    });

  return (
    <Paper p={{ base: 0, md: 20 }} withBorder={undefined} className="card-editor">
      <Stack gap={16}>
        <Group justify="space-between" wrap="nowrap" align="flex-start">
          <Box>
            <Text fw={600}>{t('inbox.cardOf', { n: index + 1, total })}</Text>
            <Text fz="xs" c="dimmed">
              {[card.lessonLabel, lang, card.source?.readOn ? t('inbox.readOn', { date: card.source.readOn }) : null].filter(Boolean).join(' · ')}
            </Text>
          </Box>
          <Group gap={8} wrap="nowrap">
            <ActionIcon variant="default" aria-label={t('inbox.prev')} onClick={onPrev} disabled={index <= 0}>
              <ArrowLeft size={16} strokeWidth={1.5} />
            </ActionIcon>
            <ActionIcon variant="default" aria-label={t('inbox.next')} onClick={onNext} disabled={index >= total - 1}>
              <ArrowRight size={16} strokeWidth={1.5} />
            </ActionIcon>
          </Group>
        </Group>

        <Group gap={12} align="stretch" wrap="nowrap" className="editor-preview">
          <Box p={16} style={{ flex: 1, borderRadius: 8, background: 'var(--bemki-sunken)', display: 'grid', placeItems: 'center', minWidth: 0 }}>
            <Box w="100%" maw={220} p={12} style={{ background: 'var(--bemki-surface)', borderRadius: 6, boxShadow: 'var(--bemki-float)', border: '1px solid var(--bemki-line)' }}>
              <Group justify="space-between" wrap="nowrap" pb={6} style={{ borderBottom: '1.5px solid var(--bemki-accent)' }}>
                <Text fz="sm" fw={600} truncate>
                  {v.front.replace(/\{\{c\d+::(.*?)(::.*?)?\}\}/g, '[…]')}
                </Text>
                <Text fz={11}>{COURSE_FLAG[card.courseCode]}</Text>
              </Group>
              <Text fz="xs" c="dimmed" mt={8} lineClamp={3}>
                {cloze ? v.front.replace(/\{\{c\d+::(.*?)(::.*?)?\}\}/g, '$1') : v.back}
              </Text>
            </Box>
          </Box>
          {card.source && (
            <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
              <UnstyledButton component="a" href={card.source.url} target="_blank" rel="noreferrer" style={{ borderRadius: 8, overflow: 'hidden', border: '1px solid var(--bemki-line)', aspectRatio: '16 / 10', background: 'var(--bemki-sunken)' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={card.source.url} alt={t('inbox.fromScreenshot')} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
              </UnstyledButton>
              <Group justify="space-between">
                <Text fz="xs" c="dimmed">
                  {t('inbox.slideOf', { n: card.source.n, total: card.source.total })}
                </Text>
                <Anchor href={card.source.url} target="_blank" rel="noreferrer" fz="xs">
                  {t('inbox.fullSize')}
                </Anchor>
              </Group>
            </Stack>
          )}
        </Group>

        {card.status === 'exported' && (
          <Text fz="xs" c="dimmed">
            {t('inbox.exportedNote')}
          </Text>
        )}

        {cloze ? (
          <>
            <Textarea label={t('inbox.clozeText')} autosize minRows={2} value={v.front} onChange={(e) => setV({ ...v, front: e.currentTarget.value })} />
            <TextInput label={t('inbox.backExtra')} value={v.back} onChange={(e) => setV({ ...v, back: e.currentTarget.value })} />
          </>
        ) : (
          <>
            <TextInput label={translated ? t('inbox.frontLang', { lang }) : t('inbox.front')} value={v.front} onChange={(e) => setV({ ...v, front: e.currentTarget.value })} />
            <TextInput label={translated ? t('inbox.backLang', { lang: t('inbox.english') }) : t('inbox.back')} value={v.back} onChange={(e) => setV({ ...v, back: e.currentTarget.value })} />
          </>
        )}
        <Textarea label={t('inbox.notes')} autosize minRows={2} value={v.notes} onChange={(e) => setV({ ...v, notes: e.currentTarget.value })} />
        <Group grow gap={12} align="flex-start">
          <Select
            label={t('inbox.noteType')}
            data={NOTE_TYPES.map((n) => ({ value: n, label: t(`noteType.${n}`) }))}
            value={v.noteType}
            allowDeselect={false}
            onChange={(x) => x && setV({ ...v, noteType: x as NoteType })}
          />
          <Autocomplete label={t('inbox.deck')} data={decks} value={v.deck} onChange={(x) => setV({ ...v, deck: x })} />
        </Group>
        {error && (
          <Text fz="sm" c="var(--bemki-error)">
            {error}
          </Text>
        )}
        <Group justify="space-between">
          {onRemove ? (
            <Button variant="subtle" color="red" c="var(--bemki-error)" leftSection={<Trash2 size={16} strokeWidth={1.5} />} onClick={onRemove} disabled={busy}>
              {t('inbox.remove')}
            </Button>
          ) : (
            <span />
          )}
          <Group gap={8}>
            {dirty && (
              <Button variant="subtle" onClick={() => save()} loading={saving}>
                {t('common.save')}
              </Button>
            )}
            {onApprove && (
              <Button variant="light" leftSection={<Check size={16} strokeWidth={1.5} />} onClick={() => save(onApprove)} loading={saving || busy}>
                {t('inbox.approveNext')}
              </Button>
            )}
          </Group>
        </Group>
      </Stack>
    </Paper>
  );
}
