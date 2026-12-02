// Settings: the popup's switches, and two values of the update check. Used by the background, the
// popup and the content script. Each one is a WXT storage item (wxt/utils/storage) under its own
// key in browser.storage.local, the same keys as before the items: nothing to move.
import { storage, type WxtStorageItem } from 'wxt/utils/storage';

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
  // Breakage reports to api.csdeaf.com (entrypoints/deafcs.content/report.ts): on in Chrome; in Firefox off, since
  // they need the optional data collection permission, asked for when the user turns them on.
  reportBreakage: !import.meta.env.FIREFOX,
  updateLatest: '',
  updateCheckedAt: 0,
  // The release whose "What's new" the popup last showed or had hidden: the row on its home page
  // shows until then. Fresh installs start on their own version (background.ts): nothing new to them.
  lastSeenVersion: '',
  // The popup's "Sign in on csdeaf.com" row: hidden once its link or ✕ is clicked.
  signInHintHidden: false,
};

export type Settings = typeof DEFAULTS;
export type SettingKey = keyof Settings;

const KEYS = Object.keys(DEFAULTS) as SettingKey[];

// Changing what a setting holds: bump its version and add a migration from the previous one. It
// runs once, in whichever of the background, the popup and the tabs reads it first, before any
// read; a setting never set has nothing to migrate and just gets the default. For example, Auto-Ready's
// delay in ms instead of seconds:
//   autoReadyDelaySec: { version: 2, migrations: { 2: (sec: number) => sec * 1000 } },
// Renaming one: a new key whose item takes the old key's value once, with `init`, as WXT does
// (https://wxt.dev/storage), and the old key removed; `init` writes the value, so a plain default
// would stop following DEFAULTS: only for renamed settings.
// biome-ignore lint/suspicious/noExplicitAny: a migration takes the old format, whatever it was
type Migration<T> = (old: any) => T;
const VERSIONS: { [K in SettingKey]?: { version: number; migrations: Record<number, Migration<Settings[K]>> } } = {};

type Items = { [K in SettingKey]: WxtStorageItem<Settings[K], Record<string, unknown>> };

export const SETTINGS = Object.fromEntries(
  KEYS.map((key) => [key, storage.defineItem(`local:${key}`, { fallback: DEFAULTS[key], ...VERSIONS[key] })]),
) as unknown as Items;

const item = (key: SettingKey) => SETTINGS[key] as WxtStorageItem<unknown, Record<string, unknown>>;

/** Every setting, migrated, the default where none is stored. */
export async function loadSettings(): Promise<Settings> {
  const values = await Promise.all(KEYS.map((key) => item(key).getValue()));
  return Object.fromEntries(KEYS.map((key, i) => [key, values[i]])) as Settings;
}

/** Saves the given settings; each one changes on its own (no read-modify-write between pages). */
export async function saveSettings(values: Partial<Settings>) {
  await Promise.all(Object.entries(values).map(([key, value]) => item(key as SettingKey).setValue(value)));
}

/** Calls back with each setting that changes, anywhere; the default when one is removed. Returns unwatch. */
export function watchSettings(callback: <K extends SettingKey>(key: K, value: Settings[K]) => void) {
  const unwatch = KEYS.map((key) => item(key).watch((value) => callback(key, value as Settings[typeof key])));
  return () => {
    for (const fn of unwatch) fn();
  };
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
