import { log } from '@/utils/shared';
import type { Common } from './common';
import { ensureStyle, ensureTailwind } from './style';

// Play in the sidebar (every deafcs.net page): a badge per matchmaking mode with the number of
// players queued in it, in the mode's color, instead of the site's single amber total. The numbers
// come from the site's own store, read by queue-hook.js in the page's MAIN world
// ("deafcs:queue-stats"); nothing is fetched or sent. Only modes with someone queued get a badge.
// Fixture: fixtures/sidebar.html.

const PLAY_LINK = 'a[data-nav-key="play"]';
const MARK = 'data-deafcs-queue'; // our badges (value: the queue key)
const LINK_MARK = 'data-deafcs-queues'; // on the Play link while our badges are there
const STYLE_ID = 'deafcs-queue-badges';

// Queue keys of the site's store, in the order of its mode tiles, named as the tiles are; colors:
// the tiles' --mode-rgb (fixtures/play-matchmaking.html). The site's 5v5 tile "Competitive" is the
// Captain Pick queue; the plain Competitive queue has no tile now and would look the same.
const MODES = [
  { key: 'CompetitivePro', label: 'PRO', name: 'DEAFCS Pro', rgb: '239 68 68' },
  { key: 'CompetitiveCaptainPick', label: '5v5', name: 'Competitive', rgb: '249 158 47' },
  { key: 'Competitive', label: '5v5', name: 'Competitive', rgb: '249 158 47' },
  { key: 'Wingman', label: '2v2', name: 'Wingman', rgb: '217 70 239' },
  { key: 'Duel', label: '1v1', name: 'Duel', rgb: '34 211 238' },
] as const;

// The site's sidebar badge (18px, 3px corners, 11px bold figures), in the mode's color (--q).
const BADGE =
  'tools:inline-flex tools:shrink-0 tools:items-center tools:justify-center tools:gap-3 tools:h-18 tools:min-w-18 tools:px-4 tools:border tools:border-[rgb(var(--q)/0.45)] tools:rounded-[3px] tools:bg-[rgb(var(--q)/0.14)] tools:text-[rgb(var(--q))] tools:text-[11px] tools:leading-none tools:font-bold tools:tabular-nums';
const BADGE_LABEL = 'tools:text-[9px] tools:font-bold tools:opacity-75 tools:tracking-[0.02em]';

// The site's own total badge on Play is hidden while ours are shown.
const CSS = `a[${LINK_MARK}] > span[aria-hidden="true"]:not([${MARK}]) { display: none !important; }`;

type Counts = Record<string, number>;

function restore() {
  document.getElementById(STYLE_ID)?.remove();
  for (const el of document.querySelectorAll(`[${MARK}]`)) el.remove();
  for (const el of document.querySelectorAll(`[${LINK_MARK}]`)) el.removeAttribute(LINK_MARK);
}

function parse(detail: unknown): Counts | null {
  try {
    const data = JSON.parse(String(detail));
    return data && typeof data === 'object' ? (data as Counts) : null;
  } catch {
    return null;
  }
}

export function queueBadges({ ctx, feature, anchor, t }: Common) {
  let counts: Counts | null = null; // null: no data from the site (yet)
  let listening = false;

  function onStats(e: Event) {
    counts = parse((e as CustomEvent).detail);
    if (isOn()) check();
  }

  function start() {
    if (listening) return;
    listening = true;
    ctx.addEventListener(document, 'deafcs:queue-stats', onStats);
    document.dispatchEvent(new CustomEvent('deafcs:queue-start'));
  }

  function check() {
    start();
    const link = document.querySelector(PLAY_LINK);
    // Play is in the menu on every page, and the site's store has the numbers on every page.
    anchor('queue-badges', 'play-link', !!link);
    anchor('queue-badges', 'queue-store', counts !== null);
    const shown = counts ? MODES.filter((m) => (counts![m.key] ?? 0) > 0) : [];
    // No data: leave the site's own badge alone.
    if (!link || !counts) {
      for (const el of document.querySelectorAll(`[${MARK}]`)) el.remove();
      document.querySelector(`[${LINK_MARK}]`)?.removeAttribute(LINK_MARK);
      return;
    }
    ensureStyle(STYLE_ID, CSS);
    ensureTailwind();
    if (!link.hasAttribute(LINK_MARK)) link.setAttribute(LINK_MARK, '');
    for (const el of document.querySelectorAll(`[${MARK}]`)) {
      if (el.parentElement !== link || !shown.some((m) => m.key === el.getAttribute(MARK))) el.remove();
    }
    const badges = shown.map((mode) => {
      let badge = link.querySelector<HTMLElement>(`[${MARK}="${mode.key}"]`);
      if (!badge) {
        badge = document.createElement('span');
        badge.setAttribute(MARK, mode.key);
        badge.setAttribute('aria-hidden', 'true');
        badge.className = BADGE;
        badge.style.setProperty('--q', mode.rgb);
      }
      return badge;
    });
    // At the end of the link, in the modes' order; moved only when that's not already the case.
    const current = [...link.children].filter((el) => el.hasAttribute(MARK));
    const tail = [...link.children].slice(-badges.length);
    if (current.length !== badges.length || badges.some((b, i) => tail[i] !== b)) link.append(...badges);

    shown.forEach((mode, i) => {
      const badge = badges[i]!;
      const count = counts![mode.key]!;
      const text = String(count);
      if (badge.lastChild?.textContent !== text || badge.firstElementChild?.textContent !== mode.label) {
        const label = document.createElement('b');
        label.className = BADGE_LABEL;
        label.textContent = mode.label;
        badge.replaceChildren(label, text);
      }
      const title = t('queueBadgesTitle', { count, mode: mode.name }); // the language may change
      if (badge.title !== title) badge.title = title;
    });
  }

  const isOn = feature('queueBadges', 'queue-badges', {
    check,
    onDisable: () => {
      if (listening) {
        document.removeEventListener('deafcs:queue-stats', onStats);
        document.dispatchEvent(new CustomEvent('deafcs:queue-stop'));
      }
      listening = false;
      counts = null;
      restore();
    },
  });
  log('queue-badges loaded');
}
