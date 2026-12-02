import { useEffect, useState, type ReactNode } from 'react';
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Globe,
  LogIn,
  PanelsTopLeft,
  Power,
  Server,
  Settings as SettingsIcon,
  Sparkles,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Alert, AlertAction, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from '@/components/ui/item';
import { Label } from '@/components/ui/label';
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
import { clamp, DEFAULTS, LIMITS, loadSettings, saveSettings, type Settings, watchSettings } from '@/utils/settings';
import { checkUpdate, isNewer, isManualInstall, requestReportPermission, STORE, UPDATE_CHECK_MS } from '@/utils/shared';
import { resolveLang, translate, type Lang, type StringKey } from '@/utils/i18n';
import { CHANGELOG_URL, RELEASES } from '@/utils/whats-new';

// The popup: a home page (the sections and, after an update, a "What's new" row), one page per
// section opened from its tile, Settings behind the gear and What's new behind the version badge;
// each left with Back.
type SwitchKey =
  | 'autoReady'
  | 'copyServerIp'
  | 'autoJoinServer'
  | 'queueDots'
  | 'matchStats'
  | 'hideCancelled'
  | 'bo1Header'
  | 'watchStreams'
  | 'queueBadges'
  | 'statsTimer';
type Page = 'home' | 'matchmaking' | 'stats' | 'server' | 'interface' | 'settings' | 'whatsNew';

// Sections by what they are for, in the order a match goes: matchmaking (queue, accept), the
// match (stats, server); then the interface: what changes how the site looks, not what it does
// for you (the Bo1 header, the stats timer in the header, the streams badge on Watch, the queue badges on
// Play, cancelled matches out of the history).
const SECTION_FEATURES = {
  matchmaking: ['autoReady', 'queueDots'],
  server: ['copyServerIp', 'autoJoinServer'],
  interface: ['bo1Header', 'statsTimer', 'watchStreams', 'queueBadges', 'hideCancelled'],
} as const satisfies Record<string, SwitchKey[]>;

const [DELAY_MIN, DELAY_MAX] = LIMITS.autoReadyDelaySec;
const VERSION = browser.runtime.getManifest().version;
const SITE_URL = 'https://csdeaf.com/tools';
// csdeaf's sign-in (FACEIT), back to its home page after.
const SIGN_IN_URL = 'https://csdeaf.com/api/auth/login?returnUrl=%2F';

// The newest release this build has (dev builds: the newest one, to see it before the version bump).
const RELEASE = RELEASES.find((r) => import.meta.env.DEV || !isNewer(r.version, VERSION));

// Language menu: native names; "auto" (the default) shows the browser's language as picked.
const LANGUAGES = [
  { code: 'en', name: 'English', flag: FlagGb },
  { code: 'ru', name: 'Русский', flag: FlagRu },
  { code: 'uk', name: 'Українська', flag: FlagUa },
  { code: 'es', name: 'Español', flag: FlagEs },
  { code: 'pt', name: 'Português', flag: FlagBr },
] as const satisfies readonly { code: Lang; name: string; flag: typeof FlagGb }[];

type T = (key: StringKey, vars?: Record<string, string | number>) => string;

