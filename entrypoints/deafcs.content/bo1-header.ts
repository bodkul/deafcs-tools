import { log } from '@/utils/shared';
import type { Common } from './common';
import { ensureStyle, ensureTailwind } from './style';
import { MOVED } from './stats-timer';

// Best of 1 on a match page (https://deafcs.net/matches/<id>): the one map's card in the left
// column (poster, status badge, score) says what the header already says. Its poster goes behind
// the top of the header (teams, score, captain pick and map veto, fading out under the veto: the
// clips and the server bar below keep the site's background), and the card
// goes. Where the left column has nothing else left (the connect countdown is gone once the match
// is live), the column goes too and the scoreboard takes the whole width. The match rewards of a
// match you played (ELO, XP) would keep it: they go to the header instead, as a button by the
// queue badge that opens the site's own rewards card (Details, Open Career) over the page.
// Fixtures: fixtures/match-live.html, fixtures/match-competitive-warmup.html,
// fixtures/match-finished-rewards.html.

const HEADER_BOX = '[data-testid="match-header-box"]'; // the score box, in the header's top block
const HEADER_FACTS = '[data-testid="match-header-facts"]'; // "Competitive · Best of 1 · FRANKFURT #2"
// A map's card: a 16:5 poster over the score, one per map of the match.
const MAP_POSTER = '.aspect-\\[16\\/5\\]';
const POSTER_IMG = ':scope > img[src*="/img/maps/screenshots/"]';
// Match rewards, in the left column of a match you played: "ELO -216", " +100 XP ".
const REWARDS = '[data-test="career-match-rewards"]';
const REWARDS_PARTS = ['[data-test="career-rewards-rating"]', '[data-test="career-xp-total"]'];
// Their line in the card: a button that folds the details in and out (and a hover card of them).
const REWARDS_SUMMARY = '[data-test="career-rewards-summary"]';
// In the header's top block: the status line, then on its right the queue badge's group.
const HEADER_ACTIONS = ':scope > :first-child > :last-child';
const POP_WIDTH = 360;

const MARK = 'data-deafcs-bo1';
const MAP_VAR = '--deafcs-bo1-map';
const POP_TOP = '--deafcs-bo1-pop-top';
const POP_LEFT = '--deafcs-bo1-pop-left';
const STYLE_ID = 'deafcs-bo1-header';

const CSS = `
  /* The header's top block (the <section>'s first child: status, teams, score, captain pick, map
     veto). The poster at z-index -1 sits over the section's background and under the block's
     content; the section ("overflow-hidden rounded-2xl") clips it to its top corners. Darkened
     enough for the losing team's grey name and the queue badge (sides darker, where they are),
     and faded out over the last third, into the section's own background. */
  [${MARK}="header"] { position: relative; isolation: isolate; }
  [${MARK}="header"]::before {
    content: "";
    position: absolute;
    inset: 0;
    z-index: -1;
    background:
      linear-gradient(90deg, rgb(10 10 12 / 0.35), transparent 30% 70%, rgb(10 10 12 / 0.35)),
      linear-gradient(180deg, rgb(10 10 12 / 0.68), rgb(10 10 12 / 0.8)),
      var(${MAP_VAR}) center 35% / cover no-repeat;
    mask-image: linear-gradient(180deg, #000 60%, transparent);
    pointer-events: none;
  }
  /* Open: the left column (with only the rewards card left in it) over the page, under the button. */
  [${MARK}="float"] {
    display: block !important;
    position: fixed !important;
    z-index: 60;
    top: var(${POP_TOP});
    left: var(${POP_LEFT});
    width: ${POP_WIDTH}px;
  }
  [${MARK}="float"] ${REWARDS_SUMMARY} { display: none !important; }
  [${MARK}="float"] > ${REWARDS} {
    background: hsl(var(--background));
    box-shadow: 0 12px 32px -8px rgb(0 0 0 / 0.7);
  }
  [${MARK}="hidden"] { display: none !important; }
  [${MARK}="wide"] { grid-template-columns: minmax(0, 1fr) !important; }
`;

