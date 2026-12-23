import type { Locale } from '@/db/schema';
import type { en } from './en';

export type Plural = { one: string; other: string };
type Widen<T> = {
  [K in keyof T]: T[K] extends string ? string : T[K] extends Plural ? Plural : Widen<T[K]>;
};
/** Every language file must have exactly this shape (checked by the compiler and _tools/check-locales.ts). */
export type Messages = Widen<typeof en>;

type Paths<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string | Plural ? `${P}${K}` : Paths<T[K], `${P}${K}.`>;
}[keyof T & string];
export type MessageKey = Paths<Messages>;
export type Vars = Record<string, string | number>;
export type T = (key: MessageKey, vars?: Vars) => string;

export const LOCALES: Locale[] = ['en', 'pt-BR'];

export function createT(messages: Messages, locale: Locale): T {
  const plural = new Intl.PluralRules(locale);
  const numberFormat = new Intl.NumberFormat(locale);
  return (key, vars) => {
    let node: unknown = messages;
    for (const part of key.split('.')) node = (node as Record<string, unknown>)?.[part];
    let template: string;
    if (typeof node === 'string') template = node;
    else if (node && typeof node === 'object' && 'other' in node) {
      const count = Number(vars?.count ?? 0);
      // Zero always takes the plural (CLDR makes 0 singular in Portuguese: "0 rascunho").
      const form = count !== 0 && plural.select(count) === 'one' ? 'one' : 'other';
      template = (node as Plural)[form];
    } else template = key;
    if (!vars) return template;
    return template.replace(/\{(\w+)\}/g, (_, name: string) => {
      const v = vars[name];
      if (v === undefined) return `{${name}}`;
      return typeof v === 'number' ? numberFormat.format(v) : v;
    });
  };
}

/** Browser language decides until the person picks one: Portuguese if it starts with pt, else English. */
export function localeFromAcceptLanguage(header: string | null | undefined): Locale {
  const first = header?.split(',')[0]?.trim().toLowerCase() ?? '';
  return first.startsWith('pt') ? 'pt-BR' : 'en';
}
