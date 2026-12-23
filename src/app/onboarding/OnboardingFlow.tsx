'use client';
import { Button, Group, Radio, Stack, Text, TextInput } from '@mantine/core';
import { useState, useTransition } from 'react';
import { completeOnboarding } from '@/app/actions/profile';
import { AuthFrame } from '@/components/AuthFrame';
import type { Locale } from '@/db/schema';
import { I18nProvider, useI18n } from '@/lib/i18n/client';
import type { Messages } from '@/lib/i18n/core';

export function OnboardingFlow({ initialLocale, dictionaries }: { initialLocale: Locale; dictionaries: Record<Locale, Messages> }) {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  // Picking a language switches the screen straight away, as a preview.
  return (
    <I18nProvider locale={locale} messages={dictionaries[locale]}>
      <Steps locale={locale} setLocale={setLocale} />
    </I18nProvider>
  );
}

function Steps({ locale, setLocale }: { locale: Locale; setLocale: (l: Locale) => void }) {
  const { t } = useI18n();
  const [step, setStep] = useState<2 | 3>(2);
  const [name, setName] = useState('');
  const [pending, start] = useTransition();

  if (step === 2) {
    return (
      <AuthFrame eyebrow={t('auth.stepOf', { step: 2 })} title={t('onboarding.languageTitle')} subtitle={t('onboarding.languageSubtitle')}>
        <Stack gap={24}>
          <Radio.Group value={locale} onChange={(v) => setLocale(v as Locale)}>
            <Stack gap={12}>
              <Radio.Card value="en" p={16} radius="md">
                <Group gap={12} wrap="nowrap">
                  <Radio.Indicator />
                  <Text>{t('onboarding.english')}</Text>
                </Group>
              </Radio.Card>
              <Radio.Card value="pt-BR" p={16} radius="md">
                <Group gap={12} wrap="nowrap">
                  <Radio.Indicator />
                  <Text>{t('onboarding.portuguese')}</Text>
                </Group>
              </Radio.Card>
            </Stack>
          </Radio.Group>
          <Button onClick={() => setStep(3)} fullWidth>
            {t('onboarding.continue')}
          </Button>
        </Stack>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame eyebrow={t('auth.stepOf', { step: 3 })} title={t('onboarding.profileTitle')} subtitle={t('onboarding.profileSubtitle')}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          start(() => completeOnboarding({ locale, name }));
        }}
      >
        <Stack gap={24}>
          <TextInput label={t('onboarding.fullName')} autoComplete="name" required value={name} onChange={(e) => setName(e.currentTarget.value)} data-autofocus />
          <Group justify="space-between">
            <Button variant="subtle" color="gray" onClick={() => setStep(2)}>
              {t('common.back')}
            </Button>
            <Button type="submit" loading={pending} disabled={!name.trim()}>
              {t('onboarding.finish')}
            </Button>
          </Group>
        </Stack>
      </form>
    </AuthFrame>
  );
}
