import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider, usePathname } from 'expo-router';
import { addNetworkStateListener } from 'expo-network';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useEffectEvent, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AppState, Keyboard, Platform, useColorScheme, View } from 'react-native';
import { Image } from 'expo-image';
import About from './about';
import DeleteAccount from './delete-account';
import Privacy from './privacy';
import { Opening } from '@/components/Opening';
import { Problem } from '@/components/Problem';
import { news } from '@/data/news';
import { backFromGoogle, checkSession, useOpening, wait } from '@/lib/account';
import { refresh, sync, syncNow, syncSoon } from '@/lib/api';
import { light } from '@/lib/device';
import { toLoad } from '@/lib/fonts';
import { restOver, soon } from '@/lib/haptics';
import { lastSeconds } from '@/lib/moments';
import { newestOf } from '@/lib/news';
import { fetchNews } from '@/lib/news-feed';
import { alertAccess, setRestAlert, setTimerOnScreen } from '@/lib/rest-alert';
import { progressOf } from '@/lib/programs';
import { setReminders } from '@/lib/reminders';
import { refreshSteps, useSteps } from '@/lib/steps';
import { useLookout, useUpdate } from '@/lib/updates';
import { refreshVitals } from '@/lib/vitals';
import { updateWidget } from '@/lib/widget';
import { get, programOf, set, setLook, setRest, unsent, useStore } from '@/lib/store';
import { dayKey } from '@/lib/training';
import { allShown, fresh } from '@/lib/trophies';
import { useTrophies } from '@/lib/use-trophies';
import { getTheme, ThemeContext } from '@/theme';

// Keeps the tabs underneath when a workout is opened from a link, and the tab bar in place when one screen can't be drawn.
export const unstable_settings = { anchor: '(tabs)', screenErrorBoundary: Problem };
/** For anything around the screens. */
export { Problem as ErrorBoundary };

/** Pages with nothing personal on them. The server can write these out in full, for visitors and checks that don't run JavaScript. */
const readable: Record<string, () => ReactNode> = { '/about': About, '/privacy': Privacy, '/delete-account': DeleteAccount };

const never = () => () => {};

/** Ends each rest on time wherever the person is in the app, and keeps the notification in step with the timer. */
function useRestTimer() {
  const until = useStore((s) => s.active?.restUntil ?? null);
  const upNext = useStore((s) => s.active?.upNext);
  const alerts = useStore((s) => s.look.alerts);
  const path = usePathname();
  useEffect(() => setTimerOnScreen(path === '/session'), [path]);
  useEffect(() => setRestAlert(alerts ? until : null, upNext), [alerts, until, upNext]);
  useEffect(() => {
    if (until === null) return;
    const id = setTimeout(() => {
      // Timers stop while the phone is locked, so this can run late. The notification has already gone off by then.
      if (AppState.currentState === 'active' && Date.now() - until < 3000) restOver();
      setRest(null);
    }, Math.max(until - Date.now(), 0));
    // Three, two, one, so nobody has to watch the clock.
    const count = lastSeconds(until, Date.now()).map((wait) => setTimeout(() => AppState.currentState === 'active' && soon(), wait));
    return () => [id, ...count].forEach(clearTimeout);
  }, [until]);
}

/** Keeps the reminders for the weeks ahead right: after a workout, a change of plan, a new day, or once the phone allows them on time. */
function useReminders() {
  const remind = useStore((s) => s.look.remind);
  const loggedIn = useStore((s) => s.account !== null);
  const program = useStore((s) => s.program);
  const last = useStore((s) => s.sessions[0]?.startedAt ?? 0);
  const [today, setToday] = useState(() => dayKey(Date.now()));
  const [access, setAccess] = useState('');
  useEffect(() => {
    const check = () => void alertAccess().then(setAccess, () => {});
    check();
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      setToday(dayKey(Date.now()));
      check();
    });
    return () => sub.remove();
  }, []);
  useEffect(() => {
    const plan = programOf(program);
    const next = plan && program ? progressOf(plan, program, get().sessions).next : null;
    setReminders(remind.on && loggedIn ? remind : null, dayKey(last) === today, plan && next ? plan.days[next.day].title : null);
  }, [remind, loggedIn, program, last, today, access]);
}

