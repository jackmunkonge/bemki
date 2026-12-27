'use client';
import { Button, Radio, Stack, Text, TextInput } from '@mantine/core';
import { useState, useTransition, type ReactNode } from 'react';
import { completeOnboarding } from '@/app/actions/profile';
import classes from '@/components/auth.module.css';
import { AuthFrame } from '@/components/AuthFrame';
import { toast } from '@/components/toast';
import type { Locale } from '@/db/schema';
import { I18nProvider, useI18n } from '@/lib/i18n/client';
import type { Messages } from '@/lib/i18n/core';
import type { Mode } from '@/theme/tokens';

export function OnboardingFlow({ initialLocale, dictionaries, mode }: { initialLocale: Locale; dictionaries: Record<Locale, Messages>; mode: Mode }) {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  // Picking a language switches the screen straight away, as a preview.
  return (
    <I18nProvider locale={locale} messages={dictionaries[locale]}>
      <Steps locale={locale} setLocale={setLocale} mode={mode} />
    </I18nProvider>
  );
}

function Steps({ locale, setLocale, mode }: { locale: Locale; setLocale: (l: Locale) => void; mode: Mode }) {
  const { t } = useI18n();
  const [step, setStep] = useState<2 | 3>(2);
  const [name, setName] = useState('');
  const [pending, start] = useTransition();
  const finish = () =>
    start(async () => {
      try {
        await completeOnboarding({ locale, name });
      } catch (e) {
        if ((e as { digest?: string })?.digest?.startsWith('NEXT_REDIRECT')) throw e;
        toast(t('common.notSaved'), { label: t('common.tryAgain'), onClick: finish });
      }
    });

  // One frame for both steps, so the tray stays still while the form changes.
  const frame = (title: string, subtitle: string, children: ReactNode) => (
    <AuthFrame mode={mode} eyebrow={t('auth.stepOf', { step })} title={title} subtitle={subtitle}>
      {children}
    </AuthFrame>
  );

  if (step === 2) {
    return frame(
      t('onboarding.languageTitle'),
      t('onboarding.languageSubtitle'),
      <Stack gap={20}>
        <Radio.Group value={locale} aria-label={t('onboarding.languageTitle')} onChange={(v) => setLocale(v as Locale)}>
          <Stack gap={8}>
            {(['en', 'pt-BR'] as const).map((l) => (
              <Radio.Card key={l} value={l} className={classes.choice}>
                <Radio.Indicator color="bemki" />
                <Text fz="sm">{t(l === 'en' ? 'onboarding.english' : 'onboarding.portuguese')}</Text>
              </Radio.Card>
            ))}
          </Stack>
        </Radio.Group>
        <Button onClick={() => setStep(3)} fullWidth>
          {t('onboarding.continue')}
        </Button>
      </Stack>,
    );
  }

  return frame(
    t('onboarding.profileTitle'),
    t('onboarding.profileSubtitle'),
    <form
      onSubmit={(e) => {
        e.preventDefault();
        finish();
      }}
    >
      <Stack gap={20}>
        <TextInput label={t('onboarding.fullName')} autoComplete="name" required autoFocus value={name} onChange={(e) => setName(e.currentTarget.value)} />
        <Button type="submit" loading={pending} disabled={!name.trim()} fullWidth>
          {t('onboarding.finish')}
        </Button>
        <Button variant="subtle" color="gray" c="var(--bemki-ink)" onClick={() => setStep(2)} fullWidth>
          {t('common.back')}
        </Button>
      </Stack>
    </form>,
  );
}
