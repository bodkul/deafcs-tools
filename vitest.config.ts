import { defineConfig } from 'vitest/config';
import { WxtVitest } from 'wxt/testing/vitest-plugin';

// WxtVitest: WXT's aliases (@/), import.meta.env and auto-imports, and an in-memory browser.*
// (wxt/testing/fake-browser). Tests in tests/, plain Node: only the logic that needs no page.
export default defineConfig({
  plugins: [WxtVitest()],
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
