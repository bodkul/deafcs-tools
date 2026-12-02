// Shared helpers for the feature modules, created once per content script run.
import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { translate, type StringKey } from '@/utils/i18n';
import { DEFAULTS, loadSettings, type Settings, watchSettings } from '@/utils/settings';
import { error, log } from '@/utils/shared';
import { createReporter } from './report';
import { ensureTailwind, TAILWIND_CSS } from './style';

type SettingsListener = (settings: Settings, changedKeys: string[]) => void;

export interface FeatureOptions {
  check: () => unknown;
  observe?: MutationObserverInit;
  immediate?: boolean;
  onDisable?: () => void;
}

// Same dark theme and amber accent as the popup (entrypoints/popup/style.css). Always dark: the
// site is dark too. Shadow DOM isolates it from site CSS; tailwind.css goes in with it.
const TOAST_LIST = 'tools:flex tools:flex-col tools:items-end tools:gap-8';
const TOAST =
  'tools:flex tools:items-center tools:gap-10 tools:min-w-220 tools:py-11 tools:pr-16 tools:pl-12 tools:rounded-[12px] tools:border tools:border-[rgb(245_165_36/0.35)] tools:bg-[#12151c] tools:text-[#eef1f6] tools:font-ui tools:text-[13px]/[1.4] tools:font-semibold tools:shadow-[0_10px_30px_rgb(0_0_0/0.5),0_0_18px_rgb(245_165_36/0.15)] tools:opacity-0 tools:translate-y-8 tools:transition-[opacity,translate] tools:duration-200 tools:data-show:opacity-100 tools:data-show:translate-y-0';
const TOAST_ICON =
  'tools:flex-none tools:grid tools:place-items-center tools:size-22 tools:rounded-full tools:bg-[#f5a524] tools:text-[#1a1204] tools:text-[12px] tools:font-extrabold';

// "Match Found" dialogs (used by Auto-Ready and Auto Join).
// The site in English or Russian.
const MATCH_FOUND_TEXT = /match found|матч найден/iu;

// Match page: https://deafcs.net/matches/<id>. Other pages (server lists etc.) may have their own
// copy-IP and Join buttons, so match features only run here. Checked on every call:
// the site navigates without reloading, so the URL changes under a running content script.
const MATCH_PAGE_PATH = /^\/matches\/[^/]+\/?$/;

// "Join Server" button on the server bar of the match page (used by Auto Join).
const JOIN_BUTTON_SELECTOR = 'button[data-server-bar-join]';

