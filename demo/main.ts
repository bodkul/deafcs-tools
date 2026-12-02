// The demo page: a captain pick with made-up players, and the extension's real match-stats module
// running on it through the real createCommon (settings come from ./fake-browser).
import { demoSettings } from './fake-browser';
import './mock-stats';
import { ContentScriptContext } from 'wxt/utils/content-script-context';
import { createCommon } from '@/entrypoints/deafcs.content/common';
import { matchStats } from '@/entrypoints/deafcs.content/match-stats';
import { LANGS } from '@/utils/i18n';

interface Player {
  id: string;
  name: string;
  elo: number;
  hue: number;
}

const PLAYERS: Player[] = [
  ['Vortex', 6120],
  ['kettle', 5480],
  ['m1rage_kid', 5890],
  ['Sandpiper', 4970],
  ['flick', 6350],
  ['Nordwind', 5210],
  ['oak', 4620],
  ['Lumen', 5760],
  ['quietstep', 5030],
  ['NewHere', 3000],
].map(([name, elo], i) => ({
  id: `765611980000000${String(i + 1).padStart(2, '0')}`,
  name: name as string,
  elo: elo as number,
  hue: (i * 47) % 360,
}));

// Captains: the first two. Then the snake order of the remaining eight picks.
const ORDER = [0, 1, 1, 0, 0, 1, 1, 0];
// The veto: the captains ban in turn, team 1 first, until one map is left.
// The deafcs.net pool, in the site's order.
const MAP_POOL = ['de_ancient', 'de_anubis', 'de_inferno', 'de_mirage', 'de_nuke', 'de_dust2', 'de_cbble', 'de_cache'];
const TEAM_ACCENTS = ['var(--tac-amber)', 'var(--tac-cyan)'];

const QUEUES = {
  competitive: { facts: 'Competitive · Best of 1 · FRANKFURT #2', pro: false },
  pro: { facts: 'Competitive · Best of 1 · FRANKFURT #2', pro: true },
  wingman: { facts: 'Wingman · Best of 1 · FRANKFURT #4', pro: false },
  duel: { facts: 'Duel · Best of 1 · FRANKFURT #5', pro: false },
} as const;
type QueueKey = keyof typeof QUEUES;

const app = document.getElementById('app')!;
let teams: Player[][] = [];
let free: Player[] = [];
let bans: string[] = [];
let queue: QueueKey = (sessionStorage.getItem('demo-queue') as QueueKey) || 'competitive';

function el(tag: string, attrs: Record<string, string> = {}, ...children: (Node | string)[]) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

const teamName = (i: number) => `${teams[i]![0]!.name}'s Team`;

// The site's card: avatar, name (a link to the player page, which the extension reads the Steam
// ID from) and ELO.
function card(p: Player, accent: string, captain = false) {
  const initials = p.name
    .replace(/[^a-z0-9]/gi, '')
    .slice(0, 2)
    .toUpperCase();
  return el(
    'div',
    { class: 'draft-player-card', style: `--accent: ${accent}` },
    el(
      'a',
      { class: 'who', href: `/players/${p.id}` },
      el('span', { class: 'avatar', style: `background: hsl(${p.hue} 70% 62%)` }, initials),
      el(
        'span',
        { class: 'name' },
        p.name,
        ...(captain ? [el('span', { class: 'crown', title: 'Captain' }, '♛')] : []),
      ),
    ),
    el('span', { class: 'elo' }, String(p.elo)),
  );
}

function panel(i: number) {
  const accent = TEAM_ACCENTS[i]!;
  const members = teams[i]!;
  const avg = Math.round(members.reduce((sum, p) => sum + p.elo, 0) / members.length);
  return el(
    'div',
    { class: 'draft-team-panel', 'data-testid': `overview-team-${i + 1}`, style: `--accent: ${accent}` },
    el(
      'div',
      { class: 'panel-head' },
      el('div', {}, el('span', { class: 'team-tick' }), el('h3', {}, teamName(i))),
      el('div', { class: 'avg' }, 'Avg', el('b', {}, String(avg))),
    ),
    el(
      'div',
      { class: 'pips' },
      ...[0, 1, 2, 3, 4].map((k) => el('span', { class: k < members.length ? 'slot-pip filled' : 'slot-pip' })),
    ),
    el('div', { class: 'cards' }, ...members.map((p, k) => card(p, accent, k === 0))),
  );
}

const vetoing = () => free.length === 0;
const vetoDone = () => bans.length === MAP_POOL.length - 1;
// Whose turn it is (0 or 1), or null once the veto is over.
const turn = () => (!vetoing() ? ORDER[8 - free.length]! : vetoDone() ? null : bans.length % 2);

function header() {
  const q = QUEUES[queue];
  const t = turn();
  const status =
    t == null
      ? ['Map: ', el('b', {}, MAP_POOL.find((m) => !bans.includes(m))!.slice(3))]
      : [vetoing() ? 'Banning: ' : 'Picking: ', el('b', {}, teams[t]![0]!.name)];
  return el(
    'div',
    { class: 'match-header' },
    el(
      'div',
      { class: 'stage' },
      el('span', { class: 'dot' }),
      vetoing() ? 'Map Veto' : 'Captain Pick',
      el('span', { class: 'facts', 'data-testid': 'match-header-facts' }, q.facts),
      ...(q.pro ? [el('span', { class: 'pro-badge', 'data-queue-variant': 'Pro' }, 'PRO')] : []),
    ),
    // The pick ledger's team tags: the veto labels its stats with them.
    el(
      'div',
      { class: 'ledger' },
      ...[0, 1].map((i) =>
        el(
          'span',
          {
            'data-testid': 'captain-pick-ledger-tag',
            'data-lineup': String(i + 1),
            title: teamName(i),
            style: `--accent: ${TEAM_ACCENTS[i]}`,
          },
          teams[i]![0]!.name.slice(0, 3).toUpperCase(),
        ),
      ),
    ),
    el('div', { class: 'turn', style: `--turn: hsl(${TEAM_ACCENTS[t ?? 0]})` }, ...status),
  );
}

