// Used by the background, the popup and the content script.
import { saveSettings } from './settings';

// Every log line carries this prefix so the console can be filtered by it.
export const LOG_PREFIX = '[deafcs-tools]';
// bind (not a wrapper function) keeps the real caller's file:line in DevTools.
export const log = console.log.bind(console, LOG_PREFIX);
export const warn = console.warn.bind(console, LOG_PREFIX);
export const error = console.error.bind(console, LOG_PREFIX);

// Unpacked installs don't auto-update, so the extension compares itself with the version on GitHub.
// package.json is where the version lives since the WXT migration.
const LATEST_URL = 'https://raw.githubusercontent.com/bodkul/deafcs-tools/main/package.json';
export const UPDATE_CHECK_MS = 24 * 60 * 60_000;

// Every request gives up after this: a hung server must not leave a feature waiting for good
// (a failed request is retried on the feature's own schedule).
export const FETCH_TIMEOUT_MS = 15_000;

// Firefox (140+): breakage reports are the manifest's optional data collection
// "technicalAndInteraction" (wxt.config.ts), granted by the user when they turn the switch on.
// The background keeps the switch in step with it (granted or taken back in about:addons).
export const REPORT_PERMISSION = { data_collection: ['technicalAndInteraction'] } as unknown as Parameters<
  typeof browser.permissions.request
>[0];

export const isReportPermission = (permissions: unknown) =>
  !!(permissions as { data_collection?: string[] } | undefined)?.data_collection?.includes('technicalAndInteraction');

/** Firefox: asks for the data collection of breakage reports; true when granted. */
export async function requestReportPermission() {
  try {
    return await browser.permissions.request(REPORT_PERMISSION);
  } catch (e) {
    // A Firefox without data collection permissions (before 140): nothing to ask.
    warn('data collection permission not requested', (e as Error).message);
    return true;
  }
}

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
    await saveSettings({ updateLatest: version, updateCheckedAt: Date.now() });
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
