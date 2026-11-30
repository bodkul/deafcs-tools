import { describe, expect, it } from 'vitest';
import { shortMap } from '@/entrypoints/deafcs.content/match-stats/render';
import { vetoHints } from '@/entrypoints/deafcs.content/match-stats/veto';

// A map tile with team 1's and team 2's [wins, matches] there.
const tile = (map: string, [w1, m1]: [number, number], [w2, m2]: [number, number]) => ({
  map,
  records: [
    { wins: w1, matches: m1 },
    { wins: w2, matches: m2 },
  ],
});

const hintsOf = (hints: Map<string, string>[]) => hints.map((h) => Object.fromEntries(h));

describe('vetoHints', () => {
  it("bans the map where the other team is furthest ahead, keeps the one where it's furthest behind", () => {
    const hints = vetoHints([
      tile('de_mirage', [8, 10], [2, 10]), // team 1 +60
      tile('de_nuke', [2, 10], [7, 10]), // team 1 -50
      tile('de_inferno', [5, 10], [5, 10]), // even
    ]);
    expect(hintsOf(hints)).toEqual([
      { de_nuke: 'ban', de_mirage: 'pick' },
      { de_mirage: 'ban', de_nuke: 'pick' },
    ]);
  });

  it('gives no hint with fewer than two maps both teams played enough', () => {
    const hints = vetoHints([
      tile('de_mirage', [8, 10], [2, 10]),
      tile('de_nuke', [2, 2], [0, 10]), // team 1: 2 matches, under the minimum
    ]);
    expect(hintsOf(hints)).toEqual([{}, {}]);
  });

  it('gives no ban to a team ahead on every map', () => {
    const hints = vetoHints([tile('de_mirage', [8, 10], [2, 10]), tile('de_nuke', [6, 10], [5, 10])]);
    expect(hintsOf(hints)).toEqual([{ de_mirage: 'pick' }, { de_mirage: 'ban' }]);
  });
});

describe('shortMap', () => {
  it('shortens map names for the narrow tiles', () => {
    expect(shortMap('de_mirage')).toBe('MIR');
    expect(shortMap('de_dust2')).toBe('DUS');
    expect(shortMap('de_cbble')).toBe('CBL');
  });
});