// The rewards button: the site's own ELO and XP spans (their colors), on a quiet chip.
const REWARDS_BUTTON =
  'tools:inline-flex tools:items-center tools:gap-8 tools:h-28 tools:px-10 tools:border tools:border-tac-amber/32 tools:rounded-[6px] tools:bg-[rgb(10_10_12/0.55)] tools:text-[12px] tools:whitespace-nowrap tools:cursor-pointer tools:hover:bg-white/6 tools:aria-expanded:bg-white/6';

// Sets or clears a mark, touching the element only when it changes.
function mark(el: Element, value: string | null) {
  if (value === null) {
    if (el.hasAttribute(MARK)) el.removeAttribute(MARK);
  } else if (el.getAttribute(MARK) !== value) {
    el.setAttribute(MARK, value);
  }
}

function restore() {
  // Runs on every DOM change of the pages the feature isn't for: nothing to undo without its style,
  // which goes in before anything else the feature changes (see style.ts).
  const style = document.getElementById(STYLE_ID);
  if (!style) return;
  style.remove();
  for (const name of [MAP_VAR, POP_TOP, POP_LEFT]) document.documentElement.style.removeProperty(name);
  for (const el of document.querySelectorAll(`[${MARK}="rewards"]`)) el.remove();
  for (const el of document.querySelectorAll(`[${MARK}]`)) el.removeAttribute(MARK);
}

// "Best of 1" (or the site's language): the number in the second fact. Unknown (no header, no
// number) counts as a yes: the one map card decides then.
function isBestOf1() {
  const facts = document.querySelector(HEADER_FACTS)?.textContent ?? '';
  const n = facts.split('·')[1]?.match(/\d+/)?.[0];
  return n === undefined || n === '1';
}

