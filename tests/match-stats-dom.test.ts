// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PlayerForm } from '@/entrypoints/deafcs.content/match-stats/api';
import { matchStats } from '@/entrypoints/deafcs.content/match-stats';
import { createRender } from '@/entrypoints/deafcs.content/match-stats/render';
import { translate } from '@/utils/i18n';
import { $, $$, mount, settle } from './dom';

const A = '76561198000000001';
const B = '76561198000000002';

// Made-up forms, as api.csdeaf.com answers them.
const form = (steamId: string, over: Partial<PlayerForm> = {}): PlayerForm => ({
  steamId,
  matches: 20,
  wins: 12,
  kd: 1.25,
  adr: 60.4,
  headshotRate: 48,
  maps: [{ map: 'de_mirage', matches: 8, wins: 5, kills: 120, deaths: 100, damage: 9000, rounds: 160 }],
  roles: ['entry'],
  roleScores: { sniper: 10, entry: 72, clutcher: 40, support: 30, anchor: 5 },
  eloChange: 54,
  ...over,
});

const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) => translate('en', key, vars);
const texts = (el: Element | null, selector: string) =>
  [...(el?.querySelectorAll(selector) ?? [])].map((e) => e.textContent);

describe("a player's block", () => {
  it('shows the four numbers, colored, and the details: matches and ELO, the map pool, the roles', () => {
    const host = document.createElement('div');
    createRender(t).renderForm(host, 'player', 'competitive', A, form(A));
    const block = host.querySelector('[data-deafcs-stats="player"]');
    expect(texts(block, '.stats b')).toEqual(['1.25', '60', '60%', '48%']);
    const tone = (b: Element) => b.className.match(/tools:text-(good|bad|fg)(?!\S)/)?.[1];
    expect([...block!.querySelectorAll('.stats b')].map(tone)).toEqual(['good', 'bad', 'good', 'fg']);
    expect(block?.querySelector('.meta')?.textContent).toBe('20 matches · 12W 8LELO +54');
    expect(texts(block, '.maps .n')).toEqual(['ANC', 'ANU', 'INF', 'MIR', 'NUK', 'DUS', 'CBL', 'CAC']);
    expect(texts(block, '.maps b')[3]).toBe('1.20'); // de_mirage: 120 / 100
    expect([...block!.querySelectorAll('.role.on .full')].map((e) => e.textContent)).toEqual(['entry']);
  });

  it('says so when the player has no matches in the queue', () => {
    const host = document.createElement('div');
    createRender(t).renderForm(host, 'row', 'wingman', A, form(A, { matches: 0, wins: 0 }));
    const block = host.querySelector<HTMLElement>('[data-deafcs-stats="row"]');
    expect(block?.textContent).toBe('—');
    expect(block?.title).toBe('No Wingman matches yet');
  });
});

describe('Player & Map Stats on the scoreboard', () => {
  afterEach(() => vi.unstubAllGlobals());

  // The scoreboard tab of a finished Wingman match: the player in each row's first cell.
  const BOARD = `
    <div data-testid="match-header-facts">Wingman · Best of 1 · FRANKFURT #2</div>
    <div id="tabs-content-scoreboard"><table><tbody>
      <tr><td><a href="/players/${A}">Player A</a></td><td>16</td></tr>
      <tr><td><a href="/players/${B}">Player B</a></td><td>9</td></tr>
    </tbody></table></div>`;

  it("asks csdeaf.com for the match's players in its queue, and shows a block under each", async () => {
    const fetch = vi.fn(async () => Response.json({ players: [form(A), form(B, { kd: 0.8 })] }));
    vi.stubGlobal('fetch', fetch);
    await mount('/matches/abc', BOARD, matchStats);
    await settle();

    expect(fetch).toHaveBeenCalledTimes(1);
    const url = new URL(String((fetch.mock.calls[0] as unknown[])[0]));
    expect(url.searchParams.get('ids')).toBe(`${A},${B}`);
    expect(url.searchParams.get('queue')).toBe('wingman');
    // K/D, the first of the four numbers, under each player.
    const kd = $$('[data-deafcs-stats="row"] .stats > span:first-child > b').map((b) => b.textContent);
    expect(kd).toEqual(['1.25', '0.80']);
  });

  it('shows nothing, and asks no more than once, when the request fails', async () => {
    const fetch = vi.fn(async () => new Response('', { status: 502 }));
    vi.stubGlobal('fetch', fetch);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await mount('/matches/abc', BOARD, matchStats);
    document.body.append(document.createElement('div'));
    await settle();

    expect(fetch).toHaveBeenCalledTimes(1); // the failure is remembered for a minute
    expect($('[data-deafcs-stats]')).toBeNull();
  });
});
