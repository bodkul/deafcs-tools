import { log } from '@/utils/shared';
import type { Common } from './common';
import { ensureStyle } from './style';

// Match history on a player page: https://deafcs.net/players/<id>. Each match is a
// "group/row" card; a cancelled one has a status badge instead of a score, in the site's language:
// "Cancelled", "Отменён", "Скасовано", "Cancelada" (es), "Cancelado" (pt).
const PLAYER_PAGE_PATH = /^\/players\//;
const ROW_SELECTOR = '.group\\/row';
const STATUS_SELECTOR = '.result-cell .result-status';
const CANCELLED_TEXT = /cancel|отмен|скасов/iu;
const HIDDEN_ATTR = 'data-deafcs-hidden';
const STYLE_ID = 'deafcs-hide-cancelled';
const CSS = `[${HIDDEN_ATTR}] { display: none !important; }`;

const isCancelled = (row: Element) =>
  [...row.querySelectorAll(STATUS_SELECTOR)].some((s) => CANCELLED_TEXT.test(s.textContent ?? ''));

function setHidden(row: Element, hidden: boolean) {
  if (hidden) {
    if (!row.hasAttribute(HIDDEN_ATTR)) row.setAttribute(HIDDEN_ATTR, '');
  } else if (row.hasAttribute(HIDDEN_ATTR)) {
    row.removeAttribute(HIDDEN_ATTR);
  }
}

function check() {
  // The site navigates without reloading, so rows hidden on a player page must come back elsewhere.
  if (!PLAYER_PAGE_PATH.test(location.pathname)) return restore();
  const rows = document.querySelectorAll(ROW_SELECTOR);
  if (!rows.length) return;
  ensureStyle(STYLE_ID, CSS);
  // Vue reuses row elements when paging, so every row is rechecked, not only new ones.
  for (const row of rows) setHidden(row, isCancelled(row));
}

function restore() {
  // Runs on every DOM change of the pages the feature isn't for: nothing to undo without its style,
  // which goes in before anything else the feature changes (see style.ts).
  const style = document.getElementById(STYLE_ID);
  if (!style) return;
  style.remove();
  for (const row of document.querySelectorAll(`[${HIDDEN_ATTR}]`)) row.removeAttribute(HIDDEN_ATTR);
}

export function hideCancelled({ feature }: Common) {
  feature('hideCancelled', 'hide-cancelled', {
    check,
    // characterData: Vue may patch the status text in place when the page of matches changes.
    observe: { childList: true, subtree: true, characterData: true },
    onDisable: restore,
  });

  log('hide-cancelled loaded');
}
