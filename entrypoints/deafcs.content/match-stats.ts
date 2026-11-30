import type { StringKey } from '@/utils/i18n';
import { FETCH_TIMEOUT_MS, log, warn } from '@/utils/shared';
import type { Common } from './common';
import { ensureStyle } from './style';

// Recent form of the match players, from csdeaf.com (which reads the deafcs.net API): K/D, ADR,
// win and headshot rate on every player card from the captain pick through the veto (free players
// and team panels) and under every player on the scoreboard (warmup, live and after the match is
// over), and each team's win rate, K/D and ADR on every map of the map veto (team 1 on
// the left of the tile, team 2 on the right). Counted over the newest 30 matches in the queue of
// this match (Competitive, Pro, Wingman and Duel apart); maps over the newest 100, roles over all
// of the player's matches. Also: each player's roles (sniper, entry,
// clutcher, support, anchor, worked out by the server) under their stats, the team's averages
// under its panel header, and on the veto the map each team should ban or keep.
// `pnpm dev` asks a local csdeaf (its Aspire AppHost): the web app on https://localhost:5173 proxies
// /api to the Api, whose own port changes on every run. Builds ask production.
const STATS_URL = `${import.meta.env.DEV ? 'https://localhost:5173' : 'https://api.csdeaf.com'}/api/deafcs/stats`;
const MAX_IDS = 10; // per request, the server's limit
const FRESH_MS = 5 * 60_000; // the server caches 5 minutes too
const RETRY_MS = 60_000; // after a failed request

const HEADER_FACTS = '[data-testid="match-header-facts"]'; // "Competitive · Best of 1 · FRANKFURT #2"
const PRO_BADGE = '[data-queue-variant="Pro"]'; // next to the header facts
const TEAM_SELECTORS = ['[data-testid="overview-team-1"]', '[data-testid="overview-team-2"]'];
const MIDDLE = '[data-testid="overview-middle"]'; // free players while captains pick
const PICK_CARD = '[data-testid^="captain-pick-player-"]';
const VETO_MAP = '[data-testid^="veto-map-"]';
const PLAYER_LINK = 'a[href^="/players/"]';
// The pick and veto panels are gone once the server is up; the scoreboard tab (one tbody per
// team, the player in the first, sticky cell) is all that lists the players then, and still does
// once the match is over.
const BOARD_ROW = '[id$="-content-scoreboard"] tbody > tr';

const MARK = 'data-deafcs-stats';
// On <html> while the details (matches and ELO, maps, roles) are shown; the four numbers alone otherwise.
const DETAILS = 'data-deafcs-stats-details';
const STYLE_ID = 'deafcs-match-stats';

