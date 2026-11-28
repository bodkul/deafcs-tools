// The bits of the extension API the content script uses, on localStorage, so settings (the details
// toggle, the language) survive a reload. Imported first: the modules read `browser` as a global.
const KEY = 'deafcs-tools-demo';

type Changes = Record<string, { oldValue?: unknown; newValue?: unknown }>;
type Listener = (changes: Changes, area: string) => void;

const listeners = new Set<Listener>();
const read = (): Record<string, unknown> => JSON.parse(localStorage.getItem(KEY) || '{}');

const fakeBrowser = {
  storage: {
    local: {
      async get(defaults: Record<string, unknown> = {}) {
        return { ...defaults, ...read() };
      },
      async set(values: Record<string, unknown>) {
        const stored = read();
        const changes: Changes = {};
        for (const [key, value] of Object.entries(values)) {
          changes[key] = { oldValue: stored[key], newValue: value };
          stored[key] = value;
        }
        localStorage.setItem(KEY, JSON.stringify(stored));
        for (const fn of listeners) fn(changes, 'local');
      },
    },
    onChanged: {
      addListener: (fn: Listener) => listeners.add(fn),
    },
  },
};

(globalThis as unknown as { browser: typeof fakeBrowser }).browser = fakeBrowser;

export const demoSettings = {
  get: read,
  set: fakeBrowser.storage.local.set,
  onChange: (fn: (changes: Changes) => void) => listeners.add((changes) => fn(changes)),
};