export default function App() {
  const [state, setState] = useState<Settings | null>(null);
  const [manual, setManual] = useState(false);
  const [page, setPage] = useState<Page>('home');

  useEffect(() => {
    const unwatch = watchSettings((key, value) => setState((prev) => ({ ...(prev ?? DEFAULTS), [key]: value })));

    // `pnpm dev` builds are loaded by hand too, but by the developer: no store banner there.
    if (!import.meta.env.DEV) isManualInstall().then(setManual);
    loadSettings().then((stored) => {
      setState(stored);
      // Browsers that stay open for days never fire onStartup, so the popup catches up.
      if (Date.now() - stored.updateCheckedAt > UPDATE_CHECK_MS) checkUpdate();
    });

    return unwatch;
  }, []);

  const lang = resolveLang(state?.lang ?? DEFAULTS.lang);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  if (!state) return null;

  const t: T = (key, vars) => translate(state.lang, key, vars);
  const set = (values: Partial<Settings>) => {
    // Optimistic: the slider must follow the pointer without waiting for storage.onChanged.
    setState((prev) => (prev ? { ...prev, ...values } : prev));
    saveSettings(values);
  };
  const toggle = (key: SwitchKey | 'matchStatsDetails' | 'enabled') => (checked: boolean) => set({ [key]: checked });
  // Firefox asks for the data collection permission first (and may close the popup to ask: the
  // background then turns the switch on, see background.ts).
  const toggleReports = async (checked: boolean) => {
    if (checked && import.meta.env.FIREFOX && !(await requestReportPermission())) return;
    set({ reportBreakage: checked });
  };
  // Clamped: values saved before the range changed may lie outside it.
  const delay = clamp('autoReadyDelaySec', state.autoReadyDelaySec);
  const onOff = (on: boolean) => t(on ? 'stateOn' : 'stateOff');
  const countOn = (keys: readonly SwitchKey[]) =>
    t('stateCount', { on: keys.filter((k) => state[k]).length, total: keys.length });

  // The release the "What's new" row is for, until it is opened or hidden; then only the dot on
  // the version badge is gone too, and the badge still opens it.
  const unseen = !!RELEASE && state.lastSeenVersion !== RELEASE.version;
  const seen = () => {
    if (unseen) set({ lastSeenVersion: RELEASE!.version });
  };
  const openWhatsNew = () => {
    seen();
    setPage('whatsNew');
  };
  const home = () => setPage('home');

  const featureCard = (key: SwitchKey) => (
    <SettingCard
      key={key}
      title={t(key)}
      desc={t(`${key}Desc` as StringKey)}
      checked={state[key]}
      onChange={toggle(key)}
    />
  );

  let content: ReactNode;
  switch (page) {
    case 'matchmaking':
      content = (
        <SubPage title={t('sectionMatchmaking')} onBack={home} t={t}>
          {featureCard('autoReady')}
          {/* Auto-Ready's delay, right under it; dimmed while Auto-Ready is off. */}
          <Card size="sm" className={cn(!state.autoReady && 'opacity-50')}>
            <CardHeader>
              <CardTitle id="delayLabel">{t('delay')}</CardTitle>
              <CardAction className="font-medium tabular-nums">{t('delayValue', { n: delay })}</CardAction>
            </CardHeader>
            <CardContent>
              <Slider
                aria-labelledby="delayLabel"
                disabled={!state.autoReady}
                min={DELAY_MIN}
                max={DELAY_MAX}
                step={1}
                value={[delay]}
                onValueChange={(value) => set({ autoReadyDelaySec: Array.isArray(value) ? value[0] : value })}
              />
              <div className="mt-2 flex justify-between text-xs text-muted-foreground tabular-nums">
                <span>{t('delayValue', { n: DELAY_MIN })}</span>
                <span>{t('delayValue', { n: DELAY_MAX })}</span>
              </div>
            </CardContent>
          </Card>
          {featureCard('queueDots')}
        </SubPage>
      );
      break;
    case 'stats':
      content = (
        <SubPage title={t('matchStats')} onBack={home} t={t} checked={state.matchStats} onChange={toggle('matchStats')}>
          <p className="text-sm text-muted-foreground">{t('matchStatsDesc')}</p>
          <div className={cn('grid gap-2', !state.matchStats && 'pointer-events-none opacity-45')}>
            <SettingCard
              title={t('matchStatsDetails')}
              desc={t('matchStatsDetailsDesc')}
              checked={state.matchStatsDetails}
              onChange={toggle('matchStatsDetails')}
            />
          </div>
        </SubPage>
      );
      break;
    case 'interface':
      content = (
        <SubPage title={t('sectionInterface')} onBack={home} t={t}>
          {SECTION_FEATURES.interface.map(featureCard)}
        </SubPage>
      );
      break;
    case 'server':
      content = (
        <SubPage title={t('sectionServer')} onBack={home} t={t}>
          {SECTION_FEATURES.server.map(featureCard)}
        </SubPage>
      );
      break;
    case 'settings':
      content = (
        <SubPage title={t('settings')} onBack={home} t={t}>
          <LanguageRow lang={lang} t={t} onChange={(value) => set({ lang: value })} />
          <SettingCard
            title={t('reportBreakage')}
            desc={t('reportBreakageDesc')}
            checked={state.reportBreakage}
            onChange={toggleReports}
          />
          <Item
            variant="outline"
            size="sm"
            render={<a href={SITE_URL} target="_blank" rel="noreferrer" />}
            className="hover:bg-muted/50"
          >
            <ItemMedia variant="icon">
              <Globe />
            </ItemMedia>
            <ItemContent>
              <ItemTitle>csdeaf.com</ItemTitle>
            </ItemContent>
            <ItemActions>
              <ExternalLink className="size-4 text-muted-foreground" />
            </ItemActions>
          </Item>
        </SubPage>
      );
      break;
    case 'whatsNew':
      content = (
        <SubPage title={t('whatsNew', { version: RELEASE?.version ?? VERSION })} onBack={home} t={t}>
          {RELEASE && <WhatsNew t={t} lang={lang} />}
        </SubPage>
      );
      break;
    default:
      content = (
        <div className="flex flex-col gap-2 p-3">
          <div className="grid grid-cols-2 gap-2">
            <Tile
              icon={Users}
              title={t('sectionMatchmaking')}
              sub={countOn(SECTION_FEATURES.matchmaking)}
              onOpen={() => setPage('matchmaking')}
            />
            <Tile
              icon={BarChart3}
              title={t('tileMatchStats')}
              sub={onOff(state.matchStats)}
              onOpen={() => setPage('stats')}
            />
            <Tile
              icon={Server}
              title={t('tileServer')}
              sub={countOn(SECTION_FEATURES.server)}
              onOpen={() => setPage('server')}
            />
            <Tile
              icon={PanelsTopLeft}
              title={t('sectionInterface')}
              sub={countOn(SECTION_FEATURES.interface)}
              onOpen={() => setPage('interface')}
            />
          </div>
          {unseen && <WhatsNewRow t={t} onOpen={openWhatsNew} onDismiss={seen} />}
          {!state.signInHintHidden && <SignInRow t={t} onHide={() => set({ signInHintHidden: true })} />}
        </div>
      );
  }

  return (
    <>
      <Header
        state={state}
        t={t}
        set={set}
        unseen={unseen}
        onWhatsNew={openWhatsNew}
        onSettings={() => setPage('settings')}
      />
      {manual && <StoreBanner t={t} latest={state.updateLatest} />}
      {/* Off: everything keeps its state and can still be changed, dimmed. */}
      <main className={cn('transition-opacity', !state.enabled && 'opacity-45')}>{content}</main>
    </>
  );
}