export function createCommon(ctx: ContentScriptContext) {
  const settings: Settings = { ...DEFAULTS };
  const listeners = new Set<SettingsListener>();
  let loaded = false;

  // False once the extension is reloaded/updated: this script keeps running in the open tab,
  // but browser.* calls throw "Extension context invalidated" and settings no longer arrive.
  // Also false once the background re-injects a newer copy into this tab: the old copy must
  // stand down. ContentScriptContext tracks both.
  const isAlive = () => ctx.isValid;

  // Listeners and timers that features add with ctx.addEventListener / ctx.setInterval /
  // ctx.setTimeout go away with this copy; feature() disconnects its observers here too.
  ctx.onInvalidated(() => log('extension was reloaded or updated, stopping this copy'));

  function notify(changedKeys: string[]) {
    for (const fn of listeners) {
      try {
        fn(settings, changedKeys);
      } catch (e) {
        error(e);
      }
    }
  }

  loadSettings()
    .then((stored) => {
      Object.assign(settings, stored);
      loaded = true;
      notify(Object.keys(settings));
    })
    .catch((e) => error('failed to load settings', e));

  // Changes from the popup and other tabs. Other keys (e.g. Auto Join's "autoJoinLast") are
  // internal state, not watched.
  const unwatch = watchSettings((key, value) => {
    if (!isAlive()) return;
    settings[key] = value;
    if (loaded) notify([key]);
  });
  ctx.onInvalidated(unwatch);

  // Called once settings are loaded and again on every change.
  function onSettings(fn: SettingsListener) {
    listeners.add(fn);
    if (!loaded) return;
    try {
      fn(settings, Object.keys(settings));
    } catch (e) {
      error(e);
    }
  }

  const t = (key: StringKey, vars?: Record<string, string | number>) => translate(settings.lang, key, vars);

  // Breakage reports, while "Report breakages" is on (report.ts).
  const reporter = createReporter(ctx, () => settings.enabled && settings.reportBreakage);
  const { anchor } = reporter;

  // One container for all toasts, so toasts fired together stack instead of overlapping.
  let toastHost: HTMLDivElement | null = null;

  function toastList(): Element {
    if (toastHost?.isConnected) return toastHost.shadowRoot!.lastElementChild!;
    // In the document too: the variables of Tailwind's shadows and translations are registered
    // (@property) only from there.
    ensureTailwind();
    toastHost = document.createElement('div');
    toastHost.style.cssText =
      'position:fixed;inset:auto 24px 24px auto;margin:0;padding:0;border:0;' +
      'background:transparent;overflow:visible;z-index:2147483647;pointer-events:none';

    const root = toastHost.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = `:host { all: initial; } ${TAILWIND_CSS}`;
    const list = document.createElement('div');
    list.className = TOAST_LIST;
    root.append(style, list);

    document.documentElement.appendChild(toastHost);
    // Top layer renders above everything regardless of the site's z-index/transform/overflow.
    if (toastHost.showPopover) {
      toastHost.popover = 'manual';
      toastHost.showPopover();
    }
    return list;
  }

  function toast(text: string, ms = 2500) {
    const list = toastList();
    const host = toastHost!;
    const el = document.createElement('div');
    el.className = TOAST;
    const icon = document.createElement('span');
    icon.className = TOAST_ICON;
    icon.textContent = '✓';
    const label = document.createElement('span');
    label.textContent = text;
    el.append(icon, label);
    list.appendChild(el);

    el.getBoundingClientRect(); // force layout so the fade-in transition runs
    el.dataset.show = '';

    setTimeout(() => {
      delete el.dataset.show;
      setTimeout(() => {
        el.remove();
        if (!list.childElementCount) {
          host.remove();
          if (toastHost === host) toastHost = null;
        }
      }, 200);
    }, ms);
  }

  const randomDelay = (min: number, max: number) =>
    new Promise((r) => setTimeout(r, min + Math.random() * (max - min)));

  function isVisible(el: Element | null | undefined): boolean {
    return !!(el?.isConnected && el.getClientRects().length);
  }

  // Runs a feature check, logging failures instead of leaving unhandled rejections.
  function runCheck(callback: () => unknown) {
    Promise.resolve()
      .then(callback)
      .catch((e) => error(e));
  }

  // Coalesces bursts of DOM mutations into a single callback. setTimeout, not
  // requestAnimationFrame: rAF never fires in a hidden tab (another tab active, or the
  // window covered by the game), which is exactly when Match Found tends to show up.
  // immediate: run on every mutation instead, for checks that can't wait for a throttled timer.
  function observeDom(
    callback: () => unknown,
    options: MutationObserverInit = { childList: true, subtree: true },
    { immediate = false } = {},
  ) {
    let scheduled = false;
    const observer = new MutationObserver(() => {
      // Reading ctx.isValid is what notices a reload (Firefox, or Chrome without a new copy)
      // and invalidates the context, which disconnects this observer through feature().
      if (!isAlive()) return observer.disconnect();
      if (immediate) return runCheck(callback);
      if (scheduled) return;
      scheduled = true;
      ctx.setTimeout(() => {
        scheduled = false;
        runCheck(callback);
      }, 50);
    });
    observer.observe(document.documentElement, options);
    return observer;
  }

  // Turns a feature on and off with its boolean setting `key` (and the power button, `enabled`): while on, check() runs right away
  // and then on DOM changes (observe/immediate are passed to observeDom). onDisable undoes what
  // the feature left on the page. Returns isOn(), for async work that must stop if the feature
  // was turned off in the meantime.
  function feature(
    key: SettingKeyOf<boolean>,
    name: string,
    { check, observe, immediate = false, onDisable }: FeatureOptions,
  ) {
    let observer: MutationObserver | null = null;
    // A check that throws is reported (and logged by runCheck).
    const reported = () =>
      Promise.resolve()
        .then(check)
        .catch((e) => {
          reporter.error(name, e);
          throw e;
        });
    // Invalid: stops without onDisable, so what is on the page stays for the new copy to take over.
    ctx.onInvalidated(() => {
      observer?.disconnect();
      observer = null;
    });
    onSettings((settings) => {
      if (!isAlive()) return;
      const on = settings.enabled && settings[key];
      if (on && !observer) {
        observer = observeDom(reported, observe, { immediate });
        runCheck(reported);
        log(`${name}: enabled`);
      } else if (!on && observer) {
        observer.disconnect();
        observer = null;
        reporter.forget(name);
        onDisable?.();
        log(`${name}: disabled`);
      }
    });
    return () => observer !== null;
  }

  // "Match Found" dialogs currently in the DOM.
  function matchFoundDialogs() {
    return [...document.querySelectorAll('[role="alertdialog"]')].filter((d) =>
      MATCH_FOUND_TEXT.test(d.textContent ?? ''),
    );
  }

  const isMatchPage = () => MATCH_PAGE_PATH.test(location.pathname);

  // null outside match pages.
  const joinButton = () => (isMatchPage() ? document.querySelector<HTMLButtonElement>(JOIN_BUTTON_SELECTOR) : null);

  return {
    ctx,
    t,
    isAlive,
    onSettings,
    toast,
    randomDelay,
    isVisible,
    feature,
    anchor,
    matchFoundDialogs,
    isMatchPage,
    joinButton,
  };
}

type SettingKeyOf<T> = { [K in keyof Settings]: Settings[K] extends T ? K : never }[keyof Settings];

export type Common = ReturnType<typeof createCommon>;
