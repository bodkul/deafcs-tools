// Used by the background, the popup and the content script.

// Every log line carries this prefix so the console can be filtered by it.
export const LOG_PREFIX = '[deafcs-tools]';
// bind (not a wrapper function) keeps the real caller's file:line in DevTools.
export const log = console.log.bind(console, LOG_PREFIX);
export const warn = console.warn.bind(console, LOG_PREFIX);
export const error = console.error.bind(console, LOG_PREFIX);

export const DEFAULTS = {
  lang: 'auto' as string,
  enabled: true, // the popup's power button: off stops every feature and keeps their own switches
  autoReady: true,
  autoReadyDelaySec: 5,
  copyServerIp: true,
  autoJoinServer: false,
  queueDots: true,
  watchStreams: true,
  queueBadges: true,
  hideCancelled: true,
  bo1Header: true,
  statsTimer: true,
  matchStats: true,
  matchStatsDetails: false, // matches, ELO, maps and roles under the four numbers on the pick cards, not only on hover
  updateLatest: '',
  updateCheckedAt: 0,
};

export type Settings = typeof DEFAULTS;
export type SettingKey = keyof Settings;

export const isSettingKey = (key: string): key is SettingKey => key in DEFAULTS;

// Unpacked installs don't auto-update, so the extension compares itself with the version on GitHub.
// package.json is where the version lives since the WXT migration.
const LATEST_URL = 'https://raw.githubusercontent.com/bodkul/deafcs-tools/main/package.json';
export const UPDATE_CHECK_MS = 24 * 60 * 60_000;

// Every request gives up after this: a hung server must not leave a feature waiting for good
// (a failed request is retried on the feature's own schedule).
export const FETCH_TIMEOUT_MS = 15_000;

// Store listings. Manual installs are pointed there: store builds update themselves.
export const STORE = import.meta.env.FIREFOX
  ? { name: 'Firefox Add-ons', url: 'https://addons.mozilla.org/firefox/addon/deafcs-tools/' }
  : { name: 'Chrome Web Store', url: 'https://chromewebstore.google.com/detail/nbdgdkhhijmolpdemncnngkmncodfkkp' };

// Installed by hand: "Load unpacked" in Chrome, a temporary add-on in Firefox. Store installs
// (Chrome Web Store, AMO) are "normal" and update themselves, so they skip the GitHub check and
// never show the store banner. getSelf needs no "management" permission.
export async function isManualInstall() {
  try {
    return (await browser.management.getSelf()).installType === 'development';
  } catch (e) {
    warn('install type unknown, assuming a manual install', (e as Error).message);
    return true;
  }
}

export async function checkUpdate() {
  if (!(await isManualInstall())) return;
  try {
    const res = await fetch(LATEST_URL, { cache: 'no-store', signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { version } = await res.json();
    log('latest version on GitHub:', version);
    await browser.storage.local.set({ updateLatest: version, updateCheckedAt: Date.now() });
  } catch (e) {
    warn('update check failed', (e as Error).message);
  }
}

// True when dotted version a is newer than b ("0.10.0" > "0.9.1"); false for malformed input.
export function isNewer(a: unknown, b: unknown) {
  const pa = String(a).split('.').map(Number);
  const pb = String(b).split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff) return diff > 0;
  }
  return false;
}

// Allowed [min, max] for numeric settings; the popup and content script clamp to these.
export const LIMITS = {
  autoReadyDelaySec: [1, 10],
} satisfies Partial<Record<SettingKey, [number, number]>>;

// Rounds and clamps a numeric setting; falls back to the default for non-numbers.
export function clamp(key: keyof typeof LIMITS, value: unknown): number {
  const [min, max] = LIMITS[key] as [number, number];
  const n = Math.round(Number(value));
  if (value === '' || value == null || !Number.isFinite(n)) return DEFAULTS[key];
  return Math.min(Math.max(n, min), max);
}

