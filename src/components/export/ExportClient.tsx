'use client';
import { Anchor, Autocomplete, Button, Checkbox, SegmentedControl, Text } from '@mantine/core';
import { ChevronDown, Download, Monitor } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { ankiConnectNotes, downloadExport, exportCards, markSentToAnki, saveDeckMapping } from '@/app/actions/export';
import { CardEdges } from '@/components/CardEdges';
import columns from '@/components/columns.module.css';
import list from '@/components/list.module.css';
import pileClasses from '@/components/pile/pile.module.css';
import { Problem } from '@/components/Problem';
import { Roll } from '@/components/Roll';
import { Section } from '@/components/Section';
import { Steps } from '@/components/Steps';
import { toast } from '@/components/toast';
import type { ContentType, CourseCode, NoteType } from '@/db/schema';
import { ANKICONNECT_CODE, AnkiConnectError, sendNotes } from '@/lib/anki/ankiconnect';
import { useI18n } from '@/lib/i18n/client';
import { saveFile } from '@/lib/save-file';
import classes from './export.module.css';

export type DeckRow = { deck: string; noteType: NoteType; status: 'approved' | 'exported'; n: number };
export type Mapping = { type: ContentType; deck: string | null; fallback: string };
type Format = 'csv' | 'apkg';
type Deck = { deck: string; types: NoteType[]; n: number };

function byDeck(rows: DeckRow[]): Deck[] {
  const m = new Map<string, Deck>();
  for (const r of rows) {
    const e = m.get(r.deck) ?? { deck: r.deck, types: [], n: 0 };
    if (!e.types.includes(r.noteType)) e.types.push(r.noteType);
    e.n += r.n;
    m.set(r.deck, e);
  }
  return [...m.values()].sort((a, b) => b.n - a.n || a.deck.localeCompare(b.deck));
}

