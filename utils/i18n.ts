import { en } from './locales/en';
import { es } from './locales/es';
import { pt } from './locales/pt';
import { ru } from './locales/ru';
import { uk } from './locales/uk';

// Texts of the popup and of the content scripts on deafcs.net: the language is the one picked in
// the popup (settings "lang"), not the browser's, so browser.i18n can't do it. Strings live in
// ./locales; English is the source. `{{name}}` is replaced by vars.name. Plurals: the caller
// passes `count`, and the key gets the suffix of its Intl plural category: _one / _other in
// English, _one / _few / _many / _other in Russian and Ukrainian, _one / _many / _other in
// Spanish and Portuguese (i18next's convention, which the locale files were written for).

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

const MESSAGES: Record<Lang, Record<string, string>> = { en, ru, uk, es, pt };
const plurals = new Map<Lang, Intl.PluralRules>();

const isLang = (lang: string): lang is Lang => (LANGS as readonly string[]).includes(lang);

// "auto" (the default) follows the browser UI language.
export function resolveLang(lang: string): Lang {
  if (isLang(lang)) return lang;
  const ui = (navigator.language || '').toLowerCase().slice(0, 2);
  return isLang(ui) ? ui : 'en';
}

// The key with the suffix of count's plural category in lang, else with _other; undefined when
// lang has neither (not a plural key).
function plural(lang: Lang, key: string, count: number): string | undefined {
  let rules = plurals.get(lang);
  if (!rules) {
    rules = new Intl.PluralRules(lang);
    plurals.set(lang, rules);
  }
  const messages = MESSAGES[lang];
  return messages[`${key}_${rules.select(count)}`] ?? messages[`${key}_other`];
}

/** A text in the picked language (English where it lacks the key); pass `count` for plural keys. */
export function translate(lang: string, key: StringKey, vars: Record<string, string | number> = {}): string {
  const lng = resolveLang(lang);
  const count = vars.count;
  const text =
    (typeof count === 'number' && (plural(lng, key, count) ?? plural('en', key, count))) ||
    (MESSAGES[lng][key] ?? MESSAGES.en[key] ?? key);
  // Texts go into textContent and attributes, never into innerHTML: no escaping.
  return text.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}
