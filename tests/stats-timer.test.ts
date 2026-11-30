// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { statsTimer } from '@/entrypoints/deafcs.content/stats-timer';
import { $, mount, navigate, setSettings, settle } from './dom';

// Match page right after the match: the header's status line, and the "Stats ready in" card in the
// left column (a block of its own), the scoreboard beside it.
const PAGE = `
  <section><div><div><div data-testid="match-header-facts">Competitive · Best of 1 · FRANKFURT #2</div></div></div></section>
  <div class="grid grid-cols-1">
    <div id="block"><div data-testid="stats-countdown"><span>Stats ready in</span> <span role="timer">1:35</span></div></div>
  </div>
  <table id="scoreboard"></table>`;

const chip = () => $('[data-deafcs-stats-timer]');

describe('Stats Timer in the Header', () => {
  it("moves the countdown into the header's status line and hides its card", async () => {
    await mount('/matches/abc', PAGE, statsTimer);
    expect(chip()?.previousElementSibling).toBe($('[data-testid="match-header-facts"]'));
    expect(chip()?.firstChild?.textContent).toBe('Stats ready in');
    expect(chip()?.querySelector('b')?.textContent).toBe('1:35');
    expect($('#block')!.hasAttribute('data-deafcs-moved')).toBe(true);
  });

  it("follows the site's countdown", async () => {
    await mount('/matches/abc', PAGE, statsTimer);
    $('[data-testid="stats-countdown"] [role="timer"]')!.textContent = '1:34'; // the chip is a timer too
    await settle();
    expect(chip()?.querySelector('b')?.textContent).toBe('1:34');
  });

  it('puts everything back once the stats are ready, when turned off, or on another page', async () => {
    await mount('/matches/abc', PAGE, statsTimer);
    $('[data-testid="stats-countdown"]')!.remove();
    await settle();
    expect(chip()).toBeNull();
    expect($('#block')!.hasAttribute('data-deafcs-moved')).toBe(false);

    await mount('/matches/abc', PAGE, statsTimer);
    await setSettings({ statsTimer: false });
    expect(chip()).toBeNull();

    await mount('/matches/abc', PAGE, statsTimer);
    await navigate('/play');
    expect(chip()).toBeNull();
    expect(document.getElementById('deafcs-stats-timer')).toBeNull();
  });
});
