import { use, useEffect, useState } from 'react';
import { AccessibilityInfo, BackHandler, Platform, useWindowDimensions } from 'react-native';
import { BottomTabBarHeightContext } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { space } from '@/theme';

/** How high the menu at the bottom is, and how much of the screen it covers with the space around it. */
export const BAR = 64;
export const barHeight = (bottom: number) => space.lg + BAR + Math.max(bottom + space.xs, space.md);

/** Room to keep free under a page for that menu. 0 on screens without it. */
export function useBarSpace() {
  const { bottom } = useSafeAreaInsets();
  return use(BottomTabBarHeightContext) === undefined ? 0 : barHeight(bottom);
}

/** The room to leave on both sides of a page. In a wide window, as on a computer, that keeps it to the middle. */
export const useSides = (least: number = space.xl) => Math.max(least, (useWindowDimensions().width - 680) / 2);

/** The current time, refreshed on an interval. */
export function useNow(everyMs: number, running = true, refreshOn?: unknown) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    // A finished session may be newer than the last tick, even when Home stayed mounted.
    const refresh = refreshOn === undefined ? undefined : setTimeout(() => setNow(Date.now()), 0);
    const id = setInterval(() => setNow(Date.now()), everyMs);
    return () => {
      clearTimeout(refresh);
      clearInterval(id);
    };
  }, [everyMs, running, refreshOn]);
  return now;
}

/** Null until the system setting is known. */
export function useReducedMotion() {
  const [reduced, setReduced] = useState<boolean | null>(null);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduced, () => setReduced(false));
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => sub.remove();
  }, []);
  return reduced;
}

/** Makes Android's Back button step back inside a screen instead of leaving it. Null leaves Back as it is. */
export function useBack(onBack: (() => void) | null) {
  useEffect(() => {
    if (!onBack || Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => sub.remove();
  }, [onBack]);
}