// The map tiles: poster, name, and banned or picked once the captains are done with them.
function veto() {
  return el(
    'div',
    { 'data-testid': 'overview-middle', style: `--turn: hsl(${TEAM_ACCENTS[turn() ?? 0]})` },
    el('p', { class: 'middle-title' }, vetoDone() ? 'Map picked' : `Map veto · ${MAP_POOL.length - bans.length} left`),
    el(
      'section',
      { 'data-testid': 'overview-veto' },
      el(
        'div',
        { class: 'veto-maps', 'data-testid': 'veto-maps' },
        ...MAP_POOL.map((map) => {
          const state = bans.includes(map) ? 'banned' : vetoDone() ? 'picked' : 'available';
          return el(
            'div',
            { class: `veto-map is-${state}`, 'data-state': state, 'data-testid': `veto-map-${map}`, 'data-map': map },
            el('img', { src: `/img/maps/screenshots/${map}.webp`, alt: '', class: 'veto-map-poster' }),
            el(
              'span',
              { class: 'veto-map-name' },
              map.slice(3),
              ...(state === 'available' ? [] : [el('span', { class: 'veto-map-state' }, state)]),
            ),
          );
        }),
      ),
    ),
  );
}

function middle() {
  if (vetoing()) return veto();
  const t = turn();
  return el(
    'div',
    { 'data-testid': 'overview-middle', style: `--turn: hsl(${TEAM_ACCENTS[t ?? 0]})` },
    el('p', { class: 'middle-title' }, `Free players · ${free.length}`),
    el(
      'div',
      { class: 'free' },
      ...free.map((p) =>
        el('div', { 'data-testid': `captain-pick-player-${p.id}`, 'data-id': p.id }, card(p, 'var(--border)')),
      ),
    ),
  );
}

// Rebuilt on every pick: the extension sees the DOM change, as on the site, and puts the stats
// back from its cache.
function render() {
  app.replaceChildren(header(), el('div', { class: 'overview' }, panel(0), middle(), panel(1)));
}

function reset() {
  teams = [[PLAYERS[0]!], [PLAYERS[1]!]];
  free = PLAYERS.slice(2);
  bans = [];
  render();
}

// The rest of the pick in one go, in the snake order: straight to the veto.
function skipToVeto() {
  if (!free.length) return;
  while (free.length) teams[ORDER[8 - free.length]!]!.push(free.shift()!);
  render();
}

app.addEventListener('click', (e) => {
  const tile = (e.target as Element).closest<HTMLElement>('[data-testid^="veto-map-"]');
  if (tile) {
    if (tile.dataset.state !== 'available' || vetoDone()) return;
    bans.push(tile.dataset.map!);
    render();
    return;
  }
  const slot = (e.target as Element).closest<HTMLElement>('[data-testid^="captain-pick-player-"]');
  if (!slot) return;
  e.preventDefault(); // the name is a link to the player page
  const t = turn();
  const p = free.find((f) => f.id === slot.dataset.id);
  if (t == null || !p) return;
  free = free.filter((f) => f !== p);
  teams[t]!.push(p);
  render();
});

// Toolbar.
const queueSelect = document.getElementById('queue') as HTMLSelectElement;
queueSelect.append(...Object.keys(QUEUES).map((q) => new Option(q, q, false, q === queue)));
queueSelect.addEventListener('change', () => {
  queue = queueSelect.value as QueueKey;
  sessionStorage.setItem('demo-queue', queue);
  render();
});

// The cards keep their texts until their numbers change, so a new language needs a reload.
const langSelect = document.getElementById('lang') as HTMLSelectElement;
const lang = String(demoSettings.get().lang ?? 'auto');
langSelect.append(...['auto', ...LANGS].map((l) => new Option(l, l, false, l === lang)));
langSelect.addEventListener('change', async () => {
  await demoSettings.set({ lang: langSelect.value });
  location.reload();
});

// The popup's "Details on pick cards": the real popup can't reach this page's settings. Kept in step
// with a click on the numbers, which flips the same setting.
const detailsBox = document.getElementById('details') as HTMLInputElement;
detailsBox.checked = demoSettings.get().matchStatsDetails === true;
detailsBox.addEventListener('change', () => demoSettings.set({ matchStatsDetails: detailsBox.checked }));
demoSettings.onChange((changes) => {
  if ('matchStatsDetails' in changes) detailsBox.checked = changes.matchStatsDetails!.newValue === true;
});

document.getElementById('reset')!.addEventListener('click', reset);
document.getElementById('skip')!.addEventListener('click', skipToVeto);

// match-stats only runs on /matches/<id> (isMatchPage), and Vite prints the bare http://localhost:5190/.
if (!/^\/matches\/[^/]+\/?$/.test(location.pathname)) history.replaceState(null, '', '/matches/demo');

reset();
// A real context (it only needs browser.runtime.id from ./fake-browser): features add their
// listeners and timers through it.
matchStats(createCommon(new ContentScriptContext('demo')));