// The pick card is a fixed-height row (avatar, name, ELO) with no room to spare: the stats go
// on a line of their own under it, inside the card's border. No max-width on the line: it caps
// the 100% basis, and then the line fits next to the name (which shrinks to nothing) and never wraps.
const CSS = `
  .draft-player-card:has(> [${MARK}="player"]) {
    height: auto !important;
    min-height: 3.5rem;
    flex-wrap: wrap;
    row-gap: 0;
    padding-bottom: 6px;
  }
  /* A player's block: the four main numbers, then the details (matches counted and the ELO they
     brought, the most played maps, the role scores). The details show in place while they are on
     (a click on the numbers), else in a card while the pointer is on the block. */
  :is([${MARK}="player"], [${MARK}="row"]), [${MARK}] .details {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  :is([${MARK}="player"], [${MARK}="row"]), [${MARK}="pop"] {
    flex: 0 0 100%;
    margin-top: 5px;
    font: 500 12px/1.2 system-ui, -apple-system, "Segoe UI", sans-serif;
    font-variant-numeric: tabular-nums;
    color: hsl(var(--muted-foreground));
    white-space: nowrap;
  }
  [${MARK}] b { color: hsl(var(--foreground)); font-weight: 700; }
  [${MARK}] .good, [${MARK}] b.good { color: hsl(142 65% 55%); }
  [${MARK}] .bad, [${MARK}] b.bad { color: hsl(0 75% 65%); }
  html:not([${DETAILS}]) :is([${MARK}="player"], [${MARK}="row"]) > .details { display: none; }
  /* Shown in place: a card of its own under the numbers, like the one on hover. */
  [${MARK}="player"] > .details {
    padding: 6px;
    border: 1px solid hsl(var(--border));
    border-radius: 6px;
    background: hsl(var(--foreground) / 0.03);
  }
  [${MARK}] .stats { cursor: pointer; }
  /* The details card, on top of everything, under (or over) the hovered block. */
  [${MARK}="pop"] {
    position: fixed;
    z-index: 2147483000;
    box-sizing: border-box;
    margin: 0;
    padding: 8px;
    border: 1px solid hsl(var(--border));
    border-radius: 8px;
    background: hsl(var(--popover, var(--card)));
    box-shadow: 0 10px 30px -8px rgb(0 0 0 / 0.6);
    pointer-events: none;
  }
  [${MARK}] .meta {
    display: flex;
    justify-content: space-between;
    gap: 6px;
    padding: 0 2px;
    font-size: 11px;
  }
  [${MARK}] .meta .elo { font-weight: 700; }
  /* Four equal cells (value over label) on a quiet strip, so the numbers line up from card to
     card and row to row whatever their width. */
  [${MARK}] .stats {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    padding: 3px 0;
    border-radius: 6px;
    background: hsl(var(--foreground) / 0.05);
  }
  [${MARK}] .stats > span {
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  [${MARK}] .stats > span + span { border-left: 1px solid hsl(var(--foreground) / 0.08); }
  [${MARK}] .stats > .empty { grid-column: 1 / -1; }
  [${MARK}] .stats b { font-size: 12.5px; line-height: 1.15; }
  [${MARK}] .l {
    font-size: 9px;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    opacity: 0.8;
  }
  /* The details' width decides the role labels below (a container query can't
     style the container itself, so the container is the details, not the roles grid). */
  [${MARK}] .details { container-type: inline-size; }
  /* The maps, four to a row (the pool of eight on two), each a tile of its own like the role
     cells: short name and matches on top, K/D under them. A map's numbers stay together and
     apart from the next map's (on one line, "ANC 19 0.70 ANU 20 0.55" read as a jumble), and a
     tile needs ~40px, so four fit on every card. */
  [${MARK}] .maps {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 3px;
  }
  [${MARK}] .maps > span {
    display: grid;
    grid-template-columns: auto auto;
    justify-content: center;
    align-items: baseline;
    column-gap: 3px;
    padding: 2px 0 3px;
    border-radius: 4px;
    background: hsl(var(--foreground) / 0.05);
  }
  [${MARK}] .maps .n { color: hsl(var(--foreground)); font-size: 9.5px; font-weight: 700; letter-spacing: 0.03em; }
  [${MARK}] .maps .c { font-size: 9.5px; opacity: 0.6; }
  [${MARK}] .maps b { grid-column: 1 / -1; font-size: 12px; text-align: center; }
  [${MARK}] .maps .none { opacity: 0.45; }
  [${MARK}] .maps .none b { font-weight: 500; }
  /* Role scores, one cell each in the role's color; the player's roles (50 and up) stand out.
     Short names where the cells are narrow (the scoreboard). */
  [${MARK}] .roles {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(30px, 1fr));
    gap: 3px;
  }
  [${MARK}] .role {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 2px 0 3px;
    border-radius: 4px;
    color: var(--role);
    background: color-mix(in srgb, var(--role) 8%, transparent);
    opacity: 0.6;
  }
  [${MARK}] .role.on { background: color-mix(in srgb, var(--role) 20%, transparent); opacity: 1; }
  [${MARK}] .role .l { font-size: 8.5px; font-weight: 700; letter-spacing: 0.03em; opacity: 1; }
  [${MARK}] .role b { color: inherit; font-size: 12px; }
  [${MARK}] .role .short, [${MARK}="row"] .role .full { display: none; }
  [${MARK}="row"] .role .short { display: inline; }
  /* Full names ("CLUTCHER") need ~50px a cell: short ones below that (a free player's card), all
     five on one row. The hover card (282px inside) and the team panels keep the full names. */
  @container (max-width: 262px) {
    [${MARK}] .role .full { display: none; }
    [${MARK}] .role .short { display: inline; }
  }
  /* Scoreboard name cell (220px, 110px on phones): one thin line under the player, so the row
     barely grows, and the details only on hover. Past the report button's spacer (20px + 4px gap)
     so it starts at the avatar; the top margin clears the career level badge, which hangs 6px
     below the avatar. */
  [${MARK}="row"] { margin: 6px 0 0 24px; }
  [${MARK}="row"] > .details { display: none !important; }
  /* The four numbers on one thin line, on the pick cards and on the scoreboard alike (the details
     in the card on hover). On the scoreboard, one line whatever the cell's width (it is narrower
     on some matches): spread over it, tight; wrapped only on phones. */
  :is([${MARK}="player"], [${MARK}="row"]) .stats {
    display: flex;
    justify-content: space-between;
    column-gap: 4px;
    max-width: 190px;
    padding: 0;
    background: none;
  }
  [${MARK}="row"] .stats { cursor: default; }
  :is([${MARK}="player"], [${MARK}="row"]) .stats > span { flex-direction: row; align-items: baseline; gap: 2px; }
  :is([${MARK}="player"], [${MARK}="row"]) .stats > span + span { border-left: 0; }
  :is([${MARK}="player"], [${MARK}="row"]) .stats b { font-size: 11.5px; }
  :is([${MARK}="player"], [${MARK}="row"]) .stats .l { font-size: 8.5px; letter-spacing: 0.03em; }
  @media (max-width: 767px) {
    [${MARK}="row"] { margin-left: 0; }
    [${MARK}="row"] .stats { flex-wrap: wrap; justify-content: flex-start; column-gap: 6px; }
  }
  /* Team averages under the panel header (name, average ELO), above the slot pips. */
  [${MARK}="team"] {
    display: flex;
    flex-wrap: wrap;
    column-gap: 8px;
    margin: -6px 0 10px;
    font: 500 12px/1.25 system-ui, -apple-system, "Segoe UI", sans-serif;
    font-variant-numeric: tabular-nums;
    color: hsl(var(--muted-foreground));
  }
  [${MARK}="team"] b { color: hsl(var(--foreground)); font-weight: 600; }
  /* One block per team, team 1 in the tile's top left corner and team 2 in the top right: the
     team tag in the team's color, then value and label rows (win rate with its matches, K/D,
     ADR). The better of the two teams' values is green. */
  [${MARK}^="map-"] {
    position: absolute;
    top: 6px;
    z-index: 2;
    display: grid;
    grid-template-columns: auto auto;
    align-items: baseline;
    column-gap: 4px;
    row-gap: 1px;
    padding: 4px 6px;
    border-radius: 6px;
    background: rgb(0 0 0 / 0.75);
    color: #fff;
    font: 600 11px/1.15 system-ui, -apple-system, "Segoe UI", sans-serif;
    font-variant-numeric: tabular-nums;
    pointer-events: auto;
  }
  [${MARK}="map-1"] { left: 6px; }
  [${MARK}="map-2"] { right: 6px; }
  [${MARK}^="map-"] .tag { grid-column: 1 / -1; font-weight: 700; color: var(--team, #fff); }
  [${MARK}^="map-"] .v { text-align: right; }
  [${MARK}^="map-"] .v.best { color: hsl(142 70% 60%); }
  [${MARK}^="map-"] .l { font-size: 10px; font-weight: 500; opacity: 0.65; }
  [${MARK}^="map-"] .hint {
    margin-left: 5px;
    padding: 0 4px;
    border-radius: 3px;
    font-size: 9px;
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: #fff;
  }
  [${MARK}^="map-"] .hint.ban { background: hsl(0 70% 48%); }
  [${MARK}^="map-"] .hint.pick { background: hsl(142 60% 34%); }
`;

