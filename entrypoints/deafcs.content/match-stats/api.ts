import { FETCH_TIMEOUT_MS, warn } from '@/utils/shared';

// `pnpm dev` asks a local csdeaf (its Aspire AppHost): the web app on https://localhost:5173 proxies
// /api to the Api, whose own port changes on every run. Builds ask production.
const STATS_URL = `${import.meta.env.DEV ? 'https://localhost:5173' : 'https://api.csdeaf.com'}/api/deafcs/stats`;
const MAX_IDS = 10; // per request, the server's limit
const FRESH_MS = 5 * 60_000; // the server caches 5 minutes too
const RETRY_MS = 60_000; // after a failed request

export type Queue = 'competitive' | 'pro' | 'wingman' | 'duel';

export const QUEUE_NAMES: Record<Queue, string> = {
  competitive: 'Competitive',
  pro: 'Pro',
  wingman: 'Wingman',
  duel: 'Duel',
};

// The sums came with the K/D and ADR on the veto; an older API sends only matches and wins.
export interface MapRecord {
  map: string;
  matches: number;
  wins: number;
  kills?: number;
  deaths?: number;
  damage?: number;
  rounds?: number;
}

export interface PlayerForm {
  steamId: string;
  matches: number;
  wins: number;
  kd: number;
  adr: number;
  headshotRate: number | null;
  maps: MapRecord[];
  roles?: string[] | null; // an older API (or its cached answer) has none
  roleScores?: Record<string, number> | null; // 0-100, the roles at 50 and up; an older API has none
  eloChange?: number | null; // over the counted matches; an older API has none
}

interface CacheEntry {
  form: PlayerForm | null;
  at: number;
}

// Forms by queue and player, fetched in batches and kept a while: fresh ones FRESH_MS, failed
// lookups (form null) RETRY_MS before they are asked again.
export function createForms() {
  // "queue:steamId" -> { form, at }; failed lookups -> { form: null, at }.
  const forms = new Map<string, CacheEntry>();
  const pending = new Set<string>();

  function cached(queue: Queue, id: string) {
    const entry = forms.get(`${queue}:${id}`);
    if (!entry) return undefined;
    const ttl = entry.form ? FRESH_MS : RETRY_MS;
    return Date.now() - entry.at < ttl ? entry : undefined;
  }

  // Loads forms that are missing or stale, in batches; check() runs again when they arrive.
  function load(queue: Queue, ids: string[], rerun: () => void) {
    const missing = ids.filter((id) => !cached(queue, id) && !pending.has(`${queue}:${id}`));
    for (let i = 0; i < missing.length; i += MAX_IDS) {
      const batch = missing.slice(i, i + MAX_IDS);
      for (const id of batch) pending.add(`${queue}:${id}`);
      fetch(`${STATS_URL}?ids=${batch.join(',')}&queue=${queue}`, {
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      })
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json() as Promise<{ players: PlayerForm[] }>;
        })
        .then((data) => {
          for (const form of data.players) forms.set(`${queue}:${form.steamId}`, { form, at: Date.now() });
        })
        .catch((e) => {
          warn('match stats: request failed', e.message);
          for (const id of batch) forms.set(`${queue}:${id}`, { form: null, at: Date.now() });
        })
        .finally(() => {
          for (const id of batch) pending.delete(`${queue}:${id}`);
          rerun();
        });
    }
  }

  // The form while it is fresh; undefined when missing, stale or failed.
  const formOf = (queue: Queue, id: string) => cached(queue, id)?.form ?? undefined;

  return { formOf, load };
}
