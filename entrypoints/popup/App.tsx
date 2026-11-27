import { useEffect, useState, type ReactNode } from 'react';
import {
  BarChart3,
  CircleCheckBig,
  ClipboardCopy,
  Download,
  Ellipsis,
  EyeOff,
  Rocket,
  type LucideIcon,
} from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { FlagBr, FlagEs, FlagGb, FlagRu, FlagUa } from '@/components/flags';
import { cn } from 'cn';
import {
  checkUpdate,
  clamp,
  DEFAULTS,
  isNewer,
  isManualInstall,
  isSettingKey,
  LIMITS,
  STORE,
  UPDATE_CHECK_MS,
  type Settings,
} from '@/utils/shared';
import { resolveLang, translate, type Lang, type StringKey } from '@/utils/i18n';

type SwitchKey = 'autoReady' | 'copyServerIp' | 'autoJoinServer' | 'queueDots' | 'matchStats' | 'hideCancelled';

const SECTIONS: { title: StringKey; features: { key: SwitchKey; icon: LucideIcon }[] }[] = [
  {
    title: 'sectionMatch',
    // In the order a match goes: accept, captain pick and map veto, server.
    features: [
      { key: 'autoReady', icon: CircleCheckBig },
      { key: 'matchStats', icon: BarChart3 },
      { key: 'copyServerIp', icon: ClipboardCopy },
      { key: 'autoJoinServer', icon: Rocket },
    ],
  },
  {
    title: 'sectionSite',
    features: [
      { key: 'queueDots', icon: Ellipsis },
      { key: 'hideCancelled', icon: EyeOff },
    ],
  },
];

const [DELAY_MIN, DELAY_MAX] = LIMITS.autoReadyDelaySec;
const VERSION = browser.runtime.getManifest().version;

// Language menu: native names; "auto" (the default) shows the browser's language as picked.
const LANGUAGES = [
  { code: 'en', name: 'English', flag: FlagGb },
  { code: 'ru', name: 'Русский', flag: FlagRu },
  { code: 'uk', name: 'Українська', flag: FlagUa },
  { code: 'es', name: 'Español', flag: FlagEs },
  { code: 'pt', name: 'Português', flag: FlagBr },
] as const satisfies readonly { code: Lang; name: string; flag: typeof FlagGb }[];

