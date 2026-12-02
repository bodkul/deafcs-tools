// Breakage reports (the popup's "Report breakages", off by default): a feature whose anchor on
// deafcs.net is gone, or whose check throws, is sent to api.csdeaf.com, so a change of the site is
// seen before players write about it. A report says what broke (the feature, the name of its
// selector or the error), the kind of page, the extension's version, the browser and the site's
// language. Nothing about the player: no URL, no Steam IDs, no nicknames. Each thing at most once a
// day from this browser.
import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { storage } from 'wxt/utils/storage';
import { FETCH_TIMEOUT_MS, log, warn } from '@/utils/shared';

const REPORT_URL = 'https://api.csdeaf.com/api/tools/deafcs-tools/reports';
// A missing anchor is reported only if it is still missing this long after it was first missed on
// the same page: the site renders in steps, and a slow page is not a broken one.
const MISSING_AFTER_MS = 15_000;
const DAY_MS = 24 * 60 * 60_000;

// When each report was last sent, by its id: one a day per thing, across the tabs.
const SENT = storage.defineItem<Record<string, number>>('local:reportsSent', { fallback: {} });

export type ReportKind = 'missing' | 'error';

// The kind of deafcs.net page, never its URL.
export function pageType(path = location.pathname) {
  if (/^\/matches\/[^/]+\/?$/.test(path)) return 'match';
  if (path.startsWith('/players/')) return 'player';
  return 'other';
}

// The site's language (Nuxt i18n: <html lang>, else the cookie of the language picked on the site,
// else its default, English): "en", "ru", "zh-Hans".
export function siteLang() {
  const lang = document.documentElement.lang || document.cookie.match(/(?:^|;\s*)i18n_redirected=([^;]*)/)?.[1] || 'en';
  return /^[a-z]{2}(-[A-Za-z]{4})?$/.test(lang) ? lang : 'other';
}

// An error as "TypeError: Cannot read properties of null", without long numbers (an id, should one
// ever be in a message).
export function errorKey(e: unknown) {
  const text = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
  return text.replace(/\d{5,}/g, '#').slice(0, 160);
}

export function createReporter(ctx: ContentScriptContext, isOn: () => boolean) {
  const timers = new Map<string, number>(); // `${feature}:${key}` -> its timer

  async function send(kind: ReportKind, feature: string, key: string) {
    if (!isOn() || !ctx.isValid) return;
    const id = `${kind}:${feature}:${key}`;
    const now = Date.now();
    const sent = await SENT.getValue();
    if (now - (sent[id] ?? 0) < DAY_MS) return;
    // Older than a day: of no use any more.
    const kept = Object.fromEntries(Object.entries(sent).filter(([, at]) => now - at < DAY_MS));
    await SENT.setValue({ ...kept, [id]: now });
    try {
      const res = await fetch(REPORT_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          kind,
          feature,
          key,
          page: pageType(),
          version: browser.runtime.getManifest().version,
          browser: import.meta.env.FIREFOX ? 'firefox' : 'chrome',
          siteLang: siteLang(),
        }),
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      log('breakage reported:', id);
    } catch (e) {
      warn('breakage report failed', (e as Error).message);
    }
  }

  // Called by a feature's check() on a page where `key` (a selector's name) must be: found or not.
  function anchor(feature: string, key: string, found: boolean) {
    const id = `${feature}:${key}`;
    const timer = timers.get(id);
    if (found) {
      if (timer !== undefined) clearTimeout(timer);
      timers.delete(id);
      return;
    }
    if (timer !== undefined) return;
    const path = location.pathname;
    timers.set(
      id,
      ctx.setTimeout(() => {
        timers.delete(id);
        if (location.pathname === path) send('missing', feature, key);
      }, MISSING_AFTER_MS),
    );
  }

  // The feature was turned off: what it missed is no longer expected.
  function forget(feature: string) {
    for (const [id, timer] of timers) {
      if (!id.startsWith(`${feature}:`)) continue;
      clearTimeout(timer);
      timers.delete(id);
    }
  }

  const error = (feature: string, e: unknown) => send('error', feature, errorKey(e));

  return { anchor, forget, error };
}
