import { log } from '@/utils/shared';
import type { Common } from './common';
import { ensureStyle, ensureTailwind } from './style';

// Match page (https://deafcs.net/matches/<id>), right after the match: the "Stats ready in 1:35"
// card takes the left column by itself (Bo1 Map in the Header has moved the map card out), and
// keeps the scoreboard narrow. The card goes; its label and time go into the header's status
// line, after "Competitive · Best of 1 · FRANKFURT #2", and follow the site's own countdown (the
// timer's text changes every second, which reruns check()). Bo1 Map in the Header then sees the
// column empty and gives the scoreboard the whole width (blocks marked MOVED don't keep it).
// Fixture: fixtures/stats-ready-in.html.

const COUNTDOWN = '[data-testid="stats-countdown"]';
const TIMER = '[role="timer"]';
const HEADER_FACTS = '[data-testid="match-header-facts"]'; // "Competitive · Best of 1 · FRANKFURT #2"

// On the card's block in the left column; bo1-header.ts skips blocks with it.
export const MOVED = 'data-deafcs-moved';
const CHIP = 'data-deafcs-stats-timer';
const STYLE_ID = 'deafcs-stats-timer';

const CSS = `[${MOVED}] { display: none !important; }`;

// The status line's 13px muted facts, then the time in the card's amber.
const CHIP_CLASS =
  'tools:inline-flex tools:items-baseline tools:gap-6 tools:text-[13px] tools:whitespace-nowrap tools:text-muted-fg';
const TIME_CLASS = 'tools:font-bold tools:tabular-nums tools:text-tac-amber';

function restore() {
  // Runs on every DOM change of the pages the feature isn't for: nothing to undo without its style,
  // which goes in before anything else the feature changes (see style.ts).
  const style = document.getElementById(STYLE_ID);
  if (!style) return;
  style.remove();
  for (const el of document.querySelectorAll(`[${CHIP}]`)) el.remove();
  for (const el of document.querySelectorAll(`[${MOVED}]`)) el.removeAttribute(MOVED);
}

export function statsTimer({ feature, isMatchPage }: Common) {
  function check() {
    const card = isMatchPage() ? document.querySelector(COUNTDOWN) : null;
    const time = card?.querySelector(TIMER)?.textContent?.trim();
    const facts = document.querySelector(HEADER_FACTS);
    // The card's block: the left column's child that holds it.
    const column = card?.closest('.grid.grid-cols-1');
    const block = column ? [...column.children].find((el) => el.contains(card!)) : undefined;
    if (!card || !time || !facts || !block) return restore();
    ensureStyle(STYLE_ID, CSS);
    ensureTailwind();

    for (const el of document.querySelectorAll(`[${MOVED}]`)) if (el !== block) el.removeAttribute(MOVED);
    if (!block.hasAttribute(MOVED)) block.setAttribute(MOVED, '');

    let chip = document.querySelector<HTMLElement>(`[${CHIP}]`);
    if (chip?.previousElementSibling !== facts) {
      chip?.remove();
      chip = document.createElement('span');
      chip.setAttribute(CHIP, '');
      chip.setAttribute('role', 'timer');
      chip.className = CHIP_CLASS;
      facts.after(chip);
    }
    // "Stats ready in", in the site's language (the card shows it in capitals with CSS).
    const label = (card.textContent ?? '').replace(time, '').replace(/\s+/g, ' ').trim();
    if (chip.firstChild?.textContent !== label || chip.lastElementChild?.textContent !== time) {
      const b = document.createElement('b');
      b.className = TIME_CLASS;
      b.textContent = time;
      chip.replaceChildren(label, b);
    }
  }

  feature('statsTimer', 'stats-timer', { check, onDisable: restore });
  log('stats-timer loaded');
}
