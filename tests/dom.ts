// Runs a content script feature on a made-up page in happy-dom, with WXT's fake browser.* for the
// settings. The pages hold only what the feature's selectors need, and made-up players: never
// paste a saved deafcs.net page here (fixtures/ is local only, it has real player data).
import { vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { ContentScriptContext } from 'wxt/utils/content-script-context';
import { type Common, createCommon } from '@/entrypoints/deafcs.content/common';
import type { Settings } from '@/utils/settings';

// Storage promises, MutationObserver callbacks, then the 50 ms timer that coalesces mutations.
export const settle = () => new Promise((r) => setTimeout(r, 80));

let ctx: ContentScriptContext | null = null;

/** Puts html on the page at path, starts the feature and waits for its first checks. */
export async function mount(
  path: string,
  html: string,
  start: (common: Common) => void,
  settings: Partial<Settings> = {},
) {
  ctx?.notifyInvalidated(); // the previous test's feature stops, its listeners go
  fakeBrowser.reset();
  vi.spyOn(console, 'log').mockImplementation(() => {});
  history.replaceState(null, '', path);
  document.head.innerHTML = '';
  document.body.innerHTML = html;
  await browser.storage.local.set(settings);
  ctx = new ContentScriptContext('test');
  const common = createCommon(ctx);
  start(common);
  await settle();
  return common;
}

/** Turns settings on or off as the popup does, and waits for the features to follow. */
export async function setSettings(settings: Partial<Settings>) {
  await browser.storage.local.set(settings);
  await settle();
}

/** Goes to path the way the site does (no reload), and waits for a DOM change to be checked. */
export async function navigate(path: string) {
  history.pushState(null, '', path);
  document.body.append(document.createElement('div'));
  await settle();
}

export const $ = <E extends Element = HTMLElement>(selector: string) => document.querySelector<E>(selector);
export const $$ = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
