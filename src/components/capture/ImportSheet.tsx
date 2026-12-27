'use client';
import { Anchor, Button, FileButton, Text, Textarea } from '@mantine/core';
import { Upload } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { checkReadingResults, importReadingResults, type ImportProblem } from '@/app/actions/capture';
import { fileSize, FileRow } from '@/components/FileRow';
import { Problem } from '@/components/Problem';
import { Sheet, SheetActions } from '@/components/Sheet';
import { toast } from '@/components/toast';
import { useI18n } from '@/lib/i18n/client';

type Checked = Extract<Awaited<ReturnType<typeof checkReadingResults>>, { ok: true }>;
type State = { raw: string; name: string | null; result: Checked | ImportProblem } | null;

/** Reads a results file, says what it holds, and only saves once that is confirmed. */
export function ImportSheet({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const [state, setState] = useState<State>(null);
  const [pasting, setPasting] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const attempt = async (run: () => Promise<void>) => {
    setBusy(true);
    try {
      await run();
    } catch {
      toast(t('common.somethingWrong'));
    } finally {
      setBusy(false);
    }
  };
  const close = () => {
    onClose();
    setState(null);
    setText('');
    setPasting(false);
  };
  const check = (raw: string, name: string | null) => attempt(async () => setState({ raw, name, result: await checkReadingResults(raw) }));
  const submit = () =>
    attempt(async () => {
      const r = await importReadingResults(state!.raw);
      if (!r.ok) return setState({ ...state!, result: r });
      const s = r.summary;
      const lines = [s.screenshotsRead === 0 && s.cardsCreated === 0 ? t('capture.importedNothing') : t('capture.imported', { screenshots: s.screenshotsRead, cards: s.cardsCreated })];
      if (s.leftInQueue) lines.push(t('capture.leftInQueue', { count: s.leftInQueue }));
      close();
      toast(lines.join('. '), s.cardsCreated ? { label: t('capture.openInbox'), onClick: () => router.push('/inbox') } : undefined);
    });

  const pick = (label: string, variant?: 'light') => (
    <FileButton accept="application/json,.json" onChange={async (f) => f && void check(await f.text(), f.name)}>
      {(props) => (
        <Button {...props} variant={variant} leftSection={variant ? <Upload size={16} strokeWidth={1.5} /> : undefined} loading={busy}>
          {label}
        </Button>
      )}
    </FileButton>
  );

  const result = state?.result;
  const preview = result?.ok ? result.preview : undefined;
  return (
    <Sheet opened={opened} onClose={close} title={t('capture.importTitle')} description={t('capture.importDesc')}>
      {result && !result.ok && (
        <Problem title={t(`capture.errors.${result.error}`, { version: result.version ?? '', detail: result.detail ?? '' })}>{t(`capture.errorHints.${result.error}`)}</Problem>
      )}
      {result?.ok && preview && state && (
        <>
          <FileRow
            name={state.name ?? t('capture.pasted')}
            info={t('capture.fileInfo', { size: fileSize(new Blob([state.raw]).size), version: result.version })}
            action={
              <Anchor component="button" onClick={() => setState(null)}>
                {t('capture.changeFile')}
              </Anchor>
            }
          />
          <div>
            <Text fw={600} lh="24px">
              {preview.read ? t('capture.previewRead', { read: preview.read, total: preview.total }) : t('capture.importedNothing')}
            </Text>
            <Text c="dimmed" lh="24px" mt={4}>
              {[
                preview.cards ? t('capture.previewCards', { count: preview.cards }) : null,
                preview.missing ? t('capture.leftInQueue', { count: preview.missing }) : null,
                preview.unknown ? t('capture.unknownIds', { count: preview.unknown }) : null,
              ]
                .filter(Boolean)
                .join('. ')}
            </Text>
          </div>
        </>
      )}
      {!state && (
        <>
          <div>{pick(t('capture.chooseFile'), 'light')}</div>
          {pasting ? (
            <Textarea label={t('capture.orPaste')} autosize minRows={4} maxRows={12} autoFocus value={text} onChange={(e) => setText(e.currentTarget.value)} styles={{ input: { fontFamily: 'ui-monospace, monospace', fontSize: 12 } }} />
          ) : (
            <div>
              <Anchor component="button" onClick={() => setPasting(true)}>
                {t('capture.orPaste')}
              </Anchor>
            </div>
          )}
        </>
      )}
      <SheetActions>
        <Button variant="subtle" color="gray" c="var(--bemki-ink)" onClick={close}>
          {t('common.cancel')}
        </Button>
        {result && !result.ok ? (
          pick(t('capture.chooseAnother'))
        ) : preview ? (
          <Button onClick={submit} loading={busy} disabled={!preview.read}>
            {preview.cards ? t('capture.importCount', { count: preview.cards }) : t('capture.importNoCards')}
          </Button>
        ) : (
          pasting && (
            <Button onClick={() => check(text, null)} loading={busy} disabled={!text.trim()}>
              {t('capture.checkPasted')}
            </Button>
          )
        )}
      </SheetActions>
    </Sheet>
  );
}