/** Backs up whatever changes, wherever in the app that was. */
function Backup() {
  const waiting = useStore(unsent);
  useEffect(() => {
    if (waiting) syncSoon();
  }, [waiting]);
  return null;
}

/** Does something as soon as nobody is in the middle of anything: not in a workout, not typing, and on one of these pages for a moment. */
function useQuietMoment(due: boolean, pages: RegExp, wait: number, go: () => void) {
  const busy = useStore((s) => s.active !== null);
  const path = usePathname();
  const quiet = due && !busy && pages.test(path);
  const then = useEffectEvent(go);
  useEffect(() => {
    if (!quiet) return;
    let id = setTimeout(function look() {
      if (AppState.currentState !== 'active' || Keyboard.isVisible()) id = setTimeout(look, 1_000);
      else then();
    }, wait);
    return () => clearTimeout(id);
  }, [quiet, wait]);
}
/** The five tabs, and the page where a finished workout ends up. */
const [tabs, calm] = [/^\/(workouts|recovery|food|stats)?$/, /^\/(workouts|recovery|food|stats|history\/.+)?$/];

/** Brings out a trophy soon after it's won. */
function Winner() {
  const all = useTrophies();
  const shown = useStore((s) => s.shown);
  useEffect(() => {
    // What someone won before there were trophies is on the shelf from the start.
    if (!shown) set({ shown: allShown(all) });
  }, [shown, all]);
  useQuietMoment(!!shown && fresh(all, shown).length > 0, calm, 900, () => router.push('/won'));
  return null;
}

const newest = newestOf(news);
/** After "Later", nobody is asked again for this long. */
const LATER = 12 * 3_600_000;
let asked = 0;
/** Says that there's a new version and what's in it. Afterwards, it says once what's new, unless they read that before. */
function NewVersion() {
  useLookout();
  const { waiting } = useUpdate();
  const seen = useStore((s) => s.look.news);
  const loggedIn = useStore((s) => s.account !== null);
  useEffect(() => {
    // Someone who has just got the app has nothing to catch up on.
    if (seen === undefined && !loggedIn) setLook({ news: newest });
  }, [seen, loggedIn]);
  const unread = loggedIn && (seen === undefined || seen < newest);
  useQuietMoment(waiting || unread, tabs, 1_600, () => {
    if (waiting && Date.now() - asked > LATER) {
      asked = Date.now();
      // What it brings is there when the sheet opens, unless the connection is slow.
      void Promise.race([fetchNews(), wait(3_000)]).then(() => router.push('/news?get=1'));
    } else if (unread) router.push('/news?unread=1');
  });
  return null;
}

