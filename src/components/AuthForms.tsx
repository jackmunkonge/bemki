'use client';
import { Alert, Button, PasswordInput, Stack, Text, TextInput } from '@mantine/core';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { resetPasswordWithLink, setupFirstAccount, signUpWithInvite } from '@/app/actions/auth';
import { authClient } from '@/lib/auth-client';
import { useI18n } from '@/lib/i18n/client';
import type { MessageKey } from '@/lib/i18n/core';

const ERRORS: Record<string, MessageKey> = {
  badToken: 'auth.setupBadToken',
  alreadySetUp: 'auth.setupDone',
  emailTaken: 'auth.emailTaken',
  inviteInvalid: 'auth.inviteInvalid',
  resetInvalid: 'auth.resetInvalid',
  invalid: 'auth.passwordHint',
  signIn: 'auth.signInError',
};

function useSubmit() {
  const { t } = useI18n();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<{ error?: string } | void>) =>
    start(async () => {
      setError(null);
      try {
        const r = await fn();
        if (r && r.error) setError(t(ERRORS[r.error] ?? 'common.somethingWrong'));
      } catch (e) {
        // redirect() from a server action surfaces as a thrown NEXT_REDIRECT; let Next handle it.
        if ((e as { digest?: string })?.digest?.startsWith('NEXT_REDIRECT')) throw e;
        setError(t('common.somethingWrong'));
      }
    });
  return { pending, error, run };
}

function ErrorLine({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <Alert color="red" variant="light" p={12} styles={{ message: { color: 'var(--bemki-error)' } }}>
      {error}
    </Alert>
  );
}

export function SignInForm({ resetDone }: { resetDone: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const { pending, error, run } = useSubmit();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          const r = await authClient.signIn.email({ email: email.trim(), password });
          if (r.error) return { error: 'signIn' };
          router.replace('/');
          router.refresh();
        });
      }}
    >
      <Stack gap={16}>
        {resetDone && (
          <Text fz="sm" c="var(--bemki-success)">
            {t('auth.resetDone')}
          </Text>
        )}
        <TextInput label={t('auth.email')} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.currentTarget.value)} />
        <PasswordInput label={t('auth.password')} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.currentTarget.value)} />
        <ErrorLine error={error} />
        <Button type="submit" loading={pending} fullWidth>
          {t('auth.signIn')}
        </Button>
        <Text fz="sm" c="dimmed">
          {t('auth.forgot')}
        </Text>
      </Stack>
    </form>
  );
}

export function SetupForm() {
  const { t } = useI18n();
  const { pending, error, run } = useSubmit();
  const [v, setV] = useState({ token: '', email: '', password: '' });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(() => setupFirstAccount(v));
      }}
    >
      <Stack gap={16}>
        <PasswordInput label={t('auth.setupToken')} description={t('auth.setupTokenHint')} required value={v.token} onChange={(e) => setV({ ...v, token: e.currentTarget.value })} />
        <TextInput label={t('auth.email')} type="email" autoComplete="email" required value={v.email} onChange={(e) => setV({ ...v, email: e.currentTarget.value })} />
        <PasswordInput label={t('auth.password')} description={t('auth.passwordHint')} autoComplete="new-password" required minLength={8} value={v.password} onChange={(e) => setV({ ...v, password: e.currentTarget.value })} />
        <ErrorLine error={error} />
        <Button type="submit" loading={pending} fullWidth>
          {t('auth.setupSubmit')}
        </Button>
      </Stack>
    </form>
  );
}

export function InviteForm({ token }: { token: string }) {
  const { t } = useI18n();
  const { pending, error, run } = useSubmit();
  const [v, setV] = useState({ email: '', password: '' });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(() => signUpWithInvite({ token, ...v }));
      }}
    >
      <Stack gap={16}>
        <TextInput label={t('auth.email')} type="email" autoComplete="email" required value={v.email} onChange={(e) => setV({ ...v, email: e.currentTarget.value })} />
        <PasswordInput label={t('auth.password')} description={t('auth.passwordHint')} autoComplete="new-password" required minLength={8} value={v.password} onChange={(e) => setV({ ...v, password: e.currentTarget.value })} />
        <ErrorLine error={error} />
        <Button type="submit" loading={pending} fullWidth>
          {t('auth.inviteSubmit')}
        </Button>
      </Stack>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const { t } = useI18n();
  const { pending, error, run } = useSubmit();
  const [password, setPassword] = useState('');
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(() => resetPasswordWithLink({ token, password }));
      }}
    >
      <Stack gap={16}>
        <PasswordInput label={t('auth.newPassword')} description={t('auth.passwordHint')} autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.currentTarget.value)} />
        <ErrorLine error={error} />
        <Button type="submit" loading={pending} fullWidth>
          {t('auth.resetSubmit')}
        </Button>
      </Stack>
    </form>
  );
}