export function bo1Header({ ctx, feature, anchor, isMatchPage }: Common) {
  let open = false; // the rewards card shown over the page

  function check() {
    const box = document.querySelector(HEADER_BOX);
    if (isMatchPage()) anchor('bo1-header', 'header-box', !!box); // on every match page
    const posters = [...document.querySelectorAll(MAP_POSTER)].filter((p) => p.querySelector(POSTER_IMG));
    if (!isMatchPage() || !box || posters.length !== 1 || !isBestOf1()) {
      open = false;
      return restore();
    }
    const poster = posters[0]!;
    // The card, and the block that holds it in the left column (with the column's gap).
    const slot = poster.closest('.flex.flex-col.gap-3')?.parentElement;
    const column = slot?.parentElement;
    if (!slot || !column) return restore();
    ensureStyle(STYLE_ID, CSS);
    ensureTailwind();

    // The card's poster is 400 or 800px wide (/_ipx/w_400/…), blurry across the header: the
    // site's resizer at 1600px (1600×856, ~185 KB), the original (2336×1250, ~360 KB) on 2x screens.
    const img = poster.querySelector<HTMLImageElement>(POSTER_IMG)!;
    const path = img.getAttribute('src')!.match(/\/img\/maps\/screenshots\/[\w-]+\.\w+/)?.[0];
    const url = path
      ? `image-set(url("/_ipx/w_1600${path}") 1x, url("${path}") 2x)`
      : `url("${(img.currentSrc || img.src).replace(/["\\]/g, '')}")`;
    if (document.documentElement.style.getPropertyValue(MAP_VAR) !== url) {
      document.documentElement.style.setProperty(MAP_VAR, url);
    }
    const header = box.closest('section > *');
    if (header) mark(header, 'header');

    mark(slot, 'hidden');
    // Nothing else in the left column but the rewards: the scoreboard gets its width. By content,
    // not by size: a hidden column has no size, and the countdown may come back into it. Empty
    // blocks hold only Vue's comment placeholders.
    const rewards = column.querySelector(`:scope > ${REWARDS}`);
    // Blocks another feature moved into the header (Stats Timer in the Header) don't count.
    const others = [...column.children].some(
      (el) => el !== slot && el !== rewards && el.childElementCount > 0 && !el.hasAttribute(MOVED),
    );
    const actions = header?.querySelector(HEADER_ACTIONS);
    const button = others || !rewards || !actions ? null : rewardsButton(rewards, actions);
    if (!button) {
      document.querySelector(`[${MARK}="rewards"]`)?.remove();
      open = false;
    }
    const keep = others || (!!rewards && !button); // the column stays where it is
    mark(column, keep ? null : open ? 'float' : 'hidden');
    if (column.parentElement) mark(column.parentElement, keep ? null : 'wide');
  }

  // The button in the header: the rewards card's ELO and XP, copied again whenever they change.
  function rewardsButton(rewards: Element, actions: Element) {
    let button = document.querySelector<HTMLButtonElement>(`[${MARK}="rewards"]`);
    if (!button || button.parentElement !== actions) {
      button?.remove();
      button = document.createElement('button');
      button.type = 'button';
      button.setAttribute(MARK, 'rewards');
      button.className = REWARDS_BUTTON;
      actions.prepend(button);
    }
    const parts = REWARDS_PARTS.map((sel) => rewards.querySelector(sel)).filter((el): el is Element => !!el);
    const key = parts.map((el) => `${el.className}|${el.textContent?.trim()}`).join('/');
    if (button.dataset.key !== key) {
      button.dataset.key = key;
      button.replaceChildren(
        ...parts.map((el) => {
          const copy = el.cloneNode(true) as Element;
          copy.removeAttribute('data-test');
          return copy;
        }),
      );
      // "Match Rewards", in the site's language: the card's heading.
      button.title = rewards.firstElementChild?.textContent?.trim() ?? '';
    }
    if (button.getAttribute('aria-expanded') !== String(open)) button.setAttribute('aria-expanded', String(open));
    return button;
  }

  function setOpen(value: boolean) {
    if (open === value) return;
    open = value;
    const button = document.querySelector(`[${MARK}="rewards"]`);
    if (open && button) {
      const r = button.getBoundingClientRect();
      const left = Math.max(8, Math.min(r.right - POP_WIDTH, innerWidth - POP_WIDTH - 8));
      document.documentElement.style.setProperty(POP_TOP, `${Math.round(r.bottom + 8)}px`);
      document.documentElement.style.setProperty(POP_LEFT, `${Math.round(left)}px`);
    }
    check();
    // The card opens with its details (the ELO before and after, XP by source) unfolded: its
    // summary line, the toggle, is hidden there (the button in the header says the same), so it is
    // clicked for them, once; they stay unfolded.
    const summary = document.querySelector<HTMLElement>(`[${MARK}="float"] ${REWARDS_SUMMARY}`);
    if (open && summary?.getAttribute('aria-expanded') === 'false') summary.click();
  }

  // The button opens and closes the card. A click elsewhere (not in the card), Escape, or a
  // scroll of the page (the card stays put while the button moves away) closes it.
  ctx.addEventListener(document, 'click', (e) => {
    if (!isOn() || !(e.target instanceof Element)) return;
    if (e.target.closest(`[${MARK}="rewards"]`)) return setOpen(!open);
    if (open && !e.target.closest(`[${MARK}="float"]`)) setOpen(false);
  });
  ctx.addEventListener(document, 'keydown', (e) => {
    if (e.key === 'Escape' && open && isOn()) setOpen(false);
  });
  ctx.addEventListener(
    window,
    'scroll',
    (e) => {
      if (open && !(e.target instanceof Element && e.target.closest(`[${MARK}="float"]`))) setOpen(false);
    },
    { capture: true },
  );

  const isOn = feature('bo1Header', 'bo1-header', {
    check,
    onDisable: () => {
      open = false;
      restore();
    },
  });
  log('bo1-header loaded');
}
