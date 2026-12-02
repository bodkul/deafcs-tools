# DeafCS Tools

Browser extension (Chrome and Firefox) for [DeafCS](https://deafcs.net) players: Auto-Ready, Player & Map Stats, Copy Server IP, Auto Join Server,
Queue Dots, Queues in the Menu, Streams on Watch, Bo1 Map in the Header, Stats Timer in the Header and Hide Cancelled
Matches.

## Install

- Chrome: **[Chrome Web Store](https://chromewebstore.google.com/detail/nbdgdkhhijmolpdemncnngkmncodfkkp)**
- Firefox: **[Firefox Add-ons](https://addons.mozilla.org/firefox/addon/deafcs-tools/)**
- Manual install (zips): https://github.com/bodkul/deafcs-tools/releases/latest
- Guide and features: **https://csdeaf.com/tools**
- Privacy policy: [PRIVACY.md](PRIVACY.md)

## Development

Built with [WXT](https://wxt.dev). Requires Node.js 26 and pnpm 12 (the exact version is pinned in `packageManager` in `package.json`).

```sh
pnpm install
pnpm dev               # Chrome with hot reload
pnpm dev:firefox       # Firefox with hot reload
pnpm build             # .output/chrome-mv3/
pnpm build:firefox     # .output/firefox-mv2/
pnpm zip               # .output/deafcs-tools-<version>-chrome.zip
pnpm zip:firefox       # .output/deafcs-tools-<version>-firefox.zip + -sources.zip
pnpm compile           # type check
pnpm test              # unit tests (vitest, tests/)
pnpm lint              # Biome: lint and format check
pnpm format            # Biome: format and apply safe fixes
```

To load a build by hand: `chrome://extensions` → Developer mode → "Load unpacked" → `.output/chrome-mv3`;
in Firefox, `about:debugging#/runtime/this-firefox` → "Load Temporary Add-on…" → `.output/firefox-mv2/manifest.json`.

Player & Map Stats asks production (`api.csdeaf.com`) in builds, and a local csdeaf in `pnpm dev`: start its Aspire
AppHost (`dotnet run --project backend/src/Csdeaf.AppHost` in the csdeaf repo), whose web app on
`https://localhost:5173` proxies `/api` to the Api. The ASP.NET Core developer certificate must be trusted
(`dotnet dev-certs https --trust`); Chrome may ask deafcs.net for access to the local network once, allow it.

Demo: `pnpm demo` opens `http://localhost:5190/matches/demo`, a mock of the captain pick and map veto with made-up
players, on which the real Player & Map Stats module runs (`demo/`). Its stats come from `demo/mock-stats.ts` instead of
csdeaf, so no match, account or backend is needed; free players can be picked, maps banned, and the queue and language
switched. Not part of the
extension or the sources zip.

Layout:

- `entrypoints/deafcs.content/`: the deafcs.net content script (plain TypeScript), one module per feature. What it adds
  to the page is styled with Tailwind classes prefixed `tools:` (`tailwind.css`: no preflight, spacing in px, the site's
  theme colors); the site's own elements are restyled by plain CSS in each feature. `report.ts`: "Report breakages"
  (on in Chrome, opt-in in Firefox): a feature's anchor missing on deafcs.net (`anchor()` in its check) or its check throwing goes to
  api.csdeaf.com, at most once a day per report; in Firefox it is the optional data collection `technicalAndInteraction`.
- `entrypoints/copy-hook.ts`: patches the site's clipboard calls in the page's main world; injected by the content script.
- `entrypoints/queue-hook.ts`: reads the queue sizes from the site's Pinia store in the page's main world, for Queues in
  the Menu; injected by the content script.
- `entrypoints/popup/`: settings popup (React, Tailwind CSS v4, theme in `style.css`).
- `components/ui/`: [shadcn/ui](https://ui.shadcn.com) components on [Base UI](https://base-ui.com) (style `base-nova`); add more with `pnpm shadcn add <name>`. They import `cn()` straight from the [`cn`](https://github.com/shadcn-ui/cn) package.
- `entrypoints/background.ts`: update check for manual installs; in Chrome, injects the content script into tabs open at install time.
- `utils/settings.ts`: settings and their defaults, as WXT storage items (one per key in `browser.storage.local`);
  how to change what a setting holds (a versioned migration) or rename one is in its comments.
- `utils/shared.ts`: logging, the update check, the store links.
- `utils/i18n.ts`, `utils/locales/`: texts of the popup and the deafcs.net pages, in the language picked in the popup
  (English, Russian, Ukrainian, Spanish, Brazilian Portuguese). `en.ts` is the source and types every key; `{{name}}`
  takes a value, and plurals use `_one` / `_few` / `_many` / `_other` keys (the ones each language has, picked with
  `Intl.PluralRules`) with `count`. `public/_locales/` only translates the manifest
  description (browser.i18n follows the browser's language).
- `tests/`: vitest. Texts and plurals, versions, veto hints; how a feature turns on, off and stops once the extension
  is reloaded; and the features on made-up pages in happy-dom with WXT's fake `browser` (`tests/dom.ts`): only what
  their selectors need and made-up players, never a saved deafcs.net page. When the site changes, a failing test
  shows which selector broke.
- `store/`: store listing texts and screenshots; not part of the build or the sources zip.

To release: bump `version` in `package.json` and in the root `manifest.json`, write the AMO version notes in
`store/release-notes/<version>.txt`, push to `main`, then push the tag `v<version>`. The Release workflow attaches the
Chrome zip, the Firefox zip and the sources zip to a GitHub pre-release, and fails if the tag doesn't match the
`package.json` version or `manifest.json` differs from it, or if lint, the type check or a test fails (CI, `.github/workflows/ci.yml`,
runs them and both builds on every push to `main` and every pull request). With the repository variable `STORE_SUBMIT` = `true` it then
runs Submit to stores (`.github/workflows/submit.yml`): the release's zips go to the Chrome Web Store and to Firefox
Add-ons for review (secrets listed in the workflow). Submit to stores can also be run by hand for a released tag.
While the stores review it, the version stays a pre-release, so csdeaf.com/tools and `releases/latest` keep showing the
previous one. Once both stores have approved it, run Publish release (Actions -> Publish release -> Run workflow;
`.github/workflows/publish.yml`), which makes it the latest release.

The root `manifest.json` holds only the version and isn't part of the extension (WXT builds the real manifest from
`wxt.config.ts`). Releases up to 1.2.1 read it from `main` to find updates; newer ones read `package.json`. Manual installs
only: store installs update through the store and skip the check. Manual installs also get a popup banner that sends
them to the store listing.

Logs in DevTools are prefixed with `[deafcs-tools]`. Saved deafcs.net pages for testing selectors go into `fixtures/`
(gitignored: they may contain real player data, never commit them).

## Build from source

For Firefox Add-ons (AMO) reviewers. The sources zip rebuilds the submitted Firefox package; no environment
variables or `.env` files are used.

Requirements:

- Any OS that runs Node.js: Windows, macOS or Linux (built on Windows 11 x64)
- Node.js 26 (built with 26.7.0)
- pnpm 12.25.1 (`npm install -g pnpm@12.25.1`)
- Internet access for `pnpm install` (packages come from the npm registry, pinned by `pnpm-lock.yaml`)

Build:

```sh
pnpm install
pnpm zip:firefox
```

Output: `.output/deafcs-tools-<version>-firefox.zip`; the unpacked extension is in `.output/firefox-mv2/`
(`pnpm build:firefox` produces only the folder).

## License

[MIT](LICENSE)
