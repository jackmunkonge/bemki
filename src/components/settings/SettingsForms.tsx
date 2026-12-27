'use client';
import { Button, PasswordInput, SegmentedControl, Switch, Text, TextInput } from '@mantine/core';
import { LogOut } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { makeResetLink, removeTeacher, setAdminPaused, setTeacherName } from '@/app/actions/admin';
import { setCalendarEnabled } from '@/app/actions/calendar';
import { changePassword, updateProfile } from '@/app/actions/profile';
import { CopyField } from '@/components/CopyField';
import { Section } from '@/components/Section';
import { toast } from '@/components/toast';
import type { Locale } from '@/db/schema';
import { authClient } from '@/lib/auth-client';
import { useI18n } from '@/lib/i18n/client';
import classes from './settings.module.css';

/** Runs an action. If it fails, `undo` puts the screen back and a toast offers another try. */
function useAttempt() {
  const { t } = useI18n();
  const [pending, start] = useTransition();
  const attempt = (run: () => Promise<void>, undo?: () => void) =>
    start(async () => {
      try {
        await run();
      } catch {
        undo?.();
        toast(t('common.notSaved'), { label: t('common.tryAgain'), onClick: () => attempt(run, undo) });
      }
    });
  return [pending, attempt] as const;
}

export function ProfileForm({ name, locale }: { name: string; locale: Locale }) {
  const { t } = useI18n();
  const router = useRouter();
  const [v, setV] = useState({ name, locale });
  const [pending, attempt] = useAttempt();
  return (
    <>
      <TextInput label={t('settings.name')} value={v.name} autoComplete="name" onChange={(e) => setV({ ...v, name: e.currentTarget.value })} />
      <div>
        <Text fz="sm" lh="20px" fw={600} mb={8}>
          {t('settings.language')}
        </Text>
        <SegmentedControl
          value={v.locale}
          aria-label={t('settings.language')}
          onChange={(x) => setV({ ...v, locale: x as Locale })}
          data={[
            { value: 'en', label: t('onboarding.english') },
            { value: 'pt-BR', label: t('onboarding.portuguese') },
          ]}
        />
      </div>
      <div>
        <Button
          disabled={(v.name === name && v.locale === locale) || !v.name.trim()}
          loading={pending}
          onClick={() =>
            attempt(async () => {
              await updateProfile(v);
              toast(t('common.saved'));
              router.refresh();
            })
          }
        >
          {t('common.save')}
        </Button>
      </div>
    </>
  );
}

export function PasswordForm() {
  const { t } = useI18n();
  const [v, setV] = useState({ current: '', next: '' });
  const [wrong, setWrong] = useState(false);
  const [pending, attempt] = useAttempt();
  const submit = () =>
    attempt(async () => {
      const r = await changePassword(v);
      if (r.error === 'wrong') return setWrong(true);
      if (r.error) return;
      setV({ current: '', next: '' });
      toast(t('settings.passwordChanged'));
    });
  return (
    <form
      className={classes.course}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <PasswordInput visibilityToggleButtonProps={{ 'aria-label': t('common.showPassword') }}
        label={t('settings.currentPassword')}
        autoComplete="current-password"
        value={v.current}
        error={wrong && t('settings.wrongPassword')}
        onChange={(e) => {
          setWrong(false);
          setV({ ...v, current: e.currentTarget.value });
        }}
      />
      <PasswordInput visibilityToggleButtonProps={{ 'aria-label': t('common.showPassword') }}
        label={t('auth.newPassword')}
        description={t('auth.passwordHint')}
        autoComplete="new-password"
        value={v.next}
        onChange={(e) => setV({ ...v, next: e.currentTarget.value })}
      />
      <div>
        <Button type="submit" variant="light" disabled={!v.current || v.next.length < 8} loading={pending}>
          {t('settings.changePassword')}
        </Button>
      </div>
    </form>
  );
}