export default function RootLayout() {
  // On the web, wait for the browser: prerendered pages can't know what is saved on this device.
  const hydrated = useSyncExternalStore(never, () => true, () => false);
  const [loaded, error] = useFonts(toLoad());
  const systemDark = useColorScheme() === 'dark';
  const look = useStore((s) => s.look);
  const theme = getTheme(look, systemDark);
  const account = useStore((s) => s.account);
  const opening = useOpening();
  const path = usePathname();
  useRestTimer();
  useReminders();
  const ready = useStore((s) => s.profile.ready);
  // With nobody logged in here, ask the server first: a Google login may have just come back.
  const [checked, setChecked] = useState(() => get().account !== null);

  useEffect(() => updateWidget(), [account]);
  // Steps are saved with whoever is logged in.
  const id = account?.id;
  const { status: stepStatus } = useSteps();
  useEffect(() => void refreshSteps(), [id]);
  useEffect(() => {
    if (!id || stepStatus !== 'connected') return;
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') void refreshSteps();
    }, 60_000);
    return () => clearInterval(timer);
  }, [id, stepStatus]);
  useEffect(() => {
    void refreshVitals();
    const session = checkSession(backFromGoogle);
    void session.then(sync);
    // Don't keep a new visitor waiting on a slow connection. Someone back from Google is logging in, so never send them to the start.
    void Promise.race([session, wait(backFromGoogle ? 25_000 : 4_000)]).then(() => {
      if (backFromGoogle && !get().account && Platform.OS === 'web') window.location.replace('/account?failed=google');
      else setChecked(true);
    });
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'background' && light) void Image.clearMemoryCache();
      // The widget is out of sight until now.
      if (next === 'background') updateWidget();
      if (next !== 'active') return;
      void refreshSteps();
      void refreshVitals();
      void refresh();
    });
    // Gyms often have no signal, so send what was logged as soon as it comes back.
    let online = true;
    const network = addNetworkStateListener(({ isConnected, isInternetReachable }) => {
      const now = isConnected !== false && isInternetReachable !== false;
      if (now && !online) syncNow();
      online = now;
    });
    return () => {
      sub.remove();
      network.remove();
    };
  }, []);

  const { colors, isDark } = theme;
  const navigation = useMemo(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return { ...base, colors: { ...base.colors, background: colors.bg, primary: colors.ink, text: colors.ink } };
  }, [colors, isDark]);

  if (!hydrated) {
    const Page = readable[path];
    return Page ? <Page /> : <View style={{ flex: 1 }} />;
  }
  const lettered = loaded || error !== null;
  if (!lettered || (!account && !checked)) {
    // Words shown before their font has loaded get cut off, so they wait for it.
    return <ThemeContext value={theme}><Opening text={lettered && (backFromGoogle || opening) ? 'Logging you in…' : undefined} /></ThemeContext>;
  }

  // Where to go once logged in. Without this, a new account would land on a page that is open to everyone, such as About.
  const inside = ready ? '(tabs)' : 'setup';
  return (
    <ThemeContext value={theme}>
      <ThemeProvider value={navigation}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <NewVersion />
        <Backup />
        {account && ready && <Winner />}
        {/* Android's own way of opening a page barely moves. This one slides in, and the page behind it gives way. */}
        <Stack screenOptions={{ headerShown: false, animation: Platform.OS === 'android' ? 'ios_from_right' : 'default' }}>
          <Stack.Protected guard={!account} redirectTo={inside}>
            <Stack.Screen name="welcome" />
          </Stack.Protected>
          <Stack.Protected guard={!account || !!account.expired} redirectTo={inside}>
            <Stack.Screen name="account" />
          </Stack.Protected>
          <Stack.Protected guard={!!account && !ready} redirectTo={account ? '(tabs)' : 'welcome'}>
            <Stack.Screen name="setup" />
          </Stack.Protected>
          <Stack.Protected guard={!!account && ready} redirectTo={account ? 'setup' : 'welcome'}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="profile" />
            <Stack.Screen name="settings" />
            <Stack.Screen name="weight" />
            <Stack.Screen name="weigh-ins" />
            <Stack.Screen name="steps" />
            <Stack.Screen name="records" />
            <Stack.Screen name="trophies" />
            <Stack.Screen name="trophy/[kind]" />
            <Stack.Screen name="won" options={{ animation: 'fade', gestureEnabled: false }} />
            <Stack.Screen name="news" options={{ animation: 'fade', presentation: 'transparentModal' }} />
            <Stack.Screen name="exercises" />
            <Stack.Screen name="exercise" />
            <Stack.Screen name="new-exercise" />
            <Stack.Screen name="swap" />
            <Stack.Screen name="note" />
            <Stack.Screen name="program/[id]" />
            <Stack.Screen name="body" />
            <Stack.Screen name="coach" />
            <Stack.Screen name="food/scan" />
            <Stack.Screen name="routine" />
            <Stack.Screen name="generate" />
            <Stack.Screen name="progress" />
            <Stack.Screen name="burn" />
            <Stack.Screen name="food/add" />
            <Stack.Screen name="food/amount" />
            <Stack.Screen name="food/create" />
            <Stack.Screen name="food/meals" />
            <Stack.Screen name="history/[id]" />
            <Stack.Screen name="share" />
            <Stack.Screen name="session/index" options={{ gestureEnabled: false }} />
            <Stack.Screen name="workout/[id]" />
          </Stack.Protected>
        </Stack>
        {opening && <Opening text="Logging you in…" />}
      </ThemeProvider>
    </ThemeContext>
  );
}
