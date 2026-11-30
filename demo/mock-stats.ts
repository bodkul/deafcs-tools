// Answers GET /api/deafcs/stats with made-up forms, the same for a player on every load (seeded
// by the Steam ID and the queue). Other requests go through.
// The deafcs.net veto pool, and de_train: a map out of the pool, from older matches (the cards leave it out).
const MAPS = [
  'de_ancient',
  'de_anubis',
  'de_inferno',
  'de_mirage',
  'de_nuke',
  'de_dust2',
  'de_cbble',
  'de_cache',
  'de_train',
];
const ROLES = ['sniper', 'entry', 'clutcher', 'support', 'anchor'];

// Players with no matches in the queue: their card shows "—".
export const NEWCOMERS = new Set(['76561198000000010']);

function rng(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

function form(steamId: string, queue: string) {
  if (NEWCOMERS.has(steamId)) {
    return {
      steamId,
      matches: 0,
      wins: 0,
      kd: 0,
      adr: 0,
      headshotRate: null,
      maps: [],
      roles: [],
      roleScores: {},
      eloChange: null,
    };
  }
  const r = rng(`${queue}:${steamId}`);
  const between = (min: number, max: number) => min + r() * (max - min);
  const skill = between(-1, 1); // drives every number, so a strong player is strong everywhere

  const matches = Math.round(between(8, 30));
  const wins = Math.round(matches * Math.min(0.8, Math.max(0.2, 0.5 + skill * 0.15 + between(-0.08, 0.08))));
  const kd = Math.max(0.45, 1 + skill * 0.35 + between(-0.1, 0.1));
  const adr = Math.max(45, 75 + skill * 18 + between(-6, 6));

  // Map records over up to 100 matches, most played first.
  const pool = [...MAPS].sort(() => r() - 0.5).slice(0, Math.round(between(4, MAPS.length)));
  const total = Math.round(between(matches, 100));
  const weights = pool.map(() => r() ** 2 + 0.05);
  const sum = weights.reduce((a, b) => a + b, 0);
  const maps = pool
    .map((map, i) => {
      const n = Math.max(1, Math.round((total * weights[i]!) / sum));
      const rounds = n * Math.round(between(19, 25));
      const mapKd = Math.max(0.4, kd + between(-0.25, 0.25));
      const deaths = Math.round(rounds * between(0.62, 0.72));
      return {
        map,
        matches: n,
        wins: Math.round(n * Math.min(0.9, Math.max(0.1, wins / matches + between(-0.2, 0.2)))),
        kills: Math.round(deaths * mapKd),
        deaths,
        damage: Math.round(rounds * Math.max(40, adr + between(-12, 12))),
        rounds,
      };
    })
    .sort((a, b) => b.matches - a.matches);

  const roleScores = Object.fromEntries(ROLES.map((role) => [role, Math.round(between(5, 95))]));
  return {
    steamId,
    matches,
    wins,
    kd: Math.round(kd * 100) / 100,
    adr: Math.round(adr * 10) / 10,
    headshotRate: Math.round(between(28, 62)),
    maps,
    roles: ROLES.filter((role) => roleScores[role]! >= 50),
    roleScores,
    eloChange: Math.round((wins * 2 - matches) * between(18, 26)),
  };
}

const realFetch = window.fetch.bind(window);

window.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input), location.href);
  if (!url.pathname.endsWith('/api/deafcs/stats')) return realFetch(input, init);
  const ids = (url.searchParams.get('ids') ?? '').split(',').filter(Boolean);
  const queue = url.searchParams.get('queue') ?? 'competitive';
  // A little latency, as from the real server: the cards fill in after the page shows.
  await new Promise((resolve) => setTimeout(resolve, 300 + Math.random() * 500));
  const body = { players: ids.map((id) => form(id, queue)) };
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
};
