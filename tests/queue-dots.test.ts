// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { queueDots } from '@/entrypoints/deafcs.content/queue-dots';
import { $, $$, mount, setSettings, settle } from './dom';

// A mode tile on the Play page: the seat diagram (one <i> per seat) and "<b>N</b> in queue".
const seats = (n: number) => `<div role="img"><span>${'<i class="rounded-full"></i>'.repeat(n)}</span></div>`;
const tile = (mode: string, n: number, line: string) =>
  `<button data-mode-key="${mode}">${seats(n)}<span>${line}</span></button>`;
const PLAY = tile('duel', 2, '<b>1</b> in queue') + tile('wingman', 4, 'Nobody queued');

const dots = (mode: string) => $$(`[data-mode-key="${mode}"] i`).map((i) => i.getAttribute('data-deafcs-dot'));

describe('Queue Dots', () => {
  it('lights one dot per queued player', async () => {
    await mount('/play', PLAY, queueDots);
    expect(dots('duel')).toEqual(['on', 'off']);
    expect(dots('wingman')).toEqual(['off', 'off', 'off', 'off']);
  });

  it('follows the number as it changes', async () => {
    await mount('/play', PLAY, queueDots);
    $('[data-mode-key="duel"] b')!.firstChild!.textContent = '2';
    await settle();
    expect(dots('duel')).toEqual(['on', 'on']);
  });

  it('reads "N in queue" next to the diagram after Find match, in Russian too', async () => {
    await mount('/play', `<div>${seats(3)}<span>FRANKFURT #2 · В очереди: 2</span></div>`, queueDots);
    expect($$('i').map((i) => i.getAttribute('data-deafcs-dot'))).toEqual(['on', 'on', 'off']);
  });

  it("gives the dots back to the site's look when turned off", async () => {
    await mount('/play', PLAY, queueDots);
    await setSettings({ queueDots: false });
    expect(dots('duel')).toEqual([null, null]);
    expect(document.getElementById('deafcs-queue-dots')).toBeNull();
  });
});
