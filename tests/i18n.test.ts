import { afterEach, describe, expect, it, vi } from 'vitest';
import { LANGS, resolveLang, translate } from '@/utils/i18n';
import { en } from '@/utils/locales/en';
import { es } from '@/utils/locales/es';
import { pt } from '@/utils/locales/pt';
import { ru } from '@/utils/locales/ru';
import { uk } from '@/utils/locales/uk';

const LOCALES: Record<string, Record<string, string>> = { en, ru, uk, es, pt };

afterEach(() => vi.unstubAllGlobals());

describe('translate', () => {
  it('fills {{vars}}', () => {
    expect(translate('en', 'stateCount', { on: 2, total: 5 })).toBe('2 of 5 on');
  });

  it('leaves unknown {{vars}} in place', () => {
    expect(translate('en', 'stateCount', { on: 1 })).toBe('1 of {{total}} on');
  });

  it('picks English plural forms', () => {
    expect(translate('en', 'statsMatches', { count: 1 })).toBe('1 match');
    expect(translate('en', 'statsMatches', { count: 0 })).toBe('0 matches');
    expect(translate('en', 'statsMatches', { count: 21 })).toBe('21 matches');
  });

  it('picks Russian and Ukrainian one / few / many', () => {
    expect(translate('ru', 'statsMatches', { count: 1 })).toBe('1 матч');
    expect(translate('ru', 'statsMatches', { count: 3 })).toBe('3 матча');
    expect(translate('ru', 'statsMatches', { count: 5 })).toBe('5 матчей');
    expect(translate('ru', 'statsMatches', { count: 11 })).toBe('11 матчей');
    expect(translate('ru', 'statsMatches', { count: 21 })).toBe('21 матч');
    expect(translate('ru', 'statsMatches', { count: 22 })).toBe('22 матча');
    expect(translate('uk', 'statsMatches', { count: 1 })).toBe(uk.statsMatches_one.replace('{{count}}', '1'));
    expect(translate('uk', 'statsMatches', { count: 5 })).toBe(uk.statsMatches_many.replace('{{count}}', '5'));
  });

  it("uses Spanish and Portuguese 'many' for millions", () => {
    expect(translate('es', 'statsMatches', { count: 1 })).toBe('1 partida');
    expect(translate('es', 'statsMatches', { count: 2 })).toBe('2 partidas');
    expect(translate('pt', 'statsMatches', { count: 1_000_000 })).toBe(
      pt.statsMatches_many.replace('{{count}}', '1000000'),
    );
  });

  it('follows the browser language for "auto", English when it is not supported', () => {
    vi.stubGlobal('navigator', { language: 'ru-RU' });
    expect(resolveLang('auto')).toBe('ru');
    expect(translate('auto', 'statsMatches', { count: 5 })).toBe('5 матчей');
    vi.stubGlobal('navigator', { language: 'de-DE' });
    expect(resolveLang('auto')).toBe('en');
  });
});

// Every language has every English key, and each plural key in every form its plural rules give
// whole numbers: a missing form would show English on the page.
describe('locales', () => {
  const plain = Object.keys(en).filter((k) => !/_(one|other)$/.test(k));
  const plurals = [
    ...new Set(
      Object.keys(en)
        .filter((k) => k.endsWith('_other'))
        .map((k) => k.slice(0, -'_other'.length)),
    ),
  ];
  const COUNTS = [0, 1, 2, 3, 5, 11, 21, 22, 101, 1_000_000];

  for (const lang of LANGS) {
    it(`${lang} has every key`, () => {
      const messages = LOCALES[lang]!;
      const rules = new Intl.PluralRules(lang);
      const missing = plain.filter((k) => typeof messages[k] !== 'string');
      for (const key of plurals) {
        for (const form of new Set(['other', ...COUNTS.map((n) => rules.select(n))])) {
          if (typeof messages[`${key}_${form}`] !== 'string') missing.push(`${key}_${form}`);
        }
      }
      expect(missing).toEqual([]);
    });
  }
});