export default function App() {
  const [state, setState] = useState<Settings | null>(null);
  const [manual, setManual] = useState(false);

  useEffect(() => {
    const onChanged = (changes: Record<string, { newValue?: unknown }>, area: string) => {
      if (area !== 'local') return;
      setState((prev) => {
        const next = { ...(prev ?? DEFAULTS) } as Record<string, unknown>;
        for (const [key, { newValue }] of Object.entries(changes)) {
          if (isSettingKey(key)) next[key] = newValue ?? DEFAULTS[key];
        }
        return next as Settings;
      });
    };
    browser.storage.onChanged.addListener(onChanged);

    // `pnpm dev` builds are loaded by hand too, but by the developer: no store banner there.
    if (!import.meta.env.DEV) isManualInstall().then(setManual);
    browser.storage.local.get(DEFAULTS).then((stored) => {
      setState(stored as Settings);
      // Browsers that stay open for days never fire onStartup, so the popup catches up.
      if (Date.now() - (stored as Settings).updateCheckedAt > UPDATE_CHECK_MS) checkUpdate();
    });

    return () => browser.storage.onChanged.removeListener(onChanged);
  }, []);

  const lang = resolveLang(state?.lang ?? DEFAULTS.lang);
  const CurrentFlag = LANGUAGES.find((language) => language.code === lang)!.flag;

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  if (!state) return null;

  const t = (key: StringKey, vars?: Record<string, string | number>) => translate(state.lang, key, vars);
  const set = (values: Partial<Settings>) => {
    // Optimistic: the slider must follow the pointer without waiting for storage.onChanged.
    setState((prev) => (prev ? { ...prev, ...values } : prev));
    browser.storage.local.set(values);
  };
  // Compared with the running version; manual installs see the store banner either way.
  const updateAvailable = isNewer(state.updateLatest, VERSION);
  // Clamped: values saved before the range changed may lie outside it.
  const delay = clamp('autoReadyDelaySec', state.autoReadyDelaySec);

  return (
    <>
      <header className="flex items-center gap-2.5 px-3.5 py-2.5">
        <img className="size-8.5 shrink-0 rounded-[9px] shadow-[0_4px_14px_rgb(245_165_36/0.35)]" src="/icon/48.png" alt="" />
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-1.5 text-[15px] font-bold tracking-tight">
            DeafCS Tools
            <Badge variant="outline" className="px-1.5 py-0 text-[10px] text-muted-foreground tabular-nums">
              v{VERSION}
            </Badge>
          </h1>
          <p className="truncate text-[11.5px] text-muted-foreground">{t('subtitle')}</p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label="Language"
            className="grid size-8 shrink-0 place-items-center rounded-md border border-border bg-transparent transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring data-popup-open:bg-muted"
          >
            <CurrentFlag className="h-4 w-5.5" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-auto min-w-40">
            <DropdownMenuRadioGroup value={lang} onValueChange={(value) => set({ lang: value as Lang })}>
              {LANGUAGES.map(({ code, name, flag: Flag }) => (
                <DropdownMenuRadioItem key={code} value={code} className="gap-2.5 py-1.5 data-checked:bg-accent">
                  <Flag />
                  {name}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      <Separator />

      {manual && (
        <a href={STORE.url} target="_blank" rel="noreferrer" className="mx-3.5 mt-2.5 block">
          <Alert className="border-primary/45 bg-primary/10 px-3 py-2 transition-colors hover:bg-primary/20">
            <Download className="text-primary" />
            <AlertDescription className="flex items-center justify-between gap-2 text-xs text-foreground">
              {updateAvailable
                ? t('storeUpdate', { version: state.updateLatest, store: STORE.name })
                : t('storeNow', { store: STORE.name })}
              <b className="shrink-0 text-primary">{t('storeInstall')}</b>
            </AlertDescription>
          </Alert>
        </a>
      )}

      <main className="px-3.5 pb-3.5">
        {SECTIONS.map(({ title, features }) => (
          <section key={title} className="mt-2.5">
            <h2 className="mb-1.5 ml-0.5 text-[10.5px] font-bold tracking-widest text-muted-foreground/70 uppercase">
              {t(title)}
            </h2>
            <div className="flex flex-col gap-1.5">
              {features.map(({ key, icon }) => (
                <Feature
                  key={key}
                  id={key}
                  icon={icon}
                  title={t(key)}
                  desc={t(`${key}Desc` as StringKey)}
                  checked={state[key]}
                  onChange={(checked) => set({ [key]: checked })}
                >
                  {key === 'autoReady' && state.autoReady && (
                    <div className="mx-3 border-t border-dashed border-input pt-2 pb-3">
                      <div className="mb-2.5 flex items-baseline justify-between text-xs">
                        <span id="autoReadyDelayLabel" className="text-muted-foreground">
                          {t('delay')}
                        </span>
                        <span className="font-bold text-primary tabular-nums">
                          {t('delayValue', { n: delay })}
                        </span>
                      </div>
                      <Slider
                        aria-labelledby="autoReadyDelayLabel"
                        min={DELAY_MIN}
                        max={DELAY_MAX}
                        step={1}
                        value={[delay]}
                        onValueChange={(value) => set({ autoReadyDelaySec: Array.isArray(value) ? value[0] : value })}
                      />
                    </div>
                  )}
                  {key === 'matchStats' && state.matchStats && (
                    <label
                      htmlFor="matchStatsDetails"
                      className="mx-3 flex cursor-pointer items-center gap-3 border-t border-dashed border-input pt-2 pb-2.5"
                    >
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="text-xs font-semibold">{t('matchStatsDetails')}</span>
                        <span className="text-[11px] leading-snug text-muted-foreground">
                          {t('matchStatsDetailsDesc')}
                        </span>
                      </span>
                      <Switch
                        id="matchStatsDetails"
                        size="sm"
                        checked={state.matchStatsDetails}
                        onCheckedChange={(checked) => set({ matchStatsDetails: checked })}
                      />
                    </label>
                  )}
                </Feature>
              ))}
            </div>
          </section>
        ))}
      </main>
    </>
  );
}

function Feature(props: {
  id: string;
  icon: LucideIcon;
  title: string;
  desc: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  children?: ReactNode;
}) {
  const { id, icon: Icon, title, desc, checked, onChange, children } = props;
  return (
    <Card
      className={cn(
        'gap-0 rounded-xl py-0 ring-border transition-colors hover:bg-accent hover:ring-input',
        checked && 'ring-primary/30 hover:ring-primary/40',
      )}
    >
      <label htmlFor={id} className="flex cursor-pointer items-center gap-3 px-3 py-1.75">
        <span
          className={cn(
            'grid size-8 shrink-0 place-items-center rounded-[9px] border bg-background text-muted-foreground/70 transition-colors',
            checked && 'border-primary/30 bg-primary/10 text-primary',
          )}
        >
          <Icon className="size-4.5" strokeWidth={2.2} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[13px] font-semibold">{title}</span>
          <span className="text-[11.5px] leading-snug text-muted-foreground">{desc}</span>
        </span>
        <Switch id={id} checked={checked} onCheckedChange={onChange} />
      </label>
      {children}
    </Card>
  );
}