function Header(props: {
  state: Settings;
  t: T;
  set: (v: Partial<Settings>) => void;
  unseen: boolean;
  onWhatsNew: () => void;
  onSettings: () => void;
}) {
  const { state, t, set, unseen, onWhatsNew, onSettings } = props;
  return (
    <header className="flex items-center gap-2 border-b px-3 py-2.5">
      <img className="size-8 shrink-0 rounded-lg" src="/icon/48.png" alt="" />
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <h1 className="truncate text-base font-semibold">DeafCS Tools</h1>
        {/* Opens What's new; the dot: a release whose What's new hasn't been opened or hidden. */}
        <Badge
          variant="outline"
          className="relative cursor-pointer tabular-nums hover:bg-muted"
          render={<button type="button" onClick={onWhatsNew} title={t('whatsNew', { version: VERSION })} />}
        >
          v{VERSION}
          {unseen && <span className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-primary" />}
        </Badge>
      </div>
      <Button
        variant={state.enabled ? 'default' : 'outline'}
        size="icon-sm"
        aria-pressed={state.enabled}
        aria-label={t(state.enabled ? 'powerOff' : 'powerOn')}
        title={t(state.enabled ? 'powerOff' : 'powerOn')}
        onClick={() => set({ enabled: !state.enabled })}
      >
        <Power />
      </Button>
      <Button variant="outline" size="icon-sm" aria-label={t('settings')} title={t('settings')} onClick={onSettings}>
        <SettingsIcon />
      </Button>
    </header>
  );
}

// Settings: the language, picked once, so not in the header.
function LanguageRow({ lang, t, onChange }: { lang: Lang; t: T; onChange: (lang: Lang) => void }) {
  const current = LANGUAGES.find((language) => language.code === lang)!;
  return (
    <Item variant="outline" size="sm">
      <ItemContent>
        <ItemTitle>{t('language')}</ItemTitle>
      </ItemContent>
      <ItemActions>
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" size="sm" className="gap-2" />}>
            <current.flag className="h-3.5 w-5" />
            {current.name}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-auto min-w-40">
            <DropdownMenuRadioGroup value={lang} onValueChange={(value) => onChange(value as Lang)}>
              {LANGUAGES.map(({ code, name, flag: Flag }) => (
                <DropdownMenuRadioItem key={code} value={code} className="gap-2.5">
                  <Flag />
                  {name}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </ItemActions>
    </Item>
  );
}

// Manual installs: the store keeps a store install up to date, so point there.
function StoreBanner({ t, latest }: { t: T; latest: string }) {
  return (
    <div className="px-3 pt-3">
      <Alert>
        <Download />
        <AlertDescription>
          {isNewer(latest, VERSION)
            ? t('storeUpdate', { version: latest, store: STORE.name })
            : t('storeNow', { store: STORE.name })}
        </AlertDescription>
        <AlertAction>
          <Button size="xs" nativeButton={false} render={<a href={STORE.url} target="_blank" rel="noreferrer" />}>
            {t('storeInstall')}
          </Button>
        </AlertAction>
      </Alert>
    </div>
  );
}

// A section on the home page: opens its page; `aside` (a switch) works without opening it.
function Tile(props: { icon: LucideIcon; title: string; sub: string; onOpen: () => void; aside?: ReactNode }) {
  const { icon: Icon, title, sub, onOpen, aside } = props;
  return (
    <Item
      variant="outline"
      size="sm"
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        onOpen();
      }}
      className="cursor-pointer flex-nowrap hover:bg-muted/50"
    >
      <ItemMedia variant="icon">
        <Icon />
      </ItemMedia>
      <ItemContent className="min-w-0">
        <ItemTitle className="w-full">
          <span className="truncate">{title}</span>
        </ItemTitle>
        <ItemDescription className="truncate">{sub}</ItemDescription>
      </ItemContent>
      <ItemActions onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
        {aside ?? <ChevronRight className="size-4 text-muted-foreground" />}
      </ItemActions>
    </Item>
  );
}

// A section's page: Back, the title and, for a single feature, its switch.
function SubPage(props: {
  title: string;
  onBack: () => void;
  t: T;
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  children: ReactNode;
}) {
  const { title, onBack, t, checked, onChange, children } = props;
  return (
    <div className="flex flex-col gap-3 p-3">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ChevronLeft />
          {t('back')}
        </Button>
        <h2 className="min-w-0 flex-1 truncate font-medium">{title}</h2>
        {onChange && <Switch checked={!!checked} onCheckedChange={onChange} aria-label={title} />}
      </div>
      {children}
    </div>
  );
}

// One setting: name and what it does, its switch on the right; the whole row toggles it.
function SettingCard(props: { title: string; desc: string; checked: boolean; onChange: (checked: boolean) => void }) {
  const { title, desc, checked, onChange } = props;
  return (
    <Item variant="outline" render={<Label />} className="cursor-pointer hover:bg-muted/50">
      <ItemContent>
        <ItemTitle>{title}</ItemTitle>
        <ItemDescription className="line-clamp-none">{desc}</ItemDescription>
      </ItemContent>
      <ItemActions>
        <Switch checked={checked} onCheckedChange={onChange} />
      </ItemActions>
    </Item>
  );
}

// After an update, under the sections: one line that opens What's new, and ✕ to hide it.
function WhatsNewRow({ t, onOpen, onDismiss }: { t: T; onOpen: () => void; onDismiss: () => void }) {
  return (
    <Item variant="muted" size="xs" className="flex-nowrap">
      <button
        type="button"
        onClick={onOpen}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left text-sm font-medium"
      >
        <Sparkles className="size-4 shrink-0 text-primary" />
        <span className="truncate">{t('whatsNew', { version: RELEASE!.version })}</span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
      </button>
      <Button variant="ghost" size="icon-xs" aria-label={t('dismiss')} title={t('dismiss')} onClick={onDismiss}>
        <X />
      </Button>
    </Item>
  );
}

// Under the sections, until its link or ✕ is clicked: a request to sign in on csdeaf.com, which
// adds the player to its roster (the leaderboard). The popup can't tell if they already have.
function SignInRow({ t, onHide }: { t: T; onHide: () => void }) {
  return (
    <Item variant="outline" size="sm" className="flex-nowrap">
      <ItemMedia variant="icon">
        <LogIn />
      </ItemMedia>
      <ItemContent className="min-w-0">
        <ItemTitle>{t('signInHint')}</ItemTitle>
        <ItemDescription className="line-clamp-none">{t('signInHintDesc')}</ItemDescription>
      </ItemContent>
      <ItemActions>
        <Button
          size="xs"
          nativeButton={false}
          render={<a href={SIGN_IN_URL} target="_blank" rel="noreferrer" onClick={onHide} />}
        >
          FACEIT
          <ExternalLink />
        </Button>
        <Button variant="ghost" size="icon-xs" aria-label={t('dismiss')} title={t('dismiss')} onClick={onHide}>
          <X />
        </Button>
      </ItemActions>
    </Item>
  );
}

// The newest release's highlights, with a link to the full changelog on csdeaf.com.
function WhatsNew({ t, lang }: { t: T; lang: Lang }) {
  const release = RELEASE!;
  return (
    <>
      <p className="font-medium">{release.title[lang]}</p>
      <ul className="flex list-disc flex-col gap-1 pl-4 text-sm text-muted-foreground">
        {release.items[lang].map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <Button
        variant="link"
        size="sm"
        className="self-start px-0"
        nativeButton={false}
        render={<a href={CHANGELOG_URL} target="_blank" rel="noreferrer" />}
      >
        {t('allUpdates')}
        <ExternalLink />
      </Button>
    </>
  );
}
