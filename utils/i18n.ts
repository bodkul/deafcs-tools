import i18next from 'i18next';
import { en } from './locales/en';
import { es } from './locales/es';
import { pt } from './locales/pt';
import { ru } from './locales/ru';
import { uk } from './locales/uk';

// Texts of the popup and of the content scripts on deafcs.net, with i18next: the language is the
// one picked in the popup (settings "lang"), not the browser's, so browser.i18n can't do it.
// Strings live in ./locales; English is the source. Plurals use i18next's suffixes (Intl plural
// rules) and the caller passes `count`: _one / _other in English, _one / _few / _many / _other in
// Russian and Ukrainian, _one / _many / _other in Spanish and Portuguese.

/** An English plural key (`x_one`) becomes a language's forms; `x_other` stays as it is. */
type PluralForms<K extends string, F extends string> = K extends `${infer Base}_one` ? `${Base}_${F}` : K;
type Localized<F extends string> = { [K in keyof typeof en as PluralForms<K & string, F>]: string };

/** Russian, Ukrainian: every English key, plurals one / few / many / other. */
export type SlavicMessages = Localized<'one' | 'few' | 'many'>;
/** Spanish, Portuguese: every English key, plurals one / many (millions) / other. */
export type RomanceMessages = Localized<'one' | 'many'>;

/** A key as callers use it: plural keys without their suffix. */
export type StringKey = keyof typeof en extends infer K
  ? K extends `${infer Base}_${'one' | 'other'}`
    ? Base
    : K & string
  : never;

export const LANGS = ['en', 'ru', 'uk', 'es', 'pt'] as const;
export type Lang = (typeof LANGS)[number];

const i18n = i18next.createInstance();
void i18n.init({
  resources: {
    en: { translation: en },
    ru: { translation: ru },
    uk: { translation: uk },
    es: { translation: es },
    pt: { translation: pt },
  },
  lng: 'en',
  fallbackLng: 'en',
  supportedLngs: [...LANGS],
  initAsync: false, // resources are bundled: ready before the first t()
  keySeparator: false,
  nsSeparator: false,
  // Texts go into textContent and attributes, never into innerHTML.
  interpolation: { escapeValue: false },
});

// "auto" (the default) follows the browser UI language.
export function resolveLang(lang: string): Lang {
  if ((LANGS as readonly string[]).includes(lang)) return lang as Lang;
  const ui = (navigator.language || '').toLowerCase().slice(0, 2);
  return (LANGS as readonly string[]).includes(ui) ? (ui as Lang) : 'en';
}

/** A text in the picked language; pass `count` for plural keys. */
export function translate(lang: string, key: StringKey, vars: Record<string, string | number> = {}): string {
  return i18n.getFixedT(resolveLang(lang))(key, vars) as string;
}
