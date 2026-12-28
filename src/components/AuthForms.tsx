'use client';
import { Button, PasswordInput, Stack, Text, TextInput } from '@mantine/core';
import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition, type FormEvent, type ReactNode } from 'react';
import { resetPasswordWithLink, setupFirstAccount, signUpWithInvite } from '@/app/actions/auth';
import { authClient } from '@/lib/auth-client';
import { useI18n } from '@/lib/i18n/client';
import type { MessageKey } from '@/lib/i18n/core';
import { SPRING_MS } from '@/lib/motion';

type Field = 'token' | 'email' | 'password';

/** Every problem shows under the field it is about. */
const ERRORS: Record<string, { field: Field; message: MessageKey }> = {
  badToken: { field: 'token', message: 'auth.setupBadToken' },
  alreadySetUp: { field: 'token', message: 'auth.setupDone' },
  emailTaken: { field: 'email', message: 'auth.emailTaken' },
  wrongPassword: { field: 'password', message: 'auth.wrongPassword' },
  inviteInvalid: { field: 'password', message: 'auth.inviteInvalid' },
  resetInvalid: { field: 'password', message: 'auth.resetInvalid' },
  invalid: { field: 'password', message: 'auth.passwordHint' },
  signIn: { field: 'password', message: 'auth.signInError' },
};

function useSubmit() {
  const { t } = useI18n();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const run = (fn: () => Promise<{ error?: string } | void>) => (e: FormEvent) => {
    e.preventDefault();
    start(async () => {
      setErrors({});
      try {
        const r = await fn();
        if (!r?.error) return;
        const known = ERRORS[r.error];
        setErrors({ [known?.field ?? 'password']: t(known?.message ?? 'common.somethingWrong') });
      } catch (err) {
        // redirect() from a server action surfaces as a thrown NEXT_REDIRECT; let Next handle it.
        if ((err as { digest?: string })?.digest?.startsWith('NEXT_REDIRECT')) throw err;
        setErrors({ password: t('common.somethingWrong') });
      }
    });
  };
  return { pending, errors, run };
}

function Submit({ pending, children }: { pending: boolean; children: ReactNode }) {
  return (
    <Button type="submit" loading={pending} fullWidth>
      {children}
    </Button>
  );
}

export function SignInForm({ resetDone }: { resetDone: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const { pending, errors, run } = useSubmit();
  const form = useRef<HTMLFormElement>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  return (
    <form
      ref={form}
      onSubmit={run(async () => {
        const r = await authClient.signIn.email({ email: email.trim(), password });
        if (r.error) return { error: 'signIn' };
        form.current?.closest('[data-auth]')?.setAttribute('data-leaving', '');
        await new Promise((done) => setTimeout(done, SPRING_MS));
        router.replace('/');
        router.refresh();
      })}
    >
      <Stack gap={20}>
        {resetDone && (
          <Text fz="sm" lh="20px" c="var(--bemki-success)" role="status">
            {t('auth.resetDone')}
          </Text>
        )}
        <TextInput label={t('auth.email')} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.currentTarget.value)} />
        <PasswordInput visibilityToggleButtonProps={{ 'aria-label': t('common.showPassword') }} label={t('auth.password')} autoComplete="current-password" required error={errors.password} value={password} onChange={(e) => setPassword(e.currentTarget.value)} />
        <Submit pending={pending}>{t('auth.signIn')}</Submit>
        <Text fz="sm" lh="20px" c="dimmed">
          {t('auth.forgot')}
        </Text>
      </Stack>
    </form>
  );
}

export function SetupForm() {
  const { t } = useI18n();
  const { pending, errors, run } = useSubmit();
  const [v, setV] = useState({ token: '', name: '', email: '', password: '' });
  return (
    <form onSubmit={run(() => setupFirstAccount(v))}>
      <Stack gap={20}>
        <PasswordInput visibilityToggleButtonProps={{ 'aria-label': t('common.showPassword') }} label={t('auth.setupToken')} description={t('auth.setupTokenHint')} required error={errors.token} value={v.token} onChange={(e) => setV({ ...v, token: e.currentTarget.value })} />
        <TextInput label={t('onboarding.fullName')} autoComplete="name" required value={v.name} onChange={(e) => setV({ ...v, name: e.currentTarget.value })} />
        <TextInput label={t('auth.email')} type="email" autoComplete="email" required error={errors.email} value={v.email} onChange={(e) => setV({ ...v, email: e.currentTarget.value })} />
        <NewPassword label={t('auth.password')} error={errors.password} value={v.password} onChange={(password) => setV({ ...v, password })} />
        <Submit pending={pending}>{t('auth.setupSubmit')}</Submit>
      </Stack>
    </form>
  );
}

export function InviteForm({ token }: { token: string }) {
  const { t } = useI18n();
  const { pending, errors, run } = useSubmit();
  const [v, setV] = useState({ email: '', password: '' });
  return (
    <form onSubmit={run(() => signUpWithInvite({ token, ...v }))}>
      <Stack gap={20}>
        <TextInput label={t('auth.email')} type="email" autoComplete="email" required error={errors.email} value={v.email} onChange={(e) => setV({ ...v, email: e.currentTarget.value })} />
        <NewPassword label={t('auth.password')} error={errors.password} value={v.password} onChange={(password) => setV({ ...v, password })} />
        <Submit pending={pending}>{t('auth.inviteSubmit')}</Submit>
      </Stack>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const { t } = useI18n();
  const { pending, errors, run } = useSubmit();
  const [password, setPassword] = useState('');
  return (
    <form onSubmit={run(() => resetPasswordWithLink({ token, password }))}>
      <Stack gap={20}>
        <NewPassword label={t('auth.newPassword')} error={errors.password} value={password} onChange={setPassword} />
        <Submit pending={pending}>{t('auth.resetSubmit')}</Submit>
      </Stack>
    </form>
  );
}

function NewPassword({ label, error, value, onChange }: { label: string; error?: string; value: string; onChange: (v: string) => void }) {
  const { t } = useI18n();
  return <PasswordInput visibilityToggleButtonProps={{ 'aria-label': t('common.showPassword') }} label={label} description={t('auth.passwordHint')} autoComplete="new-password" required minLength={8} error={error} value={value} onChange={(e) => onChange(e.currentTarget.value)} />;
}
