import type { StringKey } from '@/utils/i18n';
import type { Common } from '../common';
import { type MapRecord, type PlayerForm, QUEUE_NAMES, type Queue } from './api';
import { MARK } from './css';

export type T = Common['t'];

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

export const pct = (part: number, whole: number) => Math.round((part * 100) / whole);

// Green at or above good, red at or below bad, plain ('') in between: a color class.
export const toneOf = (value: number, bad: number, good: number) =>
  value >= good ? 'tools:text-good' : value <= bad ? 'tools:text-bad' : '';

// The text of our blocks: the site's muted color, figures of equal width, on one line.
const TEXT =
  'tools:font-ui tools:text-[12px]/[1.2] tools:font-medium tools:tabular-nums tools:text-muted-fg tools:whitespace-nowrap';

// A player's block: the four main numbers, then the details (matches counted and the ELO they
// brought, the most played maps, the role scores). The details show in place while they are on (a
// click on the numbers), else in a card while the pointer is on the block.
// On a pick card: a line of its own under the card's row (css.ts lets the card wrap). No max-width:
// it caps the 100% basis, and then the line fits next to the name (which shrinks to nothing) and
// never wraps. On the scoreboard's name cell (220px, 110px on phones): one thin line under the
// player, so the row barely grows, past the report button's spacer (20px + 4px gap) so it starts at
// the avatar; the top margin clears the career level badge, which hangs 6px below the avatar.
const BLOCK = {
  player: `tools:flex tools:flex-[0_0_100%] tools:flex-col tools:gap-5 tools:mt-5 ${TEXT}`,
  row: `tools:flex tools:flex-[0_0_100%] tools:flex-col tools:gap-5 tools:mt-6 tools:ml-24 tools:max-md:ml-0 ${TEXT}`,
};

// The details card, on top of everything, under (or over) the hovered block (index.ts).
export const POP_CLASS = `tools:fixed tools:z-[2147483000] tools:box-border tools:m-0 tools:p-8 tools:border tools:border-line tools:rounded-[8px] tools:bg-pop tools:shadow-[0_10px_30px_-8px_rgb(0_0_0/0.6)] tools:pointer-events-none ${TEXT}`;

// The details. Their width decides the role labels (roleCells): the container is the details, not
// the roles grid, as a container query can't style the container itself.
const DETAILS_BASE = 'details tools:@container tools:flex-col tools:gap-5';
export const DETAILS_CLASS = {
  // In place while they are on (DETAILS on <html>, see css.ts): a card of its own under the
  // numbers, like the one on hover.
  player: `${DETAILS_BASE} tools:hidden tools:[[data-deafcs-stats-details]_&]:flex tools:p-6 tools:border tools:border-line tools:rounded-[6px] tools:bg-fg/3`,
  // The scoreboard: in the card on hover only.
  row: `${DETAILS_BASE} tools:hidden`,
  // A copy of a block's details in the card.
  pop: `${DETAILS_BASE} tools:flex`,
};

// The four numbers on one thin line, on the pick cards and on the scoreboard alike. On the
// scoreboard, one line whatever the cell's width (it is narrower on some matches): spread over it,
// tight; wrapped only on phones. "stats": index.ts finds the strip by it.
const STATS = {
  player: 'stats tools:flex tools:justify-between tools:gap-x-4 tools:max-w-190 tools:cursor-pointer',
  row: 'stats tools:flex tools:justify-between tools:gap-x-4 tools:max-w-190 tools:max-md:flex-wrap tools:max-md:justify-start tools:max-md:gap-x-6',
};
const LABEL = 'tools:text-[8.5px] tools:font-semibold tools:tracking-[0.03em] tools:uppercase';

// Team averages under the panel header (name, average ELO), above the slot pips.
const TEAM =
  'tools:flex tools:flex-wrap tools:gap-x-8 tools:-mt-6 tools:mb-10 tools:font-ui tools:text-[12px]/[1.25] tools:font-medium tools:tabular-nums tools:text-muted-fg';

// Builds an element. Strings go in as text, never as HTML: API values can't inject markup.
export function h(tag: string, attrs: Record<string, string>, ...children: (Node | string)[]) {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
  el.append(...children);
  return el;
}

