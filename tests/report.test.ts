// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { ContentScriptContext } from 'wxt/utils/content-script-context';
import { createCommon } from '@/entrypoints/deafcs.content/common';
import { createReporter, errorKey, pageType, siteLang } from '@/entrypoints/deafcs.content/report';

const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response(null, { status: 204 }));
const sent = () => fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init!.body)));

beforeEach(() => {
  fakeBrowser.reset();
  fetchMock.mockClear();
  vi.stubGlobal('fetch', fetchMock);
  vi.spyOn(browser.runtime, 'getManifest').mockReturnValue({ version: '1.6.0' } as never);
  vi.spyOn(console, 'log').mockImplementation(() => {});
  history.replaceState(null, '', '/matches/abc');
  document.documentElement.lang = '';
  // biome-ignore lint/suspicious/noDocumentCookie: the site keeps its language in this cookie
  document.cookie = 'i18n_redirected=; max-age=0';
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('what a report says', () => {
  it("names the site's language: <html lang>, else the site's cookie, else English", () => {
    expect(siteLang()).toBe('en');
    // biome-ignore lint/suspicious/noDocumentCookie: the site keeps its language in this cookie
    document.cookie = 'i18n_redirected=ru';
    expect(siteLang()).toBe('ru');
    document.documentElement.lang = 'zh-Hans';
    expect(siteLang()).toBe('zh-Hans');
    document.documentElement.lang = '<b>';
    expect(siteLang()).toBe('other');
  });

  it('names the kind of page, never its URL', () => {
    expect(pageType('/matches/1-abc')).toBe('match');
    expect(pageType('/players/76561190000000001')).toBe('player');
    expect(pageType('/play')).toBe('other');
  });

  it('keeps errors short and without long numbers', () => {
    expect(errorKey(new TypeError('no player 76561190000000001'))).toBe('TypeError: no player #');
    expect(errorKey('x'.repeat(500))).toHaveLength(160);
  });
});

describe('a missing anchor', () => {
  async function start(reportBreakage = true) {
    await browser.storage.local.set({ reportBreakage });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    return createReporter(new ContentScriptContext('test'), () => reportBreakage);
  }

  it('is reported when still missing 15 s later on the same page, once a day', async () => {
    const reporter = await start();
    reporter.anchor('match-stats', 'header-facts', false);
    await vi.advanceTimersByTimeAsync(14_000);
    expect(fetchMock).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(sent()).toEqual([
      {
        kind: 'missing',
        feature: 'match-stats',
        key: 'header-facts',
        page: 'match',
        version: '1.6.0',
        browser: import.meta.env.FIREFOX ? 'firefox' : 'chrome',
        siteLang: 'en',
      },
    ]);

    reporter.anchor('match-stats', 'header-facts', false);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(fetchMock).toHaveBeenCalledTimes(1); // already sent today
  });

  it('is not reported once found, after leaving the page, or with reports off', async () => {
    const reporter = await start();
    reporter.anchor('match-stats', 'header-facts', false);
    reporter.anchor('match-stats', 'header-facts', true);
    reporter.anchor('bo1-header', 'header-box', false);
    history.replaceState(null, '', '/players/1');
    reporter.anchor('queue-badges', 'play-link', false);
    reporter.forget('queue-badges');
    await vi.advanceTimersByTimeAsync(20_000);
    expect(fetchMock).not.toHaveBeenCalled();

    const off = await start(false);
    off.anchor('watch-streams', 'watch-link', false);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('a check that throws', () => {
  it("is reported with the feature's name while reports are on", async () => {
    await browser.storage.local.set({ reportBreakage: true });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const common = createCommon(new ContentScriptContext('test'));
    common.feature('queueDots', 'queue-dots', {
      check: () => {
        throw new TypeError('boom');
      },
    });
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(sent()[0]).toMatchObject({ kind: 'error', feature: 'queue-dots', key: 'TypeError: boom' });
  });
});
