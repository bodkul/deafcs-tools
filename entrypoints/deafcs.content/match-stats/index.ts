import { SETTINGS } from '@/utils/settings';
import { log } from '@/utils/shared';
import type { Common } from '../common';
import { ensureStyle, ensureTailwind } from '../style';
import { createForms, type Queue } from './api';
import { CSS, DETAILS, MARK, STYLE_ID } from './css';
import {
  boardCells,
  HEADER_FACTS,
  idsIn,
  MIDDLE,
  matchQueue,
  PICK_CARD,
  PLAYER_LINK,
  steamIdOf,
  TEAM_SELECTORS,
  VETO_MAP,
} from './page';
import { createRender, DETAILS_CLASS, h, POP_CLASS } from './render';
import { createVeto } from './veto';

// Recent form of the match players, from csdeaf.com (which reads the deafcs.net API): K/D, ADR,
// win and headshot rate on every player card from the captain pick through the veto (free players
// and team panels) and under every player on the scoreboard (warmup, live and after the match is
// over), and each team's win rate, K/D and ADR on every map of the map veto (team 1 on
// the left of the tile, team 2 on the right). Counted over the newest 30 matches in the queue of
// this match (Competitive, Pro, Wingman and Duel apart); maps over the newest 100, roles over all
// of the player's matches. Also: each player's roles (sniper, entry,
// clutcher, support, anchor, worked out by the server) under their stats, the team's averages
// under its panel header, and on the veto the map each team should ban or keep.
// Modules: api.ts (forms from csdeaf.com, cached), page.ts (what the page shows), render.ts (a
// player's block, a team's averages), veto.ts (the map tiles), css.ts.

function restore() {
  // Runs on every DOM change of the pages the feature isn't for: nothing to undo without its style,
  // which goes in before anything else the feature changes (see style.ts).
  const style = document.getElementById(STYLE_ID);
  if (!style) return;
  style.remove();
  document.documentElement.removeAttribute(DETAILS);
  for (const el of document.querySelectorAll(`[${MARK}]`)) el.remove();
}

export function matchStats({ ctx, feature, anchor, t, isMatchPage, onSettings }: Common) {
  const { formOf, load } = createForms();
  const { renderForm, renderTeamSummary } = createRender(t);
  const { renderVeto } = createVeto(t);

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
      SETTINGS.matchStatsDetails.setValue(!details);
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
      pop = h('div', { [MARK]: 'pop', class: POP_CLASS }) as HTMLElement;
      document.body.appendChild(pop);
    }
    popFor = block;
    const copy = source.cloneNode(true) as Element;
    copy.className = DETAILS_CLASS.pop; // shown, and without the in-place card's own frame
    pop.replaceChildren(copy);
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

  function renderPick(queue: Queue) {
    for (const card of document.querySelectorAll<HTMLElement>(PICK_CARD)) {
      const id = card.dataset.testid!.slice('captain-pick-player-'.length);
      const host = card.querySelector('.draft-player-card') || card.firstElementChild;
      if (host) renderForm(host, 'player', queue, id, formOf(queue, id));
    }
  }

  // Picked players, in their team's panel: the same cards as on the pick, from the first pick
  // through the veto.
  function renderTeams(queue: Queue, teams: string[][]) {
    TEAM_SELECTORS.forEach((sel, i) => {
      for (const card of document.querySelectorAll(`${sel} .draft-player-card`)) {
        const link = card.querySelector(PLAYER_LINK);
        const id = link && steamIdOf(link);
        if (id) renderForm(card, 'player', queue, id, formOf(queue, id));
      }
      const panel = document.querySelector(sel);
      const forms = teams[i]!.map((id) => formOf(queue, id));
      if (panel) renderTeamSummary(queue, panel, forms);
    });
  }

  function renderBoard(queue: Queue, cells: { cell: Element; id: string }[]) {
    for (const { cell, id } of cells) renderForm(cell, 'row', queue, id, formOf(queue, id));
  }

  function check() {
    if (!isMatchPage()) return restore();
    const queue = matchQueue();
    // Every match page has the header facts, and they name a queue the stats know.
    const facts = !!document.querySelector(HEADER_FACTS);
    anchor('match-stats', 'header-facts', facts);
    anchor('match-stats', 'queue', !facts || !!queue);
    const picking = document.querySelector(PICK_CARD);
    const veto = document.querySelector(VETO_MAP);
    const board = boardCells();
    const teams = TEAM_SELECTORS.map((sel) => idsIn(document.querySelector(sel)));
    if (!queue || (!picking && !veto && !board.length && !teams.flat().length)) return;

    const all = [...new Set([...teams.flat(), ...idsIn(document.querySelector(MIDDLE)), ...board.map((b) => b.id)])];
    load(queue, all, check);

    ensureStyle(STYLE_ID, CSS);
    ensureTailwind();
    document.documentElement.toggleAttribute(DETAILS, details);
    if (picking) renderPick(queue);
    renderTeams(queue, teams);
    if (veto && teams.every((ids) => ids.length))
      renderVeto(
        queue,
        teams.map((ids) => ids.map((id) => formOf(queue, id))),
      );
    if (board.length) renderBoard(queue, board);
  }

  feature('matchStats', 'match-stats', {
    check,
    observe: { childList: true, subtree: true, attributes: true, attributeFilter: ['data-state'] },
    onDisable: restore,
  });

  log('match-stats loaded');
}
