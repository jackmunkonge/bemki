'use client';
import { Box, Button, Chip, CopyButton, Group, Modal, SegmentedControl, Select, Stack, Text, TextInput } from '@mantine/core';
import { DatePicker } from '@mantine/dates';
import { useMediaQuery } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { Bell, CalendarPlus, Copy, Pencil, RotateCcw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useMemo, useState, useTransition } from 'react';
import { moveClass, resetCalendarToken, setSchedule } from '@/app/actions/calendar';
import { todayLocalISO } from '@/lib/client-dates';
import { useI18n } from '@/lib/i18n/client';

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

function withTime(list: string[], t: string) {
  return list.includes(t) ? list : [...list, t].sort();
}

export function AddToCalendarButton({ sessionId, fullWidth }: { sessionId: string; fullWidth?: boolean }) {
  const { t } = useI18n();
  return (
    <Button component="a" href={`/api/calendar/${sessionId}`} download leftSection={<CalendarPlus size={16} strokeWidth={1.5} />} fullWidth={fullWidth}>
      {t('calendar.addToCalendar')}
    </Button>
  );
}

export function ChangeTimeButton({
  session,
  subtitle,
  notifyNames,
  fullWidth,
}: {
  session: { id: string; startsAt: string; endsAt: string };
  subtitle: string;
  notifyNames: string;
  fullWidth?: boolean;
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const phone = useMediaQuery('(max-width: 36em)');
  const [opened, setOpened] = useState(false);
  const start = localParts(session.startsAt);
  const end = localParts(session.endsAt);
  const [v, setV] = useState({ date: start.date, start: start.time, end: end.time, scope: 'one' as 'one' | 'following' });
  const [pending, run] = useTransition();
  const valid = v.end > v.start;
  const dateLabel = useMemo(
    () =>
      new Intl.DateTimeFormat(locale === 'pt-BR' ? 'pt-BR' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
        .format(new Date(`${v.date}T12:00:00Z`))
        .replace(/[.,]/g, ''),
    [v.date, locale],
  );

  const save = () =>
    run(async () => {
      await moveClass({ sessionId: session.id, date: v.date, start: v.start, end: v.end, timeZone: browserZone(), scope: v.scope });
      notifications.show({ message: t('calendar.moved') });
      setOpened(false);
      router.refresh();
    });

  return (
    <>
      <Button variant="light" leftSection={<Pencil size={16} strokeWidth={1.5} />} onClick={() => setOpened(true)} fullWidth={fullWidth}>
        {t('calendar.changeTime')}
      </Button>
      <Modal
        opened={opened}
        onClose={() => setOpened(false)}
        size={560}
        fullScreen={phone}
        title={
          <Box>
            <Text fz={17} lh="24px" fw={600}>
              {t('calendar.changeTitle')}
            </Text>
            <Text fz="sm" c="dimmed">
              {subtitle}
            </Text>
          </Box>
        }
      >
        <Stack gap={20}>
          <Group gap={24} align="flex-start" wrap="wrap">
            <DatePicker
              value={v.date}
              onChange={(d) => d && setV({ ...v, date: d })}
              minDate={todayLocalISO()}
              defaultDate={v.date}
              locale={locale === 'pt-BR' ? 'pt-br' : 'en'}
              size="sm"
            />
            <Stack gap={16} style={{ flex: '1 1 180px' }}>
              <Box>
                <Text fz="sm" fw={600}>
                  {t('calendar.newDate')}
                </Text>
                <Text>{dateLabel}</Text>
              </Box>
              <Select label={t('calendar.starts')} data={withTime(TIMES, v.start)} value={v.start} allowDeselect={false} searchable onChange={(x) => x && setV({ ...v, start: x })} />
              <Select
                label={t('calendar.ends')}
                data={withTime(TIMES, v.end)}
                value={v.end}
                allowDeselect={false}
                searchable
                onChange={(x) => x && setV({ ...v, end: x })}
                error={valid ? undefined : t('calendar.endAfterStart')}
              />
            </Stack>
          </Group>
          <Stack gap={8}>
            <Text fz="sm" fw={600}>
              {t('calendar.whichClasses')}
            </Text>
            <SegmentedControl
              value={v.scope}
              onChange={(x) => setV({ ...v, scope: x as 'one' | 'following' })}
              styles={{ root: { background: 'var(--bemki-sunken)', alignSelf: 'flex-start' } }}
              data={[
                { value: 'one', label: t('calendar.onlyThis') },
                { value: 'following', label: t('calendar.everyFromNow') },
              ]}
            />
            {v.scope === 'following' && (
              <Text fz="xs" c="dimmed">
                {t('calendar.everyFromNowHint')}
              </Text>
            )}
          </Stack>
          {notifyNames && (
            <Group gap={8} wrap="nowrap" align="flex-start" c="dimmed">
              <Bell size={16} strokeWidth={1.5} style={{ marginTop: 2, flexShrink: 0 }} />
              <Text fz="sm">{t('calendar.notifyNote', { names: notifyNames })}</Text>
            </Group>
          )}
          <Group justify="flex-end" gap={8}>
            <Button variant="subtle" color="gray" c="var(--bemki-ink)" onClick={() => setOpened(false)}>
              {t('common.cancel')}
            </Button>
            <Button onClick={save} loading={pending} disabled={!valid}>
              {t('calendar.saveNewTime')}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}

export function FeedLink({ url }: { url: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, run] = useTransition();
  return (
    <Stack gap={20}>
      <Group gap={8} wrap="nowrap">
        <TextInput value={url} readOnly style={{ flex: 1, minWidth: 0 }} onFocus={(e) => e.currentTarget.select()} aria-label={t('calendar.feedTitle')} />
        <CopyButton value={url}>
          {({ copied, copy }) => (
            <Button variant="light" onClick={copy} leftSection={<Copy size={16} strokeWidth={1.5} />} px={12} style={{ flexShrink: 0 }}>
              {copied ? t('common.copied') : t('common.copy')}
            </Button>
          )}
        </CopyButton>
      </Group>
      <Stack gap={8}>
        {(
          [
            ['calendar.google', 'calendar.googleSteps'],
            ['calendar.apple', 'calendar.appleSteps'],
          ] as const
        ).map(([name, steps]) => (
          <Group key={name} gap={8} wrap="nowrap" align="flex-start">
            <Text fz="sm" fw={600} style={{ whiteSpace: 'nowrap' }}>
              {t(name)}
            </Text>
            <Text fz="sm" c="dimmed">
              {t(steps)}
            </Text>
          </Group>
        ))}
      </Stack>
      <Box h={1} bg="var(--bemki-line)" />
      <Text fz="sm" c="dimmed">
        {t('calendar.slowNote')}
      </Text>
      <Group gap={12} wrap="nowrap">
        <Button
          variant="subtle"
          color="gray"
          c="var(--bemki-ink)"
          px={0}
          leftSection={<RotateCcw size={16} strokeWidth={1.5} />}
          loading={pending}
          onClick={() =>
            confirm(t('calendar.resetConfirm')) &&
            run(async () => {
              await resetCalendarToken();
              notifications.show({ message: t('calendar.resetDone') });
              router.refresh();
            })
          }
          style={{ flexShrink: 0 }}
        >
          {t('calendar.resetLink')}
        </Button>
        <Text fz="sm" c="dimmed">
          {t('calendar.resetHint')}
        </Text>
      </Group>
    </Stack>
  );
}

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];

export function ScheduleForm({ courseId, initial }: { courseId: string; initial: { days: number[]; start: string; end: string } | null }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [v, setV] = useState({ days: (initial?.days ?? []).map(String), start: initial?.start ?? '15:00', end: initial?.end ?? '16:00' });
  const [pending, run] = useTransition();
  // 2024-01-01 was a Monday.
  const dayName = (d: number) =>
    new Intl.DateTimeFormat(locale === 'pt-BR' ? 'pt-BR' : 'en-GB', { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, d))).replace('.', '');
  const valid = v.days.length > 0 && v.end > v.start;
  return (
    <Stack gap={16}>
      <Stack gap={8}>
        <Text fz="sm" fw={600}>
          {t('calendar.days')}
        </Text>
        <Chip.Group multiple value={v.days} onChange={(days) => setV({ ...v, days })}>
          <Group gap={8}>
            {WEEKDAYS.map((d) => (
              <Chip key={d} value={String(d)} color="bemki" variant="light">
                {dayName(d)}
              </Chip>
            ))}
          </Group>
        </Chip.Group>
      </Stack>
      <Group gap={12} grow maw={420}>
        <Select label={t('calendar.starts')} data={withTime(TIMES, v.start)} value={v.start} allowDeselect={false} searchable onChange={(x) => x && setV({ ...v, start: x })} />
        <Select
          label={t('calendar.ends')}
          data={withTime(TIMES, v.end)}
          value={v.end}
          allowDeselect={false}
          searchable
          onChange={(x) => x && setV({ ...v, end: x })}
          error={v.end > v.start ? undefined : t('calendar.endAfterStart')}
        />
      </Group>
      <Group>
        <Button
          disabled={!valid}
          loading={pending}
          onClick={() =>
            run(async () => {
              await setSchedule({ courseId, days: v.days.map(Number), start: v.start, end: v.end, timeZone: browserZone() });
              notifications.show({ message: t('common.saved') });
              router.refresh();
            })
          }
        >
          {t('calendar.saveTimes')}
        </Button>
      </Group>
    </Stack>
  );
}

export function ScheduleButton({ courseId, initial, label }: { courseId: string; initial: { days: number[]; start: string; end: string } | null; label: string }) {
  const { t } = useI18n();
  const [opened, setOpened] = useState(false);
  return (
    <>
      <Button variant="subtle" size="compact-sm" onClick={() => setOpened(true)}>
        {label}
      </Button>
      <Modal opened={opened} onClose={() => setOpened(false)} size={520} title={<Text fz={17} fw={600}>{t('calendar.setupTitle')}</Text>}>
        <Text fz="sm" c="dimmed" mb={16}>
          {t('calendar.setupDesc')}
        </Text>
        <ScheduleForm courseId={courseId} initial={initial} />
      </Modal>
    </>
  );
}
