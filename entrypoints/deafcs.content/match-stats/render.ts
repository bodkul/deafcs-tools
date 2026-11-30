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

// Green at or above good, red at or below bad, plain in between.
export const toneOf = (value: number, bad: number, good: number) =>
  value >= good ? 'good' : value <= bad ? 'bad' : '';

// Builds an element. Strings go in as text, never as HTML: API values can't inject markup.
export function h(tag: string, attrs: Record<string, string>, ...children: (Node | string)[]) {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
  el.append(...children);
  return el;
}

// Writes only when something changed, so our own mutations don't loop the observer. The element
// is a child of host, at the end unless place puts it elsewhere in host.
export function put(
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

// A player's block and a team's averages, with texts in the picked language.
export function createRender(t: T) {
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

  // The player's block in host: the four numbers, and the details (shown on hover or in place).
  function renderForm(host: Element, kind: 'player' | 'row', queue: Queue, id: string, form: PlayerForm | undefined) {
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

  return { renderForm, renderTeamSummary };
}
