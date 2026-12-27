'use client';
import { MantineProvider } from '@mantine/core';
import { DatesProvider } from '@mantine/dates';
import 'dayjs/locale/pt-br';
import { Notifications } from '@mantine/notifications';
import { useMemo, type ReactNode } from 'react';
import type { Locale } from '@/db/schema';
import type { Messages } from '@/lib/i18n/core';
import { TimeZoneCookie } from '@/components/TimeZoneCookie';
import { I18nProvider } from '@/lib/i18n/client';
import { bemkiTheme, cssVariablesResolver } from '@/theme/theme';
import type { Mode } from '@/theme/tokens';

export function Providers({
  mode,
  locale,
  messages,
  children,
}: {
  mode: Mode;
  locale: Locale;
  messages: Messages;
  children: ReactNode;
}) {
  const theme = useMemo(() => bemkiTheme(mode), [mode]);
  return (
    <MantineProvider theme={theme} forceColorScheme="light" cssVariablesResolver={cssVariablesResolver}>
      <Notifications position="bottom-right" containerWidth={360} transitionDuration={200} />
      <TimeZoneCookie />
      <DatesProvider settings={{ locale: locale === 'pt-BR' ? 'pt-br' : 'en', firstDayOfWeek: 1 }}>
        <I18nProvider locale={locale} messages={messages}>
          {children}
        </I18nProvider>
      </DatesProvider>
    </MantineProvider>
  );
}
