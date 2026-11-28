import { log, warn } from '@/utils/shared';
import type { Common } from './common';

// Watch in the sidebar (every deafcs.net page): next to the site's red badge (live matches), a
// purple one with the number of players streaming on Twitch now, the "Live now" cards of
// https://deafcs.net/watch. From the endpoint that page asks, every minute as it does.
// Fixture: fixtures/sidebar.html.

// Public: { mains, official, streams }, each stream with its Twitch channel. Allowed by
// host_permissions (*.deafcs.net); the site's own API, nothing about the user is sent.
const LIVE_URL = 'https://api.deafcs.net/twitch/live';
const REFRESH_MS = 60_000;
const WATCH_LINK = 'a[data-nav-key="watch"]';

const MARK = 'data-deafcs-streams';
const STYLE_ID = 'deafcs-watch-streams';

// The site's sidebar badge (18px, 3px corners, 11px bold figures), in Twitch purple: the color of
// the site's "Watch on Twitch" buttons.
const CSS = `
  [${MARK}] {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    gap: 4px;
    height: 18px;
    min-width: 18px;
    padding: 0 5px;
    border: 1px solid rgb(145 70 255 / 0.5);
    border-radius: 3px;
    background: rgb(145 70 255 / 0.15);
    color: #bf94ff;
    font-size: 11px;
    font-weight: 700;
    line-height: 1;
    font-variant-numeric: tabular-nums;
  }
  [${MARK}] > i { width: 5px; height: 5px; border-radius: 9999px; background: currentColor; }
`;

interface LiveStream {
  channel?: string | null;
  link?: string | null;
}

// Streams the Watch page shows: the official channel, the matches' main streams and the players'
// streams, each channel once.
function countStreams(data: { official?: LiveStream | null; mains?: LiveStream[]; streams?: LiveStream[] }) {
  const channels = new Set<string>();
  for (const s of [data.official, ...(data.mains ?? []), ...(data.streams ?? [])]) {
    const channel = s?.channel || s?.link?.match(/twitch\.tv\/([\w-]+)/i)?.[1];
    if (channel) channels.add(channel.toLowerCase());
  }
  return channels.size;
}

function ensureStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS;
  (document.head || document.documentElement).appendChild(style);
}

function restore() {
  document.getElementById(STYLE_ID)?.remove();
  for (const el of document.querySelectorAll(`[${MARK}]`)) el.remove();
}

export function watchStreams({ feature, t, isAlive }: Common) {
  let count: number | null = null; // null: not loaded, or the last request failed
  let loadedAt = 0;
  let timer: ReturnType<typeof setInterval> | null = null;

  async function load() {
    // Not while the tab is in the background: it catches up when it comes back.
    if (document.visibilityState === 'hidden' || !isAlive() || !isOn()) return;
    loadedAt = Date.now();
    try {
      const res = await fetch(LIVE_URL);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      count = countStreams(await res.json());
    } catch (e) {
      warn('watch streams: request failed', (e as Error).message);
      count = null;
    }
    if (isOn()) check();
  }

  function onVisible() {
    if (document.visibilityState === 'visible' && Date.now() - loadedAt > REFRESH_MS / 2) load();
  }

  function check() {
    if (!timer) {
      timer = setInterval(load, REFRESH_MS);
      document.addEventListener('visibilitychange', onVisible);
      load();
    }
    const link = document.querySelector(WATCH_LINK);
    let badge = document.querySelector<HTMLElement>(`[${MARK}]`);
    if (!link || !count) return badge?.remove();
    ensureStyle();
    if (badge?.parentElement !== link) {
      badge?.remove();
      badge = document.createElement('span');
      badge.setAttribute(MARK, '');
      badge.setAttribute('aria-hidden', 'true');
      link.appendChild(badge);
    }
    const text = String(count);
    if (badge.textContent !== text) badge.replaceChildren(document.createElement('i'), text);
    const title = t('watchStreamsTitle', { count }); // the language may change
    if (badge.title !== title) badge.title = title;
  }

  const isOn = feature('watchStreams', 'watch-streams', {
    check,
    onDisable: () => {
      if (timer) clearInterval(timer);
      timer = null;
      document.removeEventListener('visibilitychange', onVisible);
      count = null;
      restore();
    },
  });
  log('watch-streams loaded');
}
