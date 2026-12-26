'use client';
import { Button, CopyButton, Group, PasswordInput, SegmentedControl, Stack, Switch, Text, TextInput } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { makeResetLink, removeTeacher, setAdminPaused } from '@/app/actions/admin';
import { setCalendarEnabled } from '@/app/actions/calendar';
import { changePassword, updateProfile } from '@/app/actions/profile';
import type { Locale } from '@/db/schema';
import { useI18n } from '@/lib/i18n/client';

export function ProfileForm({ name, locale }: { name: string; locale: Locale }) {
  const { t } = useI18n();
  const router = useRouter();
  const [v, setV] = useState({ name, locale });
  const [pending, start] = useTransition();
  const dirty = v.name !== name || v.locale !== locale;
  return (
    <Stack gap={16} maw={420}>
      <TextInput label={t('settings.name')} value={v.name} onChange={(e) => setV({ ...v, name: e.currentTarget.value })} />
      <Stack gap={4}>
        <Text fz="sm" fw={600}>
          {t('settings.language')}
        </Text>
        <SegmentedControl
          value={v.locale}
          onChange={(x) => setV({ ...v, locale: x as Locale })}
          data={[
            { value: 'en', label: t('onboarding.english') },
            { value: 'pt-BR', label: t('onboarding.portuguese') },
          ]}
          styles={{ root: { background: 'var(--bemki-sunken)', alignSelf: 'flex-start' } }}
        />
      </Stack>
      <Group>
        <Button
          disabled={!dirty || !v.name.trim()}
          loading={pending}
          onClick={() =>
            start(async () => {
              await updateProfile(v);
              notifications.show({ message: t('common.saved') });
              router.refresh();
            })
          }
        >
          {t('common.save')}
        </Button>
      </Group>
    </Stack>
  );
}

export function PasswordForm() {
  const { t } = useI18n();
  const [v, setV] = useState({ current: '', next: '' });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <Stack gap={16} maw={420}>
      <PasswordInput label={t('settings.currentPassword')} autoComplete="current-password" value={v.current} onChange={(e) => setV({ ...v, current: e.currentTarget.value })} />
      <PasswordInput label={t('auth.newPassword')} description={t('auth.passwordHint')} autoComplete="new-password" value={v.next} onChange={(e) => setV({ ...v, next: e.currentTarget.value })} />
      {error && (
        <Text fz="sm" c="var(--bemki-error)">
          {error}
        </Text>
      )}
      <Group>
        <Button
          variant="light"
          disabled={!v.current || v.next.length < 8}
          loading={pending}
          onClick={() =>
            start(async () => {
              setError(null);
              const r = await changePassword(v);
              if (r.error) setError(r.error === 'wrong' ? t('settings.wrongPassword') : t('auth.passwordHint'));
              else {
                setV({ current: '', next: '' });
                notifications.show({ message: t('settings.passwordChanged') });
              }
            })
          }
        >
          {t('settings.changePassword')}
        </Button>
      </Group>
    </Stack>
  );
}

export function CopyField({ value }: { value: string }) {
  const { t } = useI18n();
  return (
    <Group gap={8} wrap="nowrap">
      <TextInput value={value} readOnly style={{ flex: 1 }} styles={{ input: { fontFamily: 'ui-monospace, monospace', fontSize: 13 } }} onFocus={(e) => e.currentTarget.select()} />
      <CopyButton value={value}>
        {({ copied, copy }) => (
          <Button variant="light" onClick={copy} w={96}>
            {copied ? t('common.copied') : t('common.copy')}
          </Button>
        )}
      </CopyButton>
    </Group>
  );
}

export function AdminFeaturesButton({ paused }: { paused: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Group>
      <Button
        variant="light"
        loading={pending}
        onClick={() =>
          start(async () => {
            await setAdminPaused(!paused);
            router.refresh();
          })
        }
      >
        {paused ? t('settings.turnAdminOn') : t('settings.turnAdminOff')}
      </Button>
    </Group>
  );
}

export function RemoveTeacherButton({ courseId, confirmText }: { courseId: string; confirmText: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      variant="subtle"
      color="gray"
      c="var(--bemki-error)"
      loading={pending}
      onClick={() =>
        confirm(confirmText) &&
        start(async () => {
          await removeTeacher(courseId);
          router.refresh();
        })
      }
    >
      {t('settings.removeTeacher')}
    </Button>
  );
}

export function ResetLinkButton({ userId }: { userId: string }) {
  const { t } = useI18n();
  const [link, setLink] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (link)
    return (
      <Stack gap={4} style={{ flex: 1 }} maw={480}>
        <CopyField value={link} />
        <Text fz="xs" c="dimmed">
          {t('settings.resetLinkValid')}
        </Text>
      </Stack>
    );
  return (
    <Button variant="subtle" loading={pending} onClick={() => start(async () => setLink(await makeResetLink(userId)))}>
      {t('settings.createResetLink')}
    </Button>
  );
}

/** Per course: whether classes, the feed and Add to calendar are on. Chibemba is off by default (Preply has its own). */
export function CalendarSwitch({ courseId, enabled }: { courseId: string; enabled: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const [on, setOn] = useState(enabled);
  const [, start] = useTransition();
  return (
    <Switch
      color="bemki"
      checked={on}
      label={t('settings.calendar')}
      description={t('settings.calendarHint')}
      onChange={(e) => {
        const next = e.currentTarget.checked;
        setOn(next);
        start(async () => {
          await setCalendarEnabled(courseId, next);
          router.refresh();
        });
      }}
    />
  );
}
