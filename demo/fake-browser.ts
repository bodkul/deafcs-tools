// The bits of the extension API the content script uses, on localStorage, so settings (the details
// toggle, the language) survive a reload. Imported first: the modules read `browser` as a global.
// WXT's storage (utils/settings.ts) takes it for the extension's only with a runtime.id, and uses
// get with keys, set, remove and storage.local.onChanged.
const KEY = 'deafcs-tools-demo';

type Changes = Record<string, { oldValue?: unknown; newValue?: unknown }>;
type Listener = (changes: Changes, area: string) => void;

const listeners = new Set<Listener>();
const read = (): Record<string, unknown> => JSON.parse(localStorage.getItem(KEY) || '{}');

function write(stored: Record<string, unknown>, changes: Changes) {
  localStorage.setItem(KEY, JSON.stringify(stored));
  if (Object.keys(changes).length) for (const fn of listeners) fn(changes, 'local');
}

const onChanged = {
  addListener: (fn: Listener) => listeners.add(fn),
  removeListener: (fn: Listener) => listeners.delete(fn),
};

const fakeBrowser = {
  runtime: { id: 'deafcs-tools-demo' },
  storage: {
    local: {
      // A key, a list of keys, defaults by key, or nothing (everything), as browser.storage does.
      async get(keys?: string | string[] | Record<string, unknown> | null) {
        const stored = read();
        if (keys == null) return stored;
        if (typeof keys === 'string' || Array.isArray(keys)) {
          return Object.fromEntries([keys].flat().flatMap((k) => (k in stored ? [[k, stored[k]]] : [])));
        }
        return { ...keys, ...stored };
      },
      async set(values: Record<string, unknown>) {
        const stored = read();
        const changes: Changes = {};
        for (const [key, value] of Object.entries(values)) {
          changes[key] = { oldValue: stored[key], newValue: value };
          stored[key] = value;
        }
        write(stored, changes);
      },
      async remove(keys: string | string[]) {
        const stored = read();
        const changes: Changes = {};
        for (const key of [keys].flat()) {
          if (!(key in stored)) continue;
          changes[key] = { oldValue: stored[key] };
          delete stored[key];
        }
        write(stored, changes);
      },
      onChanged: {
        addListener: (fn: (changes: Changes) => void) => onChanged.addListener(fn),
        removeListener: (fn: (changes: Changes) => void) => onChanged.removeListener(fn),
      },
    },
    onChanged,
  },
};

(globalThis as unknown as { browser: typeof fakeBrowser }).browser = fakeBrowser;

export const demoSettings = {
  get: read,
  set: fakeBrowser.storage.local.set,
  onChange: (fn: (changes: Changes) => void) => listeners.add((changes) => fn(changes)),
};