// Writes only when something changed, so our own mutations don't loop the observer. The element
// is a child of host, at the end unless place puts it elsewhere in host; className: its look.
export function put(
  host: Element,
  kind: string,
  className: string,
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
  if (el.className !== className) el.className = className;
  if (el.dataset.key === key) return;
  el.dataset.key = key;
  el.replaceChildren(...content);
  el.title = title;
}

// A player's block and a team's averages, with texts in the picked language.
export function createRender(t: T) {
  // Matches counted with their wins and losses, and the ELO they brought.
  function metaLine(form: PlayerForm) {
    const elo = form.eloChange;
    return h(
      'div',
      { class: 'meta tools:flex tools:justify-between tools:gap-6 tools:px-2 tools:text-[11px]' },
      h('span', {}, `${t('statsMatches', { count: form.matches })} · ${form.wins}W ${form.matches - form.wins}L`),
      ...(elo == null
        ? []
        : [
            h(
              'span',
              {
                class: `tools:font-bold ${elo > 0 ? 'tools:text-good' : elo < 0 ? 'tools:text-bad' : ''}`,
                title: t('statsEloTitle'),
              },
              `ELO ${elo > 0 ? '+' : elo < 0 ? '−' : '±'}${Math.abs(elo)}`,
            ),
          ]),
    );
  }

  // On the cards the strip says how to show the details in place; the scoreboard shows them on
  // hover only.
  function statsGrid(form: PlayerForm, kind: 'player' | 'row') {
    if (!form.matches) return h('div', { class: STATS[kind] }, h('span', {}, '—'));
    const hs = form.headshotRate == null ? '—' : `${form.headshotRate}%`;
    const kd = Number(form.kd);
    const adr = Math.round(form.adr);
    const wr = pct(form.wins, form.matches);
    const stat = (value: string, label: string, tone = '') =>
      h(
        'span',
        { class: 'tools:flex tools:items-baseline tools:gap-2' },
        h('b', { class: `tools:text-[11.5px]/[1.15] tools:font-bold ${tone || 'tools:text-fg'}` }, value),
        h('span', { class: `${LABEL} tools:opacity-80` }, label),
      );
    return h(
      'div',
      kind === 'player' ? { class: STATS[kind], title: t('statsDetailsHint') } : { class: STATS[kind] },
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
  // Four to a row (the pool of eight on two), each a tile of its own like the role cells: short
  // name and matches on top, K/D under them. A map's numbers stay together and apart from the next
  // map's (on one line, "ANC 19 0.70 ANU 20 0.55" read as a jumble), and a tile needs ~40px, so
  // four fit on every card.
  function mapsGrid(form: PlayerForm) {
    const tile =
      'tools:grid tools:grid-cols-[auto_auto] tools:justify-center tools:items-baseline tools:gap-x-3 tools:pt-2 tools:pb-3 tools:rounded-[4px] tools:bg-fg/5';
    const name = (map: string) =>
      h('span', { class: 'n tools:text-fg tools:text-[9.5px] tools:font-bold tools:tracking-[0.03em]' }, shortMap(map));
    const count = (n: number) => h('span', { class: 'tools:text-[9.5px] tools:opacity-60' }, String(n));
    const value = 'tools:col-span-full tools:text-[12px] tools:text-center';
    return [
      h(
        'div',
        { class: 'maps tools:grid tools:grid-cols-4 tools:gap-3' },
        ...playerMaps(form).map(({ map, record: m }) => {
          if (!m?.matches) {
            return h(
              'span',
              { class: `${tile} tools:opacity-45`, title: `${map}: ${t('statsNoMapMatches')}` },
              name(map),
              count(0),
              h('b', { class: `${value} tools:font-medium tools:text-fg` }, '0.00'),
            );
          }
          const kd = m.kills == null ? null : m.deaths ? m.kills / m.deaths : m.kills;
          const rate = pct(m.wins, m.matches);
          const line = t('statsMapLine', { rate, wins: m.wins, matches: m.matches });
          const tone = (kd == null ? toneOf(rate, 45, 55) : toneOf(kd, 0.9, 1.1)) || 'tools:text-fg';
          return h(
            'span',
            { class: tile, title: `${m.map}: ${line}${kd == null ? '' : `, K/D ${kd.toFixed(2)}`}` },
            name(m.map),
            count(m.matches),
            h('b', { class: `${value} tools:font-bold ${tone}` }, kd == null ? `${rate}%` : kd.toFixed(2)),
          );
        }),
      ),
    ];
  }

  // Every role's score, one cell each in the role's color, the player's roles (50 and up) standing
  // out. An older API sends only the roles: those alone, without a score. Full names ("CLUTCHER")
  // need ~50px a cell: short ones below that (a free player's card), all five on one row. The
  // hover card (282px inside) and the team panels keep the full names.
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
            class: `role tools:flex tools:flex-col tools:items-center tools:pt-2 tools:pb-3 tools:rounded-[4px] tools:text-(--role) ${
              on ? 'on tools:bg-(--role)/20' : 'tools:bg-(--role)/8 tools:opacity-60'
            }`,
            style: `--role:${known.color}`,
            title: score == null ? t(known.hint) : `${t(known.hint)} (${score}/100)`,
          },
          h(
            'span',
            { class: 'tools:text-[8.5px] tools:font-bold tools:tracking-[0.03em] tools:uppercase' },
            h('span', { class: 'full tools:[@container(max-width:262px)]:hidden' }, role),
            h('span', { class: 'tools:hidden tools:[@container(max-width:262px)]:inline' }, known.short),
          ),
          ...(score == null ? [] : [h('b', { class: 'tools:text-[12px] tools:font-bold' }, String(score))]),
        ),
      ];
    });
    return cells.length
      ? [h('div', { class: 'tools:grid tools:grid-cols-[repeat(auto-fit,minmax(30px,1fr))] tools:gap-3' }, ...cells)]
      : [];
  }

  // The player's block in host: the four numbers, and the details (shown on hover or in place).
  function renderForm(host: Element, kind: 'player' | 'row', queue: Queue, id: string, form: PlayerForm | undefined) {
    if (!form) return;
    // No title over the details card: the card says the same. Only "no matches" needs saying.
    const title = form.matches ? '' : t('statsNoMatches', { queue: QUEUE_NAMES[queue] });
    const content = form.matches
      ? [
          statsGrid(form, kind),
          h('div', { class: DETAILS_CLASS[kind] }, metaLine(form), ...mapsGrid(form), ...roleCells(form)),
        ]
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
    put(host, kind, BLOCK[kind], key, content, title);
  }

  // Averages of a team's players with matches in the queue, under the panel header.
  function renderTeamSummary(queue: Queue, panel: Element, teamForms: (PlayerForm | undefined)[]) {
    const header = panel.querySelector('h3')?.parentElement?.parentElement;
    if (!header || header.parentElement !== panel) return;
    const forms = teamForms.filter((f): f is PlayerForm => !!f?.matches);
    if (!forms.length) {
      panel.querySelector(`:scope > [${MARK}="team"]`)?.remove();
      return;
    }
    const avg = (pick: (f: PlayerForm) => number) => forms.reduce((sum, f) => sum + pick(f), 0) / forms.length;
    const matches = forms.reduce((sum, f) => sum + f.matches, 0);
    const wins = forms.reduce((sum, f) => sum + f.wins, 0);
    const stat = (value: string, label: string) =>
      h('span', {}, h('b', { class: 'tools:text-fg tools:font-semibold' }, value), ` ${label}`);
    const kd = avg((f) => Number(f.kd)).toFixed(2);
    const adr = String(Math.round(avg((f) => f.adr)));
    const wr = `${pct(wins, matches)}%`;
    put(
      panel,
      'team',
      TEAM,
      `${queue}:${forms.length}:${kd}:${adr}:${wr}`,
      [stat(kd, 'K/D'), stat(adr, 'ADR'), stat(wr, 'WR')],
      t('statsTeamTitle', { count: forms.length, queue: QUEUE_NAMES[queue] }),
      (el) => header.after(el),
    );
  }

  return { renderForm, renderTeamSummary };
}
