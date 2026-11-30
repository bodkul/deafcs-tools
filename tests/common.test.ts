// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { ContentScriptContext } from 'wxt/utils/content-script-context';
import { createCommon } from '@/entrypoints/deafcs.content/common';

// A tick for storage promises and MutationObserver callbacks, then the 50 ms coalescing timer.
const settle = () => new Promise((r) => setTimeout(r, 80));

describe('feature', () => {
  beforeEach(() => fakeBrowser.reset());

  it('runs check while its setting is on, and onDisable when it is turned off', async () => {
    const common = createCommon(new ContentScriptContext('test'));
    const check = vi.fn();
    const onDisable = vi.fn();
    const isOn = common.feature('queueDots', 'test', { check, onDisable });
    await settle();
    expect(isOn()).toBe(true);
    expect(check).toHaveBeenCalledTimes(1);

    document.body.append(document.createElement('div'));
    await settle();
    expect(check).toHaveBeenCalledTimes(2);

    await browser.storage.local.set({ queueDots: false });
    await settle();
    expect(isOn()).toBe(false);
    expect(onDisable).toHaveBeenCalledTimes(1);
  });

  it('stops for good once the context is invalidated, leaving the page to the new copy', async () => {
    const ctx = new ContentScriptContext('test');
    const common = createCommon(ctx);
    const check = vi.fn();
    const onDisable = vi.fn();
    const onClick = vi.fn();
    const onTick = vi.fn();
    const isOn = common.feature('queueDots', 'test', { check, onDisable });
    ctx.addEventListener(document, 'click', onClick);
    ctx.setInterval(onTick, 10);
    await settle();
    check.mockClear();

    ctx.notifyInvalidated();
    expect(isOn()).toBe(false);
    document.body.append(document.createElement('div'));
    document.body.click();
    await browser.storage.local.set({ queueDots: false });
    onTick.mockClear();
    await settle();

    expect(check).not.toHaveBeenCalled();
    expect(onDisable).not.toHaveBeenCalled();
    expect(onClick).not.toHaveBeenCalled();
    expect(onTick).not.toHaveBeenCalled();
  });
});
