import 'server-only';
import { headers } from 'next/headers';
import type { Locale } from '@/db/schema';
import { createT, localeFromAcceptLanguage, type Messages } from './core';
import { en } from './en';
import { pt } from './pt';

export const dictionaries: Record<Locale, Messages> = { en, 'pt-BR': pt };

export async function resolveLocale(userLocale?: Locale | null): Promise<Locale> {
  if (userLocale) return userLocale;
  const h = await headers();
  return localeFromAcceptLanguage(h.get('accept-language'));
}

export async function getI18n(userLocale?: Locale | null) {
  const locale = await resolveLocale(userLocale);
  const messages = dictionaries[locale];
  return { locale, messages, t: createT(messages, locale) };
}
