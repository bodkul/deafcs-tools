// Runs in the page's MAIN world: the queue numbers live in the site's own matchmaking store
// (Pinia), which the isolated content script can't see. The site fills it from its websocket
// ("matchmaking:region-stats") on every page: regionStats[region][queue] = [{ index, size }],
// one entry per queued group, queue = "Competitive", "CompetitivePro", "CompetitiveCaptainPick",
// "Wingman" or "Duel".
//
// Between "deafcs:queue-start" and "deafcs:queue-stop" it reports, as soon as they change,
// "deafcs:queue-stats" (detail: a JSON string, { [queue]: players }), or "null" while the store
// isn't there. Counted like the site's mode tiles: in the player's preferred regions (all regions
// when none are set), a group queued in several regions counted once. Nothing leaves the page.
export default defineUnlistedScript(() => {
  const w = window as Window & { __deafcsQueueHook?: boolean };
  if (w.__deafcsQueueHook) return; // already installed (the content script may be injected again)
  w.__deafcsQueueHook = true;

  // Changes come at once through the stores' $subscribe; the poll only finds the stores (they may
  // appear after the hook, or be recreated) and backs the subscription up.
  const POLL_MS = 3000;

  type Group = { index?: unknown; size?: unknown };
  type RegionStats = Record<string, Record<string, Group[] | undefined> | undefined>;
  type Store = Record<string, unknown> & {
    $subscribe?: (cb: () => void, options?: { detached?: boolean; flush?: 'sync' | 'pre' | 'post' }) => () => void;
  };

  let timer: ReturnType<typeof setInterval> | null = null;
  let last: string | undefined;
  const subscribed = new Map<Store, () => void>(); // store -> unsubscribe

  // Subscribes to the stores that hold the numbers or the preferred regions.
  function subscribe() {
    for (const store of stores()) {
      if (subscribed.has(store) || typeof store.$subscribe !== 'function') continue;
      if (!('regionStats' in store) && !('preferredRegions' in store)) continue;
      try {
        subscribed.set(
          store,
          store.$subscribe(() => report(), { detached: true, flush: 'sync' }),
        );
      } catch {
        // Not a Pinia store after all: the poll still covers it.
      }
    }
  }

  function unsubscribeAll() {
    for (const off of subscribed.values()) {
      try {
        off();
      } catch {
        // already gone
      }
    }
    subscribed.clear();
  }

  function stores(): Store[] {
    // Nuxt's Vue app on its root element, and Pinia's stores by id (_s) on the app.
    type Pinia = { _s?: Map<string, Store> };
    type Root = Element & { __vue_app__?: { config?: { globalProperties?: { $pinia?: Pinia } } } };
    const el = document.querySelector<Root>('#__nuxt');
    const map = el?.__vue_app__?.config?.globalProperties?.$pinia?._s;
    return map ? [...map.values()] : [];
  }

  function regionValues(list: unknown): string[] {
    if (!Array.isArray(list)) return [];
    return list
      .map((r) => (typeof r === 'string' ? r : (r as { value?: unknown } | null)?.value))
      .filter((r): r is string => typeof r === 'string' && r.length > 0);
  }

  function read(): Record<string, number> | null {
    const all = stores();
    const stats = all.find((s) => s.regionStats && typeof s.regionStats === 'object')?.regionStats as
      | RegionStats
      | undefined;
    if (!stats) return null;
    const preferred = regionValues(all.find((s) => Array.isArray(s.preferredRegions))?.preferredRegions);
    const regions = preferred.length ? preferred : Object.keys(stats);

    const groups = new Map<string, Map<unknown, number>>(); // queue -> group index -> size
    for (const region of regions) {
      for (const [queue, list] of Object.entries(stats[region] ?? {})) {
        if (!Array.isArray(list)) continue;
        let byIndex = groups.get(queue);
        if (!byIndex) {
          byIndex = new Map();
          groups.set(queue, byIndex);
        }
        for (const g of list) {
          const size = Number(g?.size);
          if (Number.isFinite(size) && size > 0) byIndex.set(g?.index, size);
        }
      }
    }
    const counts: Record<string, number> = {};
    for (const [queue, byIndex] of groups) {
      let sum = 0;
      for (const size of byIndex.values()) sum += size;
      counts[queue] = sum;
    }
    return counts;
  }

  function report(force = false) {
    let detail: string;
    try {
      detail = JSON.stringify(read());
    } catch {
      detail = 'null';
    }
    if (!force && detail === last) return;
    last = detail;
    document.dispatchEvent(new CustomEvent('deafcs:queue-stats', { detail }));
  }

  function poll() {
    subscribe();
    report();
  }

  document.addEventListener('deafcs:queue-start', () => {
    if (!timer) timer = setInterval(poll, POLL_MS);
    subscribe();
    report(true);
  });
  document.addEventListener('deafcs:queue-stop', () => {
    if (timer) clearInterval(timer);
    timer = null;
    unsubscribeAll();
    last = undefined;
  });
});
