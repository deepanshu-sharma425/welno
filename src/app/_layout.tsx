import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, usePathname } from 'expo-router';
import { addNetworkStateListener } from 'expo-network';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AppState, Platform, useColorScheme, View } from 'react-native';
import { Image } from 'expo-image';
import About from './about';
import DeleteAccount from './delete-account';
import Privacy from './privacy';
import { Opening } from '@/components/Opening';
import { Problem } from '@/components/Problem';
import { backFromGoogle, checkSession, useOpening, wait } from '@/lib/account';
import { refresh, sync, syncNow, syncSoon } from '@/lib/api';
import { light } from '@/lib/device';
import { toLoad } from '@/lib/fonts';
import { restOver } from '@/lib/haptics';
import { alertAccess, setRestAlert, setTimerOnScreen } from '@/lib/rest-alert';
import { progressOf } from '@/lib/programs';
import { setReminders } from '@/lib/reminders';
import { refreshSteps } from '@/lib/steps';
import { useNewVersion } from '@/lib/updates';
import { refreshVitals } from '@/lib/vitals';
import { updateWidget } from '@/lib/widget';
import { get, programOf, setRest, unsent, useStore } from '@/lib/store';
import { dayKey } from '@/lib/training';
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
    return () => clearTimeout(id);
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

/** A component of its own, as it renders again with every step of a download. */
function NewVersion({ background }: { background: string }) {
  useNewVersion(background);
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
  useEffect(() => void refreshSteps(), [id]);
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
        <NewVersion background={colors.bg} />
        <Backup />
        <Stack screenOptions={{ headerShown: false }}>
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
