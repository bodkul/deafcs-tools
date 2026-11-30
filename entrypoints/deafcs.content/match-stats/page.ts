import type { Queue } from './api';

// What the match page shows: its queue, its players and the veto's maps.
export const HEADER_FACTS = '[data-testid="match-header-facts"]'; // "Competitive · Best of 1 · FRANKFURT #2"
export const PRO_BADGE = '[data-queue-variant="Pro"]'; // next to the header facts
export const TEAM_SELECTORS = ['[data-testid="overview-team-1"]', '[data-testid="overview-team-2"]'];
export const MIDDLE = '[data-testid="overview-middle"]'; // free players while captains pick
export const PICK_CARD = '[data-testid^="captain-pick-player-"]';
export const VETO_MAP = '[data-testid^="veto-map-"]';
export const PLAYER_LINK = 'a[href^="/players/"]';
// The pick and veto panels are gone once the server is up; the scoreboard tab (one tbody per
// team, the player in the first, sticky cell) is all that lists the players then, and still does
// once the match is over.
export const BOARD_ROW = '[id$="-content-scoreboard"] tbody > tr';

// Queue of the match on this page, or null when the header is not there (yet) or unknown.
export function matchQueue(): Queue | null {
  const facts = document.querySelector(HEADER_FACTS);
  if (!facts) return null;
  const type = (facts.textContent ?? '').split('·')[0]!.trim().toLowerCase();
  if (type === 'competitive') return document.querySelector(PRO_BADGE) ? 'pro' : 'competitive';
  if (type === 'wingman' || type === 'duel') return type;
  return null;
}

export const steamIdOf = (link: Element) => link.getAttribute('href')!.match(/^\/players\/(\d{17})/)?.[1];

export const idsIn = (root: Element | null): string[] =>
  root ? [...new Set([...root.querySelectorAll(PLAYER_LINK)].map(steamIdOf).filter((id): id is string => !!id))] : [];

// Name cells of the scoreboard with their player's Steam ID.
export function boardCells() {
  return [...document.querySelectorAll<HTMLTableRowElement>(BOARD_ROW)].flatMap((row) => {
    const cell = row.cells[0];
    const link = cell?.querySelector(PLAYER_LINK);
    const id = link && steamIdOf(link);
    return cell && id ? [{ cell, id }] : [];
  });
}

// "de_mirage" from the tile's poster, /img/maps/screenshots/de_mirage.webp.
export const mapOf = (tile: Element) =>
  tile
    .querySelector('img')
    ?.getAttribute('src')
    ?.match(/\/([\w-]+)\.\w+(?:\?|$)/)?.[1];

// Tag ("PT"), name and color of each team, as the site shows them: the tag on the pick ledger,
// the color in the team panel's --accent (an "h s% l%" triple). Falls back to 1/2 and white.
export function teamLabels() {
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