type Queue = 'competitive' | 'pro' | 'wingman' | 'duel';

const QUEUE_NAMES: Record<Queue, string> = { competitive: 'Competitive', pro: 'Pro', wingman: 'Wingman', duel: 'Duel' };

// The sums came with the K/D and ADR on the veto; an older API sends only matches and wins.
interface MapRecord {
  map: string;
  matches: number;
  wins: number;
  kills?: number;
  deaths?: number;
  damage?: number;
  rounds?: number;
}

interface PlayerForm {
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

// Roles the server gives out, in its order, with their color, short name (narrow cells) and the
// hint that explains them.
const ROLES: Record<string, { color: string; short: string; hint: StringKey }> = {
  sniper: { color: 'hsl(0 80% 66%)', short: 'awp', hint: 'roleSniper' },
  entry: { color: 'hsl(28 95% 60%)', short: 'ent', hint: 'roleEntry' },
  clutcher: { color: 'hsl(275 75% 72%)', short: 'clt', hint: 'roleClutcher' },
  support: { color: 'hsl(170 65% 50%)', short: 'sup', hint: 'roleSupport' },
  anchor: { color: 'hsl(210 90% 66%)', short: 'anc', hint: 'roleAnchor' },
};

// Maps of the deafcs.net veto, in its order: always on a player's block, played or not, so every
// map sits in the same place on every player. Update when the site's pool changes.
const MAP_POOL = ['de_ancient', 'de_anubis', 'de_inferno', 'de_mirage', 'de_nuke', 'de_dust2', 'de_cbble', 'de_cache'];

// "MIR" for de_mirage; other maps: their first three letters.
const MAP_SHORT: Record<string, string> = { de_dust2: 'DUS', de_overpass: 'OVP', de_train: 'TRN', de_cbble: 'CBL' };
export const shortMap = (map: string) =>
  MAP_SHORT[map] ??
  map
    .replace(/^[a-z]+_/, '')
    .slice(0, 3)
    .toUpperCase();

// Matches both teams need on a map before the veto suggests banning or keeping it.
const HINT_MIN_MATCHES = 3;

// A team's matches and wins on a map, added up over its players.
interface MapScore {
  matches: number;
  wins: number;
}

// For each team, the map to ban (where the other team's win rate is furthest above its own) and
// the one to keep (the reverse), among the maps both teams played enough. Nothing when fewer than
// two maps qualify, so the decider gets no hint.
export function vetoHints(tiles: { map: string; records: MapScore[] }[]) {
  const rate = (r: MapScore) => r.wins / r.matches;
  const fair = tiles.filter((tile) => tile.records.every((r) => r.matches >= HINT_MIN_MATCHES));
  return [0, 1].map((i) => {
    const hints = new Map<string, 'ban' | 'pick'>();
    if (fair.length < 2) return hints;
    const edges = fair
      .map((tile) => ({ map: tile.map, edge: rate(tile.records[i]!) - rate(tile.records[1 - i]!) }))
      .sort((a, b) => a.edge - b.edge);
    const worst = edges[0]!;
    const best = edges[edges.length - 1]!;
    if (worst.edge < 0) hints.set(worst.map, 'ban');
    if (best.edge > 0) hints.set(best.map, 'pick');
    return hints;
  });
}

interface CacheEntry {
  form: PlayerForm | null;
  at: number;
}

// Queue of the match on this page, or null when the header is not there (yet) or unknown.
function matchQueue(): Queue | null {
  const facts = document.querySelector(HEADER_FACTS);
  if (!facts) return null;
  const type = (facts.textContent ?? '').split('·')[0]!.trim().toLowerCase();
  if (type === 'competitive') return document.querySelector(PRO_BADGE) ? 'pro' : 'competitive';
  if (type === 'wingman' || type === 'duel') return type;
  return null;
}

const steamIdOf = (link: Element) => link.getAttribute('href')!.match(/^\/players\/(\d{17})/)?.[1];

const idsIn = (root: Element | null): string[] =>
  root ? [...new Set([...root.querySelectorAll(PLAYER_LINK)].map(steamIdOf).filter((id): id is string => !!id))] : [];

// Name cells of the scoreboard with their player's Steam ID.
function boardCells() {
  return [...document.querySelectorAll<HTMLTableRowElement>(BOARD_ROW)].flatMap((row) => {
    const cell = row.cells[0];
    const link = cell?.querySelector(PLAYER_LINK);
    const id = link && steamIdOf(link);
    return cell && id ? [{ cell, id }] : [];
  });
}

const pct = (part: number, whole: number) => Math.round((part * 100) / whole);

// Green at or above good, red at or below bad, plain in between.
const toneOf = (value: number, bad: number, good: number) => (value >= good ? 'good' : value <= bad ? 'bad' : '');

// Builds an element. Strings go in as text, never as HTML: API values can't inject markup.
function h(tag: string, attrs: Record<string, string>, ...children: (Node | string)[]) {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
  el.append(...children);
  return el;
}

// Writes only when something changed, so our own mutations don't loop the observer. The element
// is a child of host, at the end unless place puts it elsewhere in host.
function put(
  host: Element,
  kind: string,
  key: string,
  content: (Node | string)[],
  title: string,
  place: (el: HTMLElement) => void = (el) => host.appendChild(el),
) {
  let el = host.querySelector<HTMLElement>(`:scope > [${MARK}="${kind}"]`);
  if (!el) {
    el = document.createElement('div');
    el.setAttribute(MARK, kind);
    place(el);
  }
  if (el.dataset.key === key) return;
  el.dataset.key = key;
  el.replaceChildren(...content);
  el.title = title;
}

// "de_mirage" from the tile's poster, /img/maps/screenshots/de_mirage.webp.
const mapOf = (tile: Element) =>
  tile
    .querySelector('img')
    ?.getAttribute('src')
    ?.match(/\/([\w-]+)\.\w+(?:\?|$)/)?.[1];

// Tag ("PT"), name and color of each team, as the site shows them: the tag on the pick ledger,
// the color in the team panel's --accent (an "h s% l%" triple). Falls back to 1/2 and white.
function teamLabels() {
  return TEAM_SELECTORS.map((sel, i) => {
    const ledger = document.querySelector<HTMLElement>(
      `[data-testid="captain-pick-ledger-tag"][data-lineup="${i + 1}"]`,
    );
    const panel = document.querySelector(sel);
    const accent = panel ? getComputedStyle(panel).getPropertyValue('--accent').trim() : '';
    const name = panel?.querySelector('h3')?.textContent?.trim() || ledger?.title || `${i + 1}`;
    return {
      tag: ledger?.textContent?.trim() || `${i + 1}`,
      name,
      color: /^[\d.]+(deg)?\s+[\d.]+%\s+[\d.]+%$/.test(accent) ? `hsl(${accent})` : '#fff',
    };
  });
}

function restore() {
  // Runs on every DOM change of the pages the feature isn't for: nothing to undo without its style,
  // which goes in before anything else the feature changes (see style.ts).
  const style = document.getElementById(STYLE_ID);
  if (!style) return;
  style.remove();
  document.documentElement.removeAttribute(DETAILS);
  for (const el of document.querySelectorAll(`[${MARK}]`)) el.remove();
}

export function matchStats({ ctx, feature, t, isMatchPage, onSettings }: Common) {
  let details = false;
  let popFor: Element | null = null; // block the details card is shown for
  onSettings((settings) => {
    details = settings.matchStatsDetails;
    if (details && !popFor?.matches(`[${MARK}="row"]`)) hidePop();
    if (!document.getElementById(STYLE_ID)) return; // off, or nothing shown yet: ensureStyle sets it
    document.documentElement.toggleAttribute(DETAILS, details);
  });

  // A click on the four numbers shows or hides the details on every player, and is remembered.
  // Capture phase: on a captain pick card the click must not pick the player.
  ctx.addEventListener(
    document,
    'click',
    (e) => {
      if (!(e.target instanceof Element) || !e.target.closest(`[${MARK}="player"] > .stats`)) return;
      e.preventDefault();
      e.stopPropagation();
      hidePop();
      browser.storage.local.set({ matchStatsDetails: !details });
    },
    { capture: true },
  );

  // The details card: one for the page, in <body> (the scoreboard's cells are transformed and
  // scroll inside the table, so a card in them would be cut off), filled from the hovered block.

  function hidePop() {
    popFor = null;
    document.querySelector(`body > [${MARK}="pop"]`)?.remove();
  }

  function showPop(block: Element) {
    const source = block.querySelector(':scope > .details');
    const strip = block.querySelector(':scope > .stats');
    if (!source || !strip || !document.body) return hidePop();
    let pop = document.querySelector<HTMLElement>(`body > [${MARK}="pop"]`);
    if (!pop) {
      pop = h('div', { [MARK]: 'pop' }) as HTMLElement;
      document.body.appendChild(pop);
    }
    popFor = block;
    pop.replaceChildren(source.cloneNode(true));
    const r = strip.getBoundingClientRect();
    const width = Math.max(r.width, 300); // room for the role names in full
    pop.style.width = `${width}px`;
    pop.style.left = `${Math.max(4, Math.min(r.left, innerWidth - width - 4))}px`;
    const height = pop.offsetHeight;
    pop.style.top = `${r.bottom + 6 + height <= innerHeight ? r.bottom + 6 : Math.max(4, r.top - 6 - height)}px`;
  }

  ctx.addEventListener(document, 'mouseover', (e) => {
    const block =
      e.target instanceof Element
        ? e.target.closest(details ? `[${MARK}="row"]` : `[${MARK}="player"], [${MARK}="row"]`)
        : null;
    if (block === popFor) return;
    if (block) showPop(block);
    else hidePop();
  });
  ctx.addEventListener(window, 'scroll', hidePop, { capture: true });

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

  // Matches counted with their wins and losses, and the ELO they brought.
  function metaLine(form: PlayerForm) {
    const elo = form.eloChange;
    return h(
      'div',
      { class: 'meta' },
      h('span', {}, `${t('statsMatches', { count: form.matches })} · ${form.wins}W ${form.matches - form.wins}L`),
      ...(elo == null
        ? []
        : [
            h(
              'span',
              { class: `elo ${elo > 0 ? 'good' : elo < 0 ? 'bad' : ''}`, title: t('statsEloTitle') },
              `ELO ${elo > 0 ? '+' : elo < 0 ? '−' : '±'}${Math.abs(elo)}`,
            ),
          ]),
    );
  }

  // On the cards the strip says how to show the details in place; the scoreboard shows them on
  // hover only.
  function statsGrid(form: PlayerForm, kind: 'player' | 'row') {
    if (!form.matches) return h('div', { class: 'stats' }, h('span', { class: 'empty' }, '—'));
    const hs = form.headshotRate == null ? '—' : `${form.headshotRate}%`;
    const kd = Number(form.kd);
    const adr = Math.round(form.adr);
    const wr = pct(form.wins, form.matches);
    const stat = (value: string, label: string, tone = '') =>
      h('span', {}, h('b', tone ? { class: tone } : {}, value), h('span', { class: 'l' }, label));
    return h(
      'div',
      kind === 'player' ? { class: 'stats', title: t('statsDetailsHint') } : { class: 'stats' },
      stat(kd.toFixed(2), 'K/D', toneOf(kd, 0.9, 1.1)),
      stat(String(adr), 'ADR', toneOf(adr, 65, 85)),
      stat(`${wr}%`, 'WR', toneOf(wr, 45, 55)),
      stat(hs, 'HS'),
    );
  }

  // The pool's maps only (none played: no record). Maps out of the pool (old ones, workshop maps
  // with a number for a name) are left out: they can't come up in the veto.
  function playerMaps(form: PlayerForm): { map: string; record?: MapRecord }[] {
    const byMap = new Map(form.maps.map((m) => [m.map, m]));
    return MAP_POOL.map((map) => ({ map, record: byMap.get(map) }));
  }

  // Every map of the pool: short name, matches and K/D there (the win rate from an older API
  // without the sums), 0.00 where none were played; the full line in the title.
  function mapsGrid(form: PlayerForm) {
    return [
      h(
        'div',
        { class: 'maps' },
        ...playerMaps(form).map(({ map, record: m }) => {
          if (!m?.matches) {
            return h(
              'span',
              { class: 'none', title: `${map}: ${t('statsNoMapMatches')}` },
              h('span', { class: 'n' }, shortMap(map)),
              h('span', { class: 'c' }, '0'),
              h('b', {}, '0.00'),
            );
          }
          const kd = m.kills == null ? null : m.deaths ? m.kills / m.deaths : m.kills;
          const rate = pct(m.wins, m.matches);
          const line = t('statsMapLine', { rate, wins: m.wins, matches: m.matches });
          const value =
            kd == null
              ? h('b', { class: toneOf(rate, 45, 55) }, `${rate}%`)
              : h('b', { class: toneOf(kd, 0.9, 1.1) }, kd.toFixed(2));
          return h(
            'span',
            { title: `${m.map}: ${line}${kd == null ? '' : `, K/D ${kd.toFixed(2)}`}` },
            h('span', { class: 'n' }, shortMap(m.map)),
            h('span', { class: 'c' }, String(m.matches)),
            value,
          );
        }),
      ),
    ];
  }

  // Every role's score, the player's roles standing out. An older API sends only the roles: those
  // alone, without a score.
  function roleCells(form: PlayerForm) {
    const scores = form.roleScores;
    const roles = new Set(form.roles ?? []);
    const shown = scores && Object.keys(scores).length ? Object.keys(ROLES) : [...roles];
    const cells = shown.flatMap((role) => {
      const known = ROLES[role];
      if (!known) return [];
      const score = scores?.[role];
      const on = roles.has(role) || (score ?? 0) >= 50;
      return [
        h(
          'span',
          {
            class: on ? 'role on' : 'role',
            style: `--role:${known.color}`,
            title: score == null ? t(known.hint) : `${t(known.hint)} (${score}/100)`,
          },
          h('span', { class: 'l' }, h('span', { class: 'full' }, role), h('span', { class: 'short' }, known.short)),
          ...(score == null ? [] : [h('b', {}, String(score))]),
        ),
      ];
    });
    return cells.length ? [h('div', { class: 'roles' }, ...cells)] : [];
  }

  function renderForm(host: Element, kind: 'player' | 'row', queue: Queue, id: string) {
    const form = cached(queue, id)?.form;
    if (!form) return;
    // No title over the details card: the card says the same. Only "no matches" needs saying.
    const title = form.matches ? '' : t('statsNoMatches', { queue: QUEUE_NAMES[queue] });
    const content = form.matches
      ? [statsGrid(form, kind), h('div', { class: 'details' }, metaLine(form), ...mapsGrid(form), ...roleCells(form))]
      : [statsGrid(form, kind)];
    const key = [
      queue,
      id,
      form.matches,
      form.kd,
      form.adr,
      form.wins,
      form.headshotRate,
      form.eloChange,
      form.roles,
      JSON.stringify(form.roleScores ?? null),
      form.maps.map((m) => `${m.map}${m.matches}${m.kills}`),
    ].join(':');
    put(host, kind, key, content, title);
  }

  // Averages of a team's players with matches in the queue, under the panel header.
  function renderTeamSummary(queue: Queue, panel: Element, ids: string[]) {
    const header = panel.querySelector('h3')?.parentElement?.parentElement;
    if (!header || header.parentElement !== panel) return;
    const forms = ids.map((id) => cached(queue, id)?.form).filter((f): f is PlayerForm => !!f?.matches);
    if (!forms.length) {
      panel.querySelector(`:scope > [${MARK}="team"]`)?.remove();
      return;
    }
    const avg = (pick: (f: PlayerForm) => number) => forms.reduce((sum, f) => sum + pick(f), 0) / forms.length;
    const matches = forms.reduce((sum, f) => sum + f.matches, 0);
    const wins = forms.reduce((sum, f) => sum + f.wins, 0);
    const stat = (value: string, label: string) => h('span', {}, h('b', {}, value), ` ${label}`);
    const kd = avg((f) => Number(f.kd)).toFixed(2);
    const adr = String(Math.round(avg((f) => f.adr)));
    const wr = `${pct(wins, matches)}%`;
    put(
      panel,
      'team',
      `${queue}:${forms.length}:${kd}:${adr}:${wr}`,
      [stat(kd, 'K/D'), stat(adr, 'ADR'), stat(wr, 'WR')],
      t('statsTeamTitle', { count: forms.length, queue: QUEUE_NAMES[queue] }),
      (el) => header.after(el),
    );
  }

  function renderPick(queue: Queue) {
    for (const card of document.querySelectorAll<HTMLElement>(PICK_CARD)) {
      const id = card.dataset.testid!.slice('captain-pick-player-'.length);
      const host = card.querySelector('.draft-player-card') || card.firstElementChild;
      if (host) renderForm(host, 'player', queue, id);
    }
  }

  // Picked players, in their team's panel: the same cards as on the pick, from the first pick
  // through the veto.
  function renderTeams(queue: Queue, teams: string[][]) {
    TEAM_SELECTORS.forEach((sel, i) => {
      for (const card of document.querySelectorAll(`${sel} .draft-player-card`)) {
        const link = card.querySelector(PLAYER_LINK);
        const id = link && steamIdOf(link);
        if (id) renderForm(card, 'player', queue, id);
      }
      const panel = document.querySelector(sel);
      if (panel) renderTeamSummary(queue, panel, teams[i]!);
    });
  }

  function renderBoard(queue: Queue, cells: { cell: Element; id: string }[]) {
    for (const { cell, id } of cells) renderForm(cell, 'row', queue, id);
  }

  // Map record of a team: its players' matches on the map, added up.
  function teamRecord(queue: Queue, ids: string[], map: string) {
    const sum = { matches: 0, wins: 0, kills: 0, deaths: 0, damage: 0, rounds: 0 };
    let known = 0;
    let detailed = true;
    for (const id of ids) {
      const form = cached(queue, id)?.form;
      if (!form) continue;
      known++;
      const record = form.maps.find((m) => m.map === map);
      if (!record) continue;
      if (record.kills == null) detailed = false;
      for (const key of Object.keys(sum) as (keyof typeof sum)[]) sum[key] += record[key] ?? 0;
    }
    return { ...sum, known, detailed };
  }

  // Win rate, K/D and ADR of a team on a map, as numbers (null when there is nothing to count)
  // and as text.
  function teamStats(r: ReturnType<typeof teamRecord>) {
    const played = r.matches > 0;
    const full = played && r.detailed;
    const wr = played ? pct(r.wins, r.matches) : null;
    const kd = full ? (r.deaths ? r.kills / r.deaths : r.kills) : null;
    const adr = full && r.rounds ? r.damage / r.rounds : null;
    return [
      { value: wr, text: wr == null ? '—' : `${wr}%`, label: t('statsOfMatches', { n: r.matches }) },
      ...(r.detailed
        ? [
            { value: kd, text: kd == null ? '—' : kd.toFixed(2), label: 'K/D' },
            { value: adr, text: adr == null ? '—' : String(Math.round(adr)), label: 'ADR' },
          ]
        : []),
    ];
  }

  function renderVeto(queue: Queue, teams: string[][]) {
    const labels = teamLabels();
    const tiles: { tile: HTMLElement; map: string; records: ReturnType<typeof teamRecord>[] }[] = [];
    for (const tile of document.querySelectorAll<HTMLElement>(VETO_MAP)) {
      const map = mapOf(tile);
      if (!map || tile.dataset.state === 'banned') {
        for (const el of tile.querySelectorAll(`:scope > [${MARK}]`)) el.remove();
        continue;
      }
      const records = teams.map((ids) => teamRecord(queue, ids, map));
      if (records.some((r) => !r.known)) continue;
      tiles.push({ tile, map, records });
    }
    const hints = vetoHints(tiles);
    const hintText = (hint: 'ban' | 'pick') => t(hint === 'ban' ? 'statsBan' : 'statsPick');
    const hintTitle = (hint: 'ban' | 'pick') => t(hint === 'ban' ? 'statsBanHint' : 'statsPickHint');

    for (const { tile, map, records } of tiles) {
      // Older API on one side only (a cached answer): show the win rate alone on both.
      const detailed = records.every((r) => r.detailed);
      const stats = records.map((r) => teamStats({ ...r, detailed }));
      const title =
        t('statsMapTitle', { queue: QUEUE_NAMES[queue] }) +
        records
          .map((r, i) => {
            const rows = stats[i]!;
            const line =
              rows[0]!.value == null
                ? t('statsNoMapMatches')
                : [t('statsMapLine', { rate: rows[0]!.value, wins: r.wins, matches: r.matches })]
                    .concat(rows.slice(1).map((row) => `${row.label} ${row.text}`))
                    .join(', ');
            const hint = hints[i]!.get(map);
            return `\n${labels[i]!.name}: ${line}${hint ? ` (${hintTitle(hint)})` : ''}`;
          })
          .join('');
      if (getComputedStyle(tile).position === 'static') tile.style.position = 'relative';
      stats.forEach((rows, i) => {
        const other = stats[1 - i]!;
        const { tag, color } = labels[i]!;
        const hint = hints[i]!.get(map);
        const content = [
          h(
            'span',
            { class: 'tag', style: `--team:${color}` },
            tag,
            ...(hint ? [h('span', { class: `hint ${hint}` }, hintText(hint))] : []),
          ),
          ...rows.flatMap((row, k) => {
            const vs = other[k]?.value;
            const best = row.value != null && vs != null && row.value > vs;
            return [h('span', { class: best ? 'v best' : 'v' }, row.text), h('span', { class: 'l' }, row.label)];
          }),
        ];
        const key = `${queue}:${map}:${tag}:${color}:${hint}:${rows.map((row) => row.text + row.label)}:${other.map((row) => row.text)}`;
        put(tile, `map-${i + 1}`, key, content, title);
      });
    }
  }

  function check() {
    if (!isMatchPage()) return restore();
    const queue = matchQueue();
    const picking = document.querySelector(PICK_CARD);
    const veto = document.querySelector(VETO_MAP);
    const board = boardCells();
    const teams = TEAM_SELECTORS.map((sel) => idsIn(document.querySelector(sel)));
    if (!queue || (!picking && !veto && !board.length && !teams.flat().length)) return;

    const all = [...new Set([...teams.flat(), ...idsIn(document.querySelector(MIDDLE)), ...board.map((b) => b.id)])];
    load(queue, all, check);

    ensureStyle(STYLE_ID, CSS);
    document.documentElement.toggleAttribute(DETAILS, details);
    if (picking) renderPick(queue);
    renderTeams(queue, teams);
    if (veto && teams.every((ids) => ids.length)) renderVeto(queue, teams);
    if (board.length) renderBoard(queue, board);
  }

  feature('matchStats', 'match-stats', {
    check,
    observe: { childList: true, subtree: true, attributes: true, attributeFilter: ['data-state'] },
    onDisable: restore,
  });

  log('match-stats loaded');
}
