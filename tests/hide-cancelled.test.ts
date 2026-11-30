// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { hideCancelled } from '@/entrypoints/deafcs.content/hide-cancelled';
import { $$, mount, navigate, setSettings } from './dom';

// Match history on a player page: one "group/row" card per match, the status in the result cell.
const row = (status: string) =>
  `<div class="group/row"><div class="result-cell"><span class="result-status">${status}</span></div></div>`;
const HISTORY = [row('Cancelled'), row('13 : 7'), row('Отменён'), row('Скасовано'), row('Cancelada')].join('');

const hidden = () => $$('.group\\/row').map((el) => el.hasAttribute('data-deafcs-hidden'));

describe('Hide Cancelled Matches', () => {
  it('hides cancelled matches in any of the site languages', async () => {
    await mount('/players/76561198000000001', HISTORY, hideCancelled);
    expect(hidden()).toEqual([true, false, true, true, true]);
  });

  it('shows them again when turned off, or away from player pages', async () => {
    await mount('/players/76561198000000001', HISTORY, hideCancelled);
    await setSettings({ hideCancelled: false });
    expect(hidden()).toEqual([false, false, false, false, false]);

    await setSettings({ hideCancelled: true });
    expect(hidden()).toEqual([true, false, true, true, true]);
    await navigate('/play');
    expect(hidden()).toEqual([false, false, false, false, false]);
  });

  it('leaves other pages alone', async () => {
    await mount('/matches/abc', HISTORY, hideCancelled);
    expect(hidden()).toEqual([false, false, false, false, false]);
    expect(document.getElementById('deafcs-hide-cancelled')).toBeNull();
  });
});
