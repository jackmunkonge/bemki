'use client';
import { Button, Radio, Select, Stack, Text, UnstyledButton } from '@mantine/core';
import { DatePicker } from '@mantine/dates';
import { CalendarPlus, ChevronDown, Clock, RotateCcw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { moveClass, resetCalendarToken, setSchedule } from '@/app/actions/calendar';
import { CopyField } from '@/components/CopyField';
import { Sheet, SheetActions } from '@/components/Sheet';
import { toast } from '@/components/toast';
import { todayLocalISO } from '@/lib/client-dates';
import { useI18n } from '@/lib/i18n/client';
import classes from './calendar.module.css';

const quiet = { variant: 'subtle', color: 'gray', c: 'var(--bemki-ink)' } as const;
const browserZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

/** Times every 15 minutes, 06:00 to 23:45. */
const TIMES = Array.from({ length: (24 - 6) * 4 }, (_, i) => {
  const m = 6 * 60 + i * 15;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
});

function localParts(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return { date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, time: `${pad(d.getHours())}:${pad(d.getMinutes())}` };
}

/** Runs an action, with a toast if it fails. */
function useAttempt() {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const attempt = async (run: () => Promise<void>) => {
    setBusy(true);
    try {
      await run();
    } catch {
      toast(t('common.notSaved'), { label: t('common.tryAgain'), onClick: () => void attempt(run) });
    } finally {
      setBusy(false);
    }
  };
  return [busy, attempt] as const;
}

function TimeRange({ start, end, onChange }: { start: string; end: string; onChange: (v: { start: string; end: string }) => void }) {
  const { t } = useI18n();
  const field = (label: string, value: string, set: (v: string) => void, error?: boolean) => (
    <Select
      label={label}
      data={TIMES.includes(value) ? TIMES : [...TIMES, value].sort()}
      value={value}
      allowDeselect={false}
      searchable
      error={error}
      onChange={(v) => v && set(v)}
      rightSection={<ChevronDown size={16} strokeWidth={1.5} />}
      rightSectionPointerEvents="none"
    />
  );
  return (
    <div>
      <div className={classes.times}>
        {field(t('calendar.starts'), start, (v) => onChange({ start: v, end }))}
        {field(t('calendar.ends'), end, (v) => onChange({ start, end: v }), end <= start)}
      </div>
      {end <= start && (
        <Text role="alert" fz="sm" lh="20px" mt={4} c="var(--bemki-error)">
          {t('calendar.endAfterStart')}
        </Text>
      )}
    </div>
  );
}

export function AddToCalendarButton({ sessionId, light }: { sessionId: string; light?: boolean }) {
  const { t } = useI18n();
  return (
    <Button component="a" href={`/api/calendar/${sessionId}`} download variant={light ? 'light' : 'filled'} leftSection={light ? undefined : <CalendarPlus size={16} strokeWidth={1.5} />}>
      {t('calendar.addToCalendar')}
    </Button>
  );
}

export function ChangeTimeButton({ session, subtitle, notifyNames }: { session: { id: string; startsAt: string; endsAt: string }; subtitle: string; notifyNames: string }) {
  const { t } = useI18n();
  const [opened, setOpened] = useState(false);
  return (
    <>
      <Button onClick={() => setOpened(true)}>{t('calendar.changeTime')}</Button>
      <Sheet opened={opened} onClose={() => setOpened(false)} width={680} title={t('calendar.changeTitle')} description={subtitle}>
        <ChangeTimeForm session={session} notifyNames={notifyNames} onClose={() => setOpened(false)} />
      </Sheet>
    </>
  );
}

function ChangeTimeForm({ session, notifyNames, onClose }: { session: { id: string; startsAt: string; endsAt: string }; notifyNames: string; onClose: () => void }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const was = localParts(session.startsAt);
  const [v, setV] = useState({ date: was.date, start: was.time, end: localParts(session.endsAt).time, scope: 'one' as 'one' | 'following' });
  const [busy, attempt] = useAttempt();

  const save = () =>
    attempt(async () => {
      const { changed } = await moveClass({ sessionId: session.id, date: v.date, start: v.start, end: v.end, timeZone: browserZone(), scope: v.scope });
      onClose();
      if (!changed) return;
      toast(t('calendar.moved'));
      router.refresh();
    });

  return (
    <>
      <div className={classes.change}>
        <DatePicker
          value={v.date}
          onChange={(d) => d && setV({ ...v, date: d })}
          minDate={todayLocalISO()}
          defaultDate={v.date}
          locale={locale === 'pt-BR' ? 'pt-br' : 'en'}
          getDayProps={(d) => (d === was.date && d !== v.date ? { className: classes.now } : {})}
        />
        <div className={classes.fields}>
          <TimeRange start={v.start} end={v.end} onChange={(r) => setV({ ...v, ...r })} />
          <Radio.Group label={t('calendar.whichClasses')} value={v.scope} onChange={(x) => setV({ ...v, scope: x as 'one' | 'following' })}>
            <Stack gap={12} mt={12}>
              <Radio value="one" color="bemki" label={t('calendar.onlyThis')} />
              <Radio value="following" color="bemki" label={t('calendar.everyFromNow')} description={v.scope === 'following' ? t('calendar.everyFromNowHint') : undefined} />
            </Stack>
          </Radio.Group>
          {notifyNames && (
            <Text fz="sm" lh="20px" c="dimmed">
              {t('calendar.notifyNote', { names: notifyNames })}
            </Text>
          )}
        </div>
      </div>
      <SheetActions>
        <Button {...quiet} onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button onClick={save} loading={busy} disabled={v.end <= v.start}>
          {t('calendar.saveNewTime')}
        </Button>
      </SheetActions>
    </>
  );
}

export function FeedLink({ url }: { url: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [busy, attempt] = useAttempt();
  const reset = () => {
    if (!confirm(t('calendar.resetConfirm'))) return;
    void attempt(async () => {
      await resetCalendarToken();
      toast(t('calendar.resetDone'));
      router.refresh();
    });
  };
  return (
    <>
      <CopyField label={t('calendar.feedLink')} value={url} />
      <Stack gap={8}>
        <Text fz="sm" lh="20px">
          {t('calendar.googleSteps')}
        </Text>
        <Text fz="sm" lh="20px">
          {t('calendar.appleSteps')}
        </Text>
        <Text fz="sm" lh="20px" c="dimmed">
          {t('calendar.slowNote')}
        </Text>
      </Stack>
      <div className={classes.reset}>
        <Button {...quiet} leftSection={<RotateCcw size={16} strokeWidth={1.5} />} loading={busy} onClick={reset}>
          {t('calendar.resetLink')}
        </Button>
        <Text fz="sm" lh="20px" c="dimmed">
          {t('calendar.resetHint')}
        </Text>
      </div>
    </>
  );
}

type Pattern = { days: number[]; start: string; end: string } | null;

/** Opens the weekly pattern. `main` when there is none yet, so it is the page's one filled button. */
export function ScheduleButton({ courseId, initial, main }: { courseId: string; initial: Pattern; main?: boolean }) {
  const { t } = useI18n();
  const [opened, setOpened] = useState(false);
  return (
    <>
      <Button {...(main ? {} : quiet)} leftSection={<Clock size={16} strokeWidth={1.5} />} onClick={() => setOpened(true)}>
        {t('calendar.setupTitle')}
      </Button>
      <Sheet opened={opened} onClose={() => setOpened(false)} title={t('calendar.setupTitle')} description={t('calendar.setupDesc')}>
        <ScheduleForm courseId={courseId} initial={initial} onClose={() => setOpened(false)} />
      </Sheet>
    </>
  );
}

function ScheduleForm({ courseId, initial, onClose }: { courseId: string; initial: Pattern; onClose: () => void }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [v, setV] = useState({ days: initial?.days ?? [], start: initial?.start ?? '15:00', end: initial?.end ?? '16:00' });
  const [busy, attempt] = useAttempt();
  // 2024-01-01 was a Monday.
  const dayName = (d: number, weekday: 'short' | 'long') => new Intl.DateTimeFormat(locale === 'pt-BR' ? 'pt-BR' : 'en-GB', { weekday, timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, d)));
  const toggle = (d: number) => setV({ ...v, days: v.days.includes(d) ? v.days.filter((x) => x !== d) : [...v.days, d] });
  const save = () =>
    attempt(async () => {
      await setSchedule({ courseId, days: v.days, start: v.start, end: v.end, timeZone: browserZone() });
      onClose();
      toast(t('common.saved'));
      router.refresh();
    });
  return (
    <>
      <div role="group" aria-label={t('calendar.days')}>
        <Text fz="sm" lh="20px" fw={600} mb={8}>
          {t('calendar.days')}
        </Text>
        <div className={classes.days}>
          {[1, 2, 3, 4, 5, 6, 7].map((d) => {
            const short = dayName(d, 'short').slice(0, locale === 'pt-BR' ? 3 : 2);
            return (
              <UnstyledButton key={d} className={classes.dayButton} aria-pressed={v.days.includes(d)} aria-label={dayName(d, 'long')} onClick={() => toggle(d)}>
                {short}
              </UnstyledButton>
            );
          })}
        </div>
      </div>
      <TimeRange start={v.start} end={v.end} onChange={(r) => setV({ ...v, ...r })} />
      <SheetActions>
        <Button {...quiet} onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button onClick={save} loading={busy} disabled={!v.days.length || v.end <= v.start}>
          {t('calendar.saveTimes')}
        </Button>
      </SheetActions>
    </>
  );
}
