import { describe, expect, it } from 'vitest';
import { createT, localeFromAcceptLanguage, type MessageKey } from './core';
import { en } from './en';
import { pt } from './pt';

describe('createT', () => {
  const t = createT(en, 'en');
  const tp = createT(pt, 'pt-BR');

  it('fills in variables and leaves unknown ones visible', () => {
    expect(t('notifications.kinds.homework_set', { name: 'Camila', title: 'Diary' })).toBe('Camila set homework: Diary');
    expect(t('notifications.kinds.homework_set', { name: 'Camila' })).toBe('Camila set homework: {title}');
  });

  it('picks the plural form, with zero always plural', () => {
    expect(t('notifications.kinds.cards_imported', { count: 1 })).toBe('1 card imported from a batch');
    expect(t('notifications.kinds.cards_imported', { count: 0 })).toBe('0 cards imported from a batch');
    const { one, other } = pt.notifications.kinds.cards_imported;
    expect(tp('notifications.kinds.cards_imported', { count: 1 })).toBe(one.replace('{count}', '1'));
    expect(tp('notifications.kinds.cards_imported', { count: 0 })).toBe(other.replace('{count}', '0'));
  });

  it("formats numbers the locale's way", () => {
    expect(t('notifications.kinds.cards_imported', { count: 1234 })).toContain('1,234');
    expect(tp('notifications.kinds.cards_imported', { count: 1234 })).toContain('1.234');
  });

  it('shows the key when a message is missing', () => {
    expect(t('nope.missing' as MessageKey)).toBe('nope.missing');
  });
});

it('picks Portuguese only when it is the first browser language', () => {
  expect(localeFromAcceptLanguage('pt-PT,pt;q=0.9,en;q=0.8')).toBe('pt-BR');
  expect(localeFromAcceptLanguage('en-GB,pt;q=0.9')).toBe('en');
  expect(localeFromAcceptLanguage('')).toBe('en');
  expect(localeFromAcceptLanguage(null)).toBe('en');
});