/** Everything on the export page. The file and AnkiConnect send the same cards, so they share what is chosen. */
export function ExportClient({ code, courseId, rows, today, mappings, decks, history }: { code: CourseCode; courseId: string; rows: DeckRow[]; today: string; mappings: Mapping[]; decks: string[]; history: ReactNode }) {
  const { t } = useI18n();
  const router = useRouter();
  const [format, setFormat] = useState<Format>('csv');
  const [includeExported, setIncludeExported] = useState(false);
  const [busy, setBusy] = useState<'file' | 'anki' | null>(null);
  const [error, setError] = useState<{ title: string } | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  // While cards leave, the strips keep the cards they started with, so a refresh can't cut the movement short.
  const [leaving, setLeaving] = useState<Deck[] | null>(null);

  const current = byDeck(rows.filter((r) => includeExported || r.status === 'approved'));
  const shown = leaving ?? current;
  const total = shown.reduce((s, d) => s + d.n, 0);
  const count = current.reduce((s, d) => s + d.n, 0);
  const sweeping = !!leaving && busy !== 'anki';

  const exportFile = async () => {
    setBusy('file');
    setError(null);
    try {
      const file = await exportCards({ format, courses: [code], includeExported });
      if (!file) return toast(t('export.nothing'));
      setLeaving(current);
      saveFile(file);
      setTimeout(() => {
        setLeaving(null);
        setIncludeExported(false);
        toast(t('export.exported', { count: file.count }));
      }, 400);
    } catch {
      toast(t('common.notSaved'), { label: t('common.tryAgain'), onClick: () => void exportFile() });
    } finally {
      setBusy(null);
    }
  };

  const send = async () => {
    setBusy('anki');
    setError(null);
    setLeaving(current);
    try {
      const notes = await ankiConnectNotes({ courses: [code], includeExported });
      setProgress({ done: 0, total: notes.length });
      const r = await sendNotes(notes, setProgress);
      await markSentToAnki(r.sent);
      if (r.sent.length) toast(t('export.ankiSent', { count: r.sent.length }));
      if (r.failed.length) setError({ title: t('export.ankiFailed', { count: r.failed.length }) });
      router.refresh();
    } catch (e) {
      if (e instanceof AnkiConnectError) {
        setError({ title: e.code === 'missing_model' ? t('export.ankiErrors.missing_model', { names: e.message }) : e.code === 'failed' ? t('export.ankiErrors.failed', { detail: e.message }) : t(`export.ankiErrors.${e.code}`) });
      } else setError({ title: t('common.somethingWrong') });
    } finally {
      setProgress(null);
      setLeaving(null);
      setBusy(null);
    }
  };

  return (
    <div className={columns.columns}>
      <div className={columns.stack}>
        <Section title={<span className={classes.hidden}>{t('export.ready', { count: total })}</span>} className={classes.main}>
          <div className={`${pileClasses.tray} ${classes.tray}`}>
            {total > 0 ? (
              <>
                <div className={classes.count}>
                  <span className={classes.figure}>
                    <Roll value={sweeping ? 0 : total - (progress?.done ?? 0)} />
                  </span>
                  <Text lh="24px" c="dimmed">
                    {t('export.ready', { count: total })}
                  </Text>
                </div>
                <div className={classes.strip}>
                  <CardEdges count={total} height={56} sweeping={sweeping} sent={progress?.done} />
                </div>
              </>
            ) : (
              <Text c="dimmed" ta="center" className={classes.nothing}>
                {t('export.subtitleClear')}
              </Text>
            )}
          </div>
          {shown.length > 0 && (
            <div className={list.rows}>
              {shown.map((d) => (
                <div key={d.deck} className={list.row}>
                  <div className={list.main}>
                    <Text lh="24px" fw={600} style={{ overflowWrap: 'anywhere' }}>
                      {d.deck}
                    </Text>
                    <span className={list.sub}>{d.types.map((n) => t(`noteType.${n}`)).join(', ')}</span>
                  </div>
                  <div className={classes.deckEdges}>
                    <CardEdges count={d.n} max={24} height={24} sweeping={sweeping} />
                  </div>
                  <span className={`${classes.deckCount} tabular`}>{d.n}</span>
                </div>
              ))}
            </div>
          )}
          <div>
            <Text fz="sm" lh="20px" fw={600} mb={8}>
              {t('export.format')}
            </Text>
            <SegmentedControl
              value={format}
              aria-label={t('export.format')}
              onChange={(v) => setFormat(v as Format)}
              data={[
                { value: 'csv', label: t('export.formatCsv') },
                { value: 'apkg', label: t('export.formatApkg') },
              ]}
            />
            {format === 'apkg' && (
              <Text fz="sm" lh="20px" c="dimmed" mt={8} className="bemki-fade">
                {t('export.apkgHint')}
              </Text>
            )}
          </div>
          <Checkbox
            color="bemki"
            checked={includeExported}
            disabled={!rows.some((r) => r.status === 'exported')}
            onChange={(e) => setIncludeExported(e.currentTarget.checked)}
            label={t('export.includeExported')}
            description={t('export.includeExportedHint')}
          />
          <Button className={classes.go} leftSection={<Download size={16} strokeWidth={1.5} />} disabled={count === 0 || busy === 'anki'} loading={busy === 'file'} onClick={exportFile}>
            {t('export.exportCount', { count })}
          </Button>
        </Section>
        {history}
      </div>

      <div className={columns.stack}>
        <Section title={t('export.ankiTitle')} description={t('export.ankiDesc')} className={classes.desktopOnly}>
          <Steps
            steps={[
              { title: t('export.ankiStep1'), hint: t('export.ankiSetup1', { code: ANKICONNECT_CODE }) },
              { title: t('export.ankiSetup2') },
              { title: t('export.ankiStep3'), hint: t('export.ankiStep3Hint') },
            ]}
          />
          <div>
            <Button variant="light" leftSection={<Monitor size={16} strokeWidth={1.5} />} disabled={count === 0 || !!busy} onClick={send}>
              <span className="tabular" aria-live="polite">
                {progress ? t('export.ankiSending', { done: progress.done, total: progress.total }) : t('export.ankiSend', { count })}
              </span>
            </Button>
          </div>
          {error && <Problem title={error.title} />}
        </Section>
        <Section title={t('export.ankiTitle')} description={t('export.ankiDesktopOnly')} className={classes.touchOnly} />
        <Section title={t('export.howTitle')} description={t('export.howDesc')}>
          <div key={format} className="bemki-fade">
            <Steps
              steps={[
                { title: t('export.how1') },
                { title: t('export.howPick', { filename: `bemki-${today}.${format}` }) },
                { title: format === 'csv' ? t('export.howCheck') : t('export.howCheckApkg') },
              ]}
            />
          </div>
        </Section>
        <Section title={t('export.decksTitle')} description={t('export.decksDesc')}>
          <DeckMapping courseId={courseId} mappings={mappings} decks={decks} />
        </Section>
      </div>
    </div>
  );
}

function DeckMapping({ courseId, mappings, decks }: { courseId: string; mappings: Mapping[]; decks: string[] }) {
  const { t } = useI18n();
  const saved = (m: Mapping) => m.deck ?? m.fallback;
  const [values, setValues] = useState(() => Object.fromEntries(mappings.map((m) => [m.type, saved(m)])));
  const commit = async (m: Mapping) => {
    // An empty field goes back to the default deck.
    const deck = values[m.type].trim() || m.fallback;
    setValues((v) => ({ ...v, [m.type]: deck }));
    if (deck === saved(m)) return;
    try {
      await saveDeckMapping(courseId, m.type, deck === m.fallback ? '' : deck);
      toast(t('common.saved'));
    } catch {
      setValues((v) => ({ ...v, [m.type]: saved(m) }));
      toast(t('common.notSaved'));
    }
  };
  return (
    <>
      {mappings.map((m) => (
        <Autocomplete
          key={m.type}
          label={t(`contentGroup.${m.type}`)}
          data={[...new Set([m.fallback, ...decks])]}
          value={values[m.type]}
          onChange={(v) => setValues({ ...values, [m.type]: v })}
          onBlur={() => void commit(m)}
          rightSection={<ChevronDown size={16} strokeWidth={1.5} />}
          rightSectionPointerEvents="none"
        />
      ))}
    </>
  );
}

export function DownloadAgain({ jobId }: { jobId: string }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  return (
    <Anchor
      component="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          const r = await downloadExport(jobId);
          if (r) saveFile(r);
          else toast(t('export.nothing'));
        } catch {
          toast(t('common.somethingWrong'));
        } finally {
          setBusy(false);
        }
      }}
    >
      {t('export.download')}
    </Anchor>
  );
}
