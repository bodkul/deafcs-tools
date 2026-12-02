import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { DEFAULTS, loadSettings, saveSettings, watchSettings } from '@/utils/settings';

beforeEach(() => fakeBrowser.reset());

describe('settings', () => {
  it('reads the keys saved by earlier versions, the default for the rest', async () => {
    await browser.storage.local.set({ autoReady: false, lang: 'ru', autoReadyDelaySec: 7 });
    const settings = await loadSettings();
    expect(settings).toEqual({ ...DEFAULTS, autoReady: false, lang: 'ru', autoReadyDelaySec: 7 });
  });

  it('saves under the same plain keys, so earlier versions still read them', async () => {
    await saveSettings({ queueDots: false, lang: 'uk' });
    const stored = await browser.storage.local.get(['queueDots', 'lang']);
    expect(stored).toEqual({ queueDots: false, lang: 'uk' });
  });

  it('reports each changed setting, and the default for a removed one', async () => {
    const seen = vi.fn();
    const unwatch = watchSettings(seen);
    await browser.storage.local.set({ matchStatsDetails: true, autoJoinLast: { match: '/matches/x', at: 1 } });
    await browser.storage.local.remove('matchStatsDetails');
    unwatch();
    await browser.storage.local.set({ queueDots: false });

    expect(seen.mock.calls).toEqual([
      ['matchStatsDetails', true],
      ['matchStatsDetails', false],
    ]);
  });
});
