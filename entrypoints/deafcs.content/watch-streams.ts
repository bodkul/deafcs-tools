import { FETCH_TIMEOUT_MS, log, warn } from '@/utils/shared';
import type { Common } from './common';
import { ensureTailwind } from './style';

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

// The site's sidebar badge (18px, 3px corners, 11px bold figures), in Twitch purple: the color of
// the site's "Watch on Twitch" buttons. A dot, then the number.
const BADGE =
  'tools:inline-flex tools:shrink-0 tools:items-center tools:justify-center tools:gap-4 tools:h-18 tools:min-w-18 tools:px-5 tools:border tools:border-[rgb(145_70_255/0.5)] tools:rounded-[3px] tools:bg-[rgb(145_70_255/0.15)] tools:text-[#bf94ff] tools:text-[11px] tools:leading-none tools:font-bold tools:tabular-nums';
const DOT = 'tools:size-5 tools:rounded-full tools:bg-current';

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

function restore() {
  for (const el of document.querySelectorAll(`[${MARK}]`)) el.remove();
}

export function watchStreams({ ctx, feature, anchor, t, isAlive }: Common) {
  let count: number | null = null; // null: not loaded, or the last request failed
  let loadedAt = 0;
  let timer: number | null = null;

  async function load() {
    // Not while the tab is in the background: it catches up when it comes back.
    if (document.visibilityState === 'hidden' || !isAlive() || !isOn()) return;
    loadedAt = Date.now();
    try {
      const res = await fetch(LIVE_URL, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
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
      timer = ctx.setInterval(load, REFRESH_MS);
      ctx.addEventListener(document, 'visibilitychange', onVisible);
      load();
    }
    const link = document.querySelector(WATCH_LINK);
    anchor('watch-streams', 'watch-link', !!link); // in the menu on every page
    let badge = document.querySelector<HTMLElement>(`[${MARK}]`);
    if (!link || !count) return badge?.remove();
    ensureTailwind();
    if (badge?.parentElement !== link) {
      badge?.remove();
      badge = document.createElement('span');
      badge.setAttribute(MARK, '');
      badge.className = BADGE;
      badge.setAttribute('aria-hidden', 'true');
      link.appendChild(badge);
    }
    const text = String(count);
    if (badge.textContent !== text) {
      const dot = document.createElement('i');
      dot.className = DOT;
      badge.replaceChildren(dot, text);
    }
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