export function AdminFeatures({ paused }: { paused: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const [on, setOn] = useState(!paused);
  const [, attempt] = useAttempt();
  const change = (next: boolean) => {
    setOn(next);
    attempt(
      async () => {
        await setAdminPaused(!next);
        router.refresh();
      },
      () => setOn(!next),
    );
  };
  return (
    <Section
      title={t('settings.adminFeatures')}
      description={t(on ? 'settings.adminOnDesc' : 'settings.adminOffDesc')}
      right={<Switch size="md" color="bemki" checked={on} aria-label={t('settings.adminFeatures')} onChange={(e) => change(e.currentTarget.checked)} />}
    />
  );
}

export function RemoveTeacherButton({ courseId, confirmText }: { courseId: string; confirmText: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, attempt] = useAttempt();
  return (
    <Button
      variant="subtle"
      color="gray"
      c="var(--bemki-ink)"
      loading={pending}
      onClick={() =>
        confirm(confirmText) &&
        attempt(async () => {
          await removeTeacher(courseId);
          router.refresh();
        })
      }
    >
      {t('settings.removeTeacher')}
    </Button>
  );
}

/** Saves when it is left, like the deck fields. */
export function MenuName({ courseId, value }: { courseId: string; value: string }) {
  const { t } = useI18n();
  const [name, setName] = useState(value);
  const [saved, setSaved] = useState(value);
  const [, attempt] = useAttempt();
  const commit = () => {
    const next = name.trim();
    if (next === saved) return;
    attempt(async () => {
      await setTeacherName(courseId, next);
      setSaved(next);
      toast(t('common.saved'));
    });
  };
  return (
    <TextInput
      label={t('settings.menuName')}
      description={t('settings.menuNameHint')}
      value={name}
      maxLength={120}
      onChange={(e) => setName(e.currentTarget.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
    />
  );
}

const initials = (name: string) => {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
};

export function Person({ name, role, action }: { name: string; role: string; action?: React.ReactNode }) {
  return (
    <div className={classes.person}>
      <span className={classes.avatar} aria-hidden>
        {initials(name)}
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <Text lh="24px" style={{ overflowWrap: 'anywhere' }}>
          {name}
        </Text>
        <Text fz="sm" lh="20px" c="dimmed">
          {role}
        </Text>
      </div>
      {action}
    </div>
  );
}

/** A person, and the one-time link to hand them once it is made. */
export function PersonWithReset({ userId, name, role }: { userId: string; name: string; role: string }) {
  const { t } = useI18n();
  const [link, setLink] = useState<string | null>(null);
  const [pending, attempt] = useAttempt();
  return (
    <div className={classes.course}>
      <Person
        name={name}
        role={role}
        action={
          !link && (
            <Button variant="light" loading={pending} onClick={() => attempt(async () => setLink(await makeResetLink(userId)))}>
              {t('settings.createResetLink')}
            </Button>
          )
        }
      />
      {link && (
        <div>
          <CopyField label={t('settings.resetLink')} value={link} />
          <Text fz="xs" lh="16px" mt={4} c="dimmed">
            {t('settings.resetLinkValid')}
          </Text>
        </div>
      )}
    </div>
  );
}

/** Per course: whether classes, the feed and Add to calendar are on. Chibemba is off by default (Preply has its own). */
export function CalendarSwitch({ courseId, enabled }: { courseId: string; enabled: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const [on, setOn] = useState(enabled);
  const [, attempt] = useAttempt();
  return (
    <Switch
      color="bemki"
      checked={on}
      label={t('settings.calendar')}
      description={t('settings.calendarHint')}
      onChange={(e) => {
        const next = e.currentTarget.checked;
        setOn(next);
        attempt(
          async () => {
            await setCalendarEnabled(courseId, next);
            router.refresh();
          },
          () => setOn(!next),
        );
      }}
    />
  );
}

export function SignOutButton() {
  const { t } = useI18n();
  const router = useRouter();
  return (
    <div>
      <Button
        variant="subtle"
        color="gray"
        c="var(--bemki-ink)"
        leftSection={<LogOut size={16} strokeWidth={1.5} />}
        onClick={async () => {
          await authClient.signOut();
          router.replace('/sign-in');
          router.refresh();
        }}
      >
        {t('common.signOut')}
      </Button>
    </div>
  );
}
