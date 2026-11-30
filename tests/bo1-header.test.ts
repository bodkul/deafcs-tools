// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { bo1Header } from '@/entrypoints/deafcs.content/bo1-header';
import { $, mount, setSettings } from './dom';

// Match page: the header (status line, score box) and the two columns: the map's card on the left
// (a 16:5 poster), the scoreboard on the right.
const page = (bestOf: number, left = '') => `
  <section>
    <div id="header">
      <div><div data-testid="match-header-facts">Competitive · Best of ${bestOf} · FRANKFURT #2</div><div></div></div>
      <div data-testid="match-header-box"></div>
    </div>
  </section>
  <div id="columns" class="grid">
    <div id="column">
      <div id="slot"><div class="flex flex-col gap-3">
        <div class="aspect-[16/5]"><img src="/_ipx/w_400/img/maps/screenshots/de_mirage.webp"></div>
      </div></div>
      ${left}
    </div>
    <div><table></table></div>
  </div>`;

const mark = (id: string) => $(`#${id}`)!.getAttribute('data-deafcs-bo1');

describe('Bo1 Map in the Header', () => {
  it('puts the map behind the header, and gives the scoreboard the width', async () => {
    await mount('/matches/abc', page(1), bo1Header);
    expect(mark('header')).toBe('header');
    expect(mark('slot')).toBe('hidden');
    expect(mark('column')).toBe('hidden');
    expect(mark('columns')).toBe('wide');
    expect(document.documentElement.style.getPropertyValue('--deafcs-bo1-map')).toContain(
      '/img/maps/screenshots/de_mirage.webp',
    );
  });

  it('keeps the left column while something else is in it', async () => {
    await mount('/matches/abc', page(1, '<div><p>Connect in 0:45</p></div>'), bo1Header);
    expect(mark('slot')).toBe('hidden');
    expect(mark('column')).toBeNull();
    expect(mark('columns')).toBeNull();
  });

  it('leaves a Bo3 alone', async () => {
    await mount('/matches/abc', page(3), bo1Header);
    expect(mark('header')).toBeNull();
    expect(mark('slot')).toBeNull();
  });

  it('puts everything back when turned off', async () => {
    await mount('/matches/abc', page(1), bo1Header);
    await setSettings({ bo1Header: false });
    expect(mark('header')).toBeNull();
    expect(mark('column')).toBeNull();
    expect(document.documentElement.style.getPropertyValue('--deafcs-bo1-map')).toBe('');
  });
});
