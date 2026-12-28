import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BodyModel } from '@/components/BodyModel';
import { Dumbbell } from '@/components/Dumbbell';
import { HeatBody } from '@/components/HeatBody';
import { Model3D } from '@/components/Model3D';
import { Rings } from '@/components/Rings';
import { Button, LightStatusBar, PrivacyLink, T } from '@/components/ui';
import { light } from '@/lib/device';
import { tap } from '@/lib/haptics';
import { useReducedMotion, useSides } from '@/lib/hooks';
import { intro } from '@/lib/metadata';
import type { Heat } from '@/lib/training';
import { metals as prizeMetals } from '@/lib/trophies';
import { medal, medalPaint, metals } from '@/models/medal';
import { prizePaint, shapes } from '@/models/prizes';
import { getTheme, space, ThemeContext, useTheme } from '@/theme';
import { useStore } from '@/lib/store';

const worked: Heat = { chest: 0.9, deltoids: 0.6, triceps: 0.55, quadriceps: 0.75, 'upper-back': 0.7, gluteal: 0.4 };
const none: Heat = {};
const pages = [
  { title: 'Train with a plan', text: 'Log sets and drop sets from 897 exercises, with a rest timer that starts itself.' },
  { title: 'See what you worked', text: 'Every workout lights up your muscles, then shows how long each one needs to recover.' },
  { title: 'Know if it was good', text: 'Get a score for your own goal, with what to change next time.' },
  { title: 'Win trophies', text: 'Nine kinds, from bronze to diamond, for your streak, your lifts, your steps and more.' },
];
/** A few of them, and the metal to show each one in. */
const parade = [['lifted', 2], ['streak', 0], ['steps', 5], ['records', 3], ['crown', 2], ['workouts', 1]] as const;

export const generateMetadata = () => intro;

/** Always dark, whatever the phone is set to. */
export default function WelcomeScreen() {
  const look = useStore((s) => s.look);
  return (
    <ThemeContext value={getTheme({ ...look, mode: 'Dark' }, true)}>
      <Welcome />
    </ThemeContext>
  );
}

function Welcome() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const sides = useSides();
  const { width, height } = useWindowDimensions();
  const [page, setPage] = useState(0);
  /** The pages someone has been to. Their models are only made then, and light phones keep one at a time. */
  const [far, setFar] = useState(0);
  const [flat, setFlat] = useState(false);
  const drawn = (i: number) => (light ? i === page : i <= far);
  const score = useMemo(() => medalPaint(92, metals.Good, colors.accent), [colors.accent]);
  const fail = () => setFlat(true);
  // On a low phone, the words come first.
  const art = Math.min(width - 40, height * 0.44, height - 420, 400);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.xl }}>
      <LightStatusBar />
      <T variant="heading" style={{ paddingHorizontal: sides }}>Welno</T>
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={{ flex: 1 }} scrollEventThrottle={32}
        onScroll={(e) => {
          const next = Math.max(0, Math.min(pages.length - 1, Math.round(e.nativeEvent.contentOffset.x / width)));
          if (next !== page) tap();
          setPage(next);
          setFar((f) => Math.max(f, next));
        }}>
        {pages.map(({ title, text }, i) => (
          <View key={title} style={[styles.page, { width, paddingHorizontal: sides }]}>
            <View style={styles.art}>
              {!drawn(i) ? null : i === 0 ? <Dumbbell size={art} back={colors.bg} accent={colors.accent} paused={page !== 0} /> : i === 1 ? (
                flat ? <View style={{ width: art }}><HeatBody heat={page === 1 ? worked : none} ms={1200} /></View>
                  : <BodyModel heat={page === 1 ? worked : none} size={art} picked={null} back={colors.bg} paused={page !== 1} label="A body with the muscles you worked lit up" onFail={fail} />
              ) : i === 2 ? (
                flat ? <Rings size={art} stroke={24} track={colors.panelRaised} rings={[{ progress: 0.92, color: colors.accent }]}><T variant="display">92</T></Rings>
                  : <Model3D model={medal(92)} paint={score} size={art} back={colors.bg} accent={colors.accent} facing={0} tilt={0.1} paused={page !== 2} label="A medal with a score of 92" onFail={fail} />
              ) : <Parade size={art} on={page === 3} />}
            </View>
            <T variant="title" style={{ fontSize: Math.min(width / 11.5, 32) }}>{title}</T>
            <T color={colors.muted}>{text}</T>
          </View>
        ))}
      </ScrollView>
      <View style={[styles.footer, { paddingHorizontal: sides }]}>
        <View style={styles.dots} accessible accessibilityLabel={`Page ${page + 1} of ${pages.length}`}>
          {pages.map((p, i) => <View key={p.title} style={[styles.dot, { backgroundColor: i === page ? colors.accent : colors.panelRaised }]} />)}
        </View>
        <Button title="Create account" onPress={() => router.push('/account?mode=signup')} />
        <Button title="I have an account" bg={colors.surface} onPress={() => router.push('/account?mode=login')} />
        <PrivacyLink />
      </View>
    </View>
  );
}

/** One trophy after another, each made of the dust of the one before. */
function Parade({ size, on }: { size: number; on: boolean }) {
  const { colors } = useTheme();
  const still = useReducedMotion();
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (!on || still !== false) return;
    const id = setInterval(() => setAt((n) => (n + 1) % parade.length), 3_600);
    return () => clearInterval(id);
  }, [on, still]);
  const [kind, metal] = parade[at];
  const paint = useMemo(() => prizePaint(kind, prizeMetals[metal].color, 1, colors.accent), [kind, metal, colors.accent]);
  return <Model3D model={shapes[kind]('10')} paint={paint} size={size} back={colors.bg} accent={colors.accent} tilt={0.12} paused={!on} label="Trophies" />;
}

const styles = StyleSheet.create({
  page: { gap: space.md, justifyContent: 'flex-end', paddingBottom: space.xl },
  art: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  footer: { gap: space.md },
  dots: { flexDirection: 'row', gap: space.sm, paddingBottom: space.sm },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
