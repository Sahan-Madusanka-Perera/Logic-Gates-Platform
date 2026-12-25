import { type ReactNode, Suspense, useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { IconExam, IconKMap, IconLab, IconLearn, IconMoon, IconOffline, IconPractice, IconProgress, IconSolve, IconSun, LogoMark } from '@/components/icons';
import { useLang, useSay } from '@/i18n';
import { badgeById } from '@/lib/progress/badges';
import { subscribe, takeFreshBadges, updateSettings, useProgress } from '@/lib/progress/store';

interface NavItem {
  to: string;
  label: string;
  si: string;
  icon: typeof IconLearn;
  /** Also shown as current on these paths. */
  also?: string[];
}

const NAV: NavItem[] = [
  { to: '/learn', label: 'Learn', si: 'ඉගෙනීම', icon: IconLearn, also: ['/start', '/laws'] },
  { to: '/solve', label: 'Solver', si: 'විසඳන්න', icon: IconSolve },
  { to: '/kmap', label: 'K-map', si: 'K-map', icon: IconKMap },
  { to: '/lab', label: 'Circuits', si: 'පරිපථ', icon: IconLab },
  { to: '/practice', label: 'Practice', si: 'පුහුණුව', icon: IconPractice, also: ['/diagnostic'] },
  { to: '/exam', label: 'Exam', si: 'විභාගය', icon: IconExam },
  { to: '/progress', label: 'Progress', si: 'ප්‍රගතිය', icon: IconProgress },
];

/** On a phone, five fit. Exam and Progress are in the bar at the top of Practice. */
const PHONE = NAV.slice(0, 5).map((n) => (n.to === '/practice' ? { ...n, also: ['/diagnostic', '/exam', '/progress'] } : n));

/** Pages with no Sinhala text yet. In Sinhala they say so, and are marked as English for screen readers. */
const ENGLISH_ONLY = ['/exam', '/progress', '/diagnostic', '/about', '/lab/builder'];

const isCurrent = (n: NavItem, path: string) => [n.to, ...(n.also ?? [])].some((p) => path === p || path.startsWith(`${p}/`));

function useResolvedTheme(): 'light' | 'dark' {
  const { theme, motion } = useProgress().settings;
  const [systemDark, setSystemDark] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => setSystemDark(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  const resolved = theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;
  useEffect(() => {
    document.documentElement.dataset.theme = resolved;
    if (motion === 'system') delete document.documentElement.dataset.motion;
    else document.documentElement.dataset.motion = motion;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', resolved === 'dark' ? '#0a1311' : '#14214a');
  }, [resolved, motion]);
  return resolved;
}

function useOnline(): boolean {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return online;
}

function useServiceWorkerUpdate(): { ready: boolean; apply: () => void } {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const accepted = useRef(false);
  useEffect(() => {
    if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
    let reloading = false;
    // Reload only for an update the learner accepted. The first install also changes
    // the controller (clients.claim), and reloading then could lose an answer in progress.
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading || !accepted.current) return;
      reloading = true;
      window.location.reload();
    });
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`)
      .then((reg) => {
        if (reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting);
        reg.addEventListener('updatefound', () => {
          const sw = reg.installing;
          sw?.addEventListener('statechange', () => {
            if (sw.state === 'installed' && navigator.serviceWorker.controller) setWaiting(sw);
          });
        });
      })
      .catch(() => {
        /* Offline support is optional; the app works without it. */
      });
  }, []);
  return {
    ready: waiting !== null,
    apply: () => {
      accepted.current = true;
      waiting?.postMessage('SKIP_WAITING');
    },
  };
}

function BadgeToasts() {
  const say = useSay();
  const [items, setItems] = useState<string[]>([]);
  useEffect(
    () =>
      subscribe(() => {
        const fresh = takeFreshBadges();
        if (fresh.length > 0) setItems((x) => [...x, ...fresh]);
      }),
    [],
  );
  useEffect(() => {
    if (items.length === 0) return;
    const t = window.setTimeout(() => setItems((x) => x.slice(1)), 5000);
    return () => window.clearTimeout(t);
  }, [items]);
  const id = items[0];
  const badge = id ? badgeById(id) : undefined;
  if (!badge) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 md:bottom-8" role="status" aria-live="polite">
      <div className="pop-in pointer-events-auto flex max-w-sm items-center gap-3 rounded-2xl border border-hi-strong bg-surface px-4 py-3 shadow-card">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-hi font-mono text-lg font-bold text-[#1d1400]">1</span>
        <div className="text-sm">
          <div className="font-semibold">{say('Badge earned:', 'පදක්කමක් ලැබුණා:')} {badge.title}</div>
          <div className="text-ink-2">{badge.description}</div>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => setItems((x) => x.slice(1))} aria-label={say('Dismiss', 'වසන්න')}>
          OK
        </button>
      </div>
    </div>
  );
}

export function PageLoading() {
  const say = useSay();
  return (
    <div className="flex min-h-[40vh] items-center justify-center" role="status">
      <div className="flex items-center gap-3 text-ink-2">
        <span className="h-3 w-3 animate-pulse rounded-full bg-hi" />
        {say('Loading…', 'පූරණය වෙමින්…')}
      </div>
    </div>
  );
}

export function Layout({ children }: { children?: ReactNode }) {
  const theme = useResolvedTheme();
  const online = useOnline();
  const update = useServiceWorkerUpdate();
  const { pathname } = useLocation();
  const settings = useProgress().settings;
  const lang = useLang();
  const say = useSay();

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);

  const englishOnly = lang === 'si' && ENGLISH_ONLY.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const toggleTheme = () => updateSettings({ theme: theme === 'dark' ? 'light' : 'dark' });

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:shadow-card">
        {say('Skip to content', 'අන්තර්ගතයට යන්න')}
      </a>
      <header className="no-print sticky top-0 z-40 bg-cover text-cover-ink">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-4 px-4 md:h-16">
          <Link to="/" className="flex items-center gap-2.5 rounded-lg" aria-label={say('Logic Gates Learning Lab, home', 'Logic Gates Learning Lab, මුල් පිටුව')}>
            <LogoMark />
            <span className="whitespace-nowrap text-lg font-bold leading-tight tracking-tight md:max-lg:sr-only">Logic Gates</span>
          </Link>
          <nav aria-label={say('Main', 'ප්‍රධාන මෙනුව')} className="ml-auto hidden h-full items-stretch md:flex">
            {NAV.map((n) => {
              const current = isCurrent(n, pathname);
              return (
                <Link
                  key={n.to}
                  to={n.to}
                  aria-current={current ? 'page' : undefined}
                  className={`flex items-center whitespace-nowrap border-b-4 px-2 pt-1 font-semibold lg:px-3.5 ${current ? 'border-hi text-cover-ink' : 'border-transparent text-cover-ink-2 hover:text-cover-ink'}`}
                >
                  {say(n.label, n.si)}
                </Link>
              );
            })}
          </nav>
          <button type="button" lang={lang === 'si' ? 'en' : 'si'} onClick={() => updateSettings({ lang: lang === 'si' ? 'en' : 'si' })} className="ml-auto flex h-11 shrink-0 items-center rounded-lg border-[1.5px] border-cover-ink-2 px-3 font-semibold hover:bg-white/10 md:ml-1">
            {lang === 'si' ? 'English' : 'සිංහල'}
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-white/10"
            aria-label={theme === 'dark' ? say('Switch to light theme', 'ලා පැහැති තේමාවට මාරු වන්න') : say('Switch to dark theme', 'අඳුරු තේමාවට මාරු වන්න')}
            title={settings.theme === 'system' ? say('Following your device theme', 'ඔබේ උපාංගයේ තේමාව අනුවයි') : undefined}
          >
            {theme === 'dark' ? <IconSun /> : <IconMoon />}
          </button>
        </div>
        {!online && (
          <div className="flex items-center justify-center gap-2 bg-hi px-4 py-1.5 text-center text-sm font-semibold text-[#1d1400]" role="status">
            <IconOffline size={16} /> {say('You are offline. Everything here still works.', 'ඔබ දැන් offline. නමුත් මෙහි සියල්ල තවමත් වැඩ කරයි.')}
          </div>
        )}
        {update.ready && (
          <div className="flex items-center justify-center gap-3 bg-accent px-4 py-1.5 text-xs font-semibold text-accent-ink" role="status">
            {say('A new version is ready.', 'අලුත් අනුවාදයක් සූදානම්.')}
            <button className="rounded-md bg-accent-ink/15 px-2 py-0.5 underline" onClick={update.apply}>
              {say('Reload now', 'නැවත පූරණය කරන්න')}
            </button>
          </div>
        )}
      </header>

      <main id="main" className="flex-1 pb-10">
        {englishOnly && (
          <p className="no-print border-b border-line bg-surface-2 px-4 py-2 text-center text-ink-2" role="note">
            මේ පිටුව දැනට ඇත්තේ ඉංග්‍රීසියෙන් පමණි.
          </p>
        )}
        <div lang={englishOnly ? 'en' : undefined}>
          <Suspense fallback={<PageLoading />}>{children ?? <Outlet />}</Suspense>
        </div>
      </main>

      <footer className="no-print border-t border-line pb-24 pt-6 text-ink-2 md:pb-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4">
          <span>{say('Free for every student. No account and no ads.', 'හැම සිසුවෙකුටම නොමිලේ. ගිණුමක් හෝ දැන්වීම් නැත.')}</span>
          {[
            ['/start', say('Start from zero', 'මුල සිටම පටන් ගනිමු')],
            ['/laws', say('The laws', 'නීති')],
            ['/about', say('About, sources & privacy', 'අප ගැන, මූලාශ්‍ර සහ පෞද්ගලිකත්වය')],
          ].map(([to, label]) => (
            <Link key={to} to={to as string} className="inline-flex min-h-9 items-center underline underline-offset-4">
              {label}
            </Link>
          ))}
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 lg:ml-auto">
            <span className="basis-full sm:basis-auto">
              Made with{' '}
              <span role="img" aria-label="love">
                ❤️
              </span>{' '}
              by <strong className="text-ink">Sahan Perera</strong>
            </span>
            {[
              ['https://github.com/Sahan-Madusanka-Perera', 'GitHub'],
              ['https://www.instagram.com/sahan._perera/', 'Instagram'],
            ].map(([href, label]) => (
              <a key={href} href={href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center underline underline-offset-4">
                {label}
                <span className="sr-only">{say(' (opens in a new tab)', ' (අලුත් ටැබ් එකක විවෘත වේ)')}</span>
              </a>
            ))}
          </p>
        </div>
      </footer>

      <nav aria-label={say('Main', 'ප්‍රධාන මෙනුව')} className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-line-strong bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
        <ul className="grid grid-cols-5">
          {PHONE.map((n) => {
            const current = isCurrent(n, pathname);
            return (
              <li key={n.to}>
                <Link
                  to={n.to}
                  aria-current={current ? 'page' : undefined}
                  className={`flex h-16 flex-col items-center justify-center gap-1 border-t-4 font-semibold ${lang === 'si' ? 'text-[0.8125rem]' : 'text-sm'} ${current ? 'border-accent text-accent' : 'border-transparent text-ink-2'}`}
                >
                  <n.icon size={22} />
                  {say(n.label, n.si)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <BadgeToasts />
    </div>
  );
}
