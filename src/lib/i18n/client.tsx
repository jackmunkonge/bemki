'use client';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { Locale } from '@/db/schema';
import { createT, type Messages, type T } from './core';

const I18nContext = createContext<{ locale: Locale; t: T } | null>(null);

export function I18nProvider({
  locale,
  messages,
  children,
}: {
  locale: Locale;
  messages: Messages;
  children: ReactNode;
}) {
  const value = useMemo(() => ({ locale, t: createT(messages, locale) }), [locale, messages]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
