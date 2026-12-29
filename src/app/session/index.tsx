import { useCallback, useEffect, useMemo, useState } from 'react';
import { Animated, Platform, ScrollView, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertPrompt } from '@/components/AlertPrompt';
import { Confetti } from '@/components/Confetti';
import { ExerciseCard } from '@/components/ExerciseCard';
import { Push } from '@/components/motion';
import { RatePrompt, soreOn } from '@/components/RateMuscle';
import { RackScene } from '@/components/Scenes';
import { Button, IconButton, LightStatusBar, Scroller, T, Touch } from '@/components/ui';
import { sync } from '@/lib/api';
import { clock, describePart, useWeight } from '@/lib/format';
import { complete, remove } from '@/lib/haptics';
import { useBack, useNow, useSides } from '@/lib/hooks';
import { recordText, type SetRecord } from '@/lib/records';
import { discardWorkout, elapsedMs, finishWorkout, get, setRest, toggleClock, useStore } from '@/lib/store';
import { blockOf, setCount } from '@/lib/training';
import { isCold } from '@/lib/warmup';
import { blend, makeStyles, radius, space, useTheme, type Hue } from '@/theme';

const efforts = [
  [2, 'green', 'Very easy', 'Could have gone all day'],
  [4, 'teal', 'Easy', 'Comfortable throughout'],
  [6, 'gold', 'Moderate', 'Working, four or so reps left'],
  [8, 'orange', 'Hard', 'Two reps left on most sets'],
  [10, 'pink', 'All out', 'Nothing left'],
] as const satisfies [number, Hue, string, string][];

export default function SessionScreen() {
  const { colors, pop, raised, vivid } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const sides = useSides();
  const active = useStore((s) => s.active);
  const sessions = useStore((s) => s.sessions);
  const sore = useMemo(() => (active ? soreOn(active, sessions, active.startedAt) : null), [active, sessions]);
  const [open, setOpen] = useState(() => get().active?.exercises[0]?.name ?? '');
  // In a superset the next exercise opens by itself, and a swapped-in one takes the old one's place.
  const turn = active?.turn;
  const [seen, setSeen] = useState(turn);
  if (turn !== seen) {
    setSeen(turn);
    if (turn) setOpen(turn);
  }
  const [rating, setRating] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [record, setRecord] = useState<(SetRecord & { name: string }) | null>(null);
  const hideRecord = useCallback(() => setRecord(null), []);
  const toggle = useCallback((name: string) => setOpen((o) => (o === name ? '' : name)), []);
  useBack(rating ? () => setRating(false) : null);

  if (!active) return leaving ? <View style={styles.root} /> : <Redirect href="/workouts" />;
  const sets = setCount(active.exercises);
  const links = active.exercises.map((e) => e.target.link);
  const partnersOf = (i: number) => {
    const [from, to] = blockOf(links, i);
    return active.exercises.slice(from, to + 1).filter((_, j) => from + j !== i).map((e) => e.name).join(' and ');
  };
  const running = active.resumedAt !== null;
  const recordKey = record && `${record.name}${record.part.kg}${record.part.reps}${record.part.seconds}`;
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/workouts'));

  const finish = (effort: number) => {
    setLeaving(true);
    const id = finishWorkout(effort);
    router.replace({ pathname: '/history/[id]', params: { id: id ?? '', finished: '1' } });
    void sync();
  };

  return (
    <View style={[styles.root, { paddingHorizontal: sides, paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.md }]}>
      <LightStatusBar />
      <View style={styles.glow} />
      <View style={styles.header}>
        <IconButton name={rating ? 'arrow-back' : 'chevron-down'} label={rating ? 'Back to exercises' : 'Minimise workout'}
          bg={raised} color={colors.onPanel} onPress={() => (rating ? setRating(false) : goBack())} />
        <View style={{ flex: 1 }}>
          <T variant="heading" color={colors.onPanel} numberOfLines={1}>{active.title}</T>
          <T variant="small" color={colors.onPanelMuted}>{running ? `${sets} ${sets === 1 ? 'set' : 'sets'} logged` : 'Paused'}</T>
        </View>
        <Clock />
        <IconButton name={running ? 'pause' : 'play'} label={running ? 'Pause timer' : 'Resume timer'} bg={colors.onPanel} color={colors.onFill} onPress={toggleClock} />
      </View>

      <SyncNote />
      {rating ? (
        <ScrollView contentContainerStyle={styles.content}>
          <T variant="title" color={colors.onPanel}>How hard was that?</T>
          {efforts.map(([value, hue, label, detail]) => (
            <Push key={value} accessibilityRole="button" style={styles.effort} onPress={() => {
              complete();
              finish(value);
            }}>
              <T variant="title" color={vivid ? pop[hue] : colors.light} style={{ width: 44 }}>{value}</T>
              <View style={{ flex: 1 }}>
                <T variant="label" color={colors.onPanel}>{label}</T>
                <T variant="small" color={colors.onPanelMuted}>{detail}</T>
              </View>
            </Push>
          ))}
        </ScrollView>
      ) : (
        <>
          <Scroller style={styles.content}>
            {active.exercises.length === 0 && <RackScene />}
            {active.exercises.map((e, i) => (
              <ExerciseCard key={e.name} exercise={e} open={open === e.name} cold={isCold(active.exercises, i)} partners={partnersOf(i)}
                last={i === active.exercises.length - 1} sore={sore?.get(e.name)} onToggle={toggle} onRecord={setRecord} />
            ))}
            <Button title="Add exercise" icon="add" bg={colors.panelRaised} color={colors.onPanel}
              onPress={() => router.push('/exercises?to=workout')} />
          </Scroller>
          {record && <RecordBanner key={recordKey} record={record} onDone={hideRecord} />}
          <RatePrompt />
          <RestTimer />
          {sets > 0 ? (
            <Button title="Finish workout" onPress={() => setRating(true)} />
          ) : (
            <Button title="Discard workout" bg={colors.panelRaised} color={colors.onPanel} onPress={() => {
              remove();
              setLeaving(true);
              goBack();
              discardWorkout();
              void sync();
            }} />
          )}
        </>
      )}
      {record && <Confetti key={recordKey} />}
    </View>
  );
}

/** On its own so the ticking clock redraws nothing else. */
function Clock() {
  const { colors } = useTheme();
  const active = useStore((s) => s.active);
  const now = useNow(500, active?.resumedAt != null);
  return (
    <T variant="heading" color={colors.onPanel} style={{ fontVariant: ['tabular-nums'] }}>
      {active ? clock(elapsedMs(active, now)) : ''}
    </T>
  );
}

/** Counts down after each set. The app's root ends the rest, so it works from any screen. */
function RestTimer() {
  const until = useStore((s) => s.active?.restUntil ?? null);
  // A new one for every rest, so that it starts from the time it is then.
  return until === null ? null : <Rest until={until} />;
}

function Rest({ until }: { until: number }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const upNext = useStore((s) => s.active?.upNext);
  const now = useNow(250);
  return (
    <View style={styles.rest}>
      <View style={styles.restRow}>
        <View style={{ flex: 1 }}>
          <T variant="label" color={colors.onFill} style={{ fontVariant: ['tabular-nums'] }}>Rest {clock(Math.max(until - now, 0) + 999)}</T>
          {upNext && <T variant="small" color={colors.onFill} numberOfLines={1}>{upNext}</T>}
        </View>
        <Button title="+30 sec" bg="#0000001A" color={colors.onFill} style={styles.restAction} onPress={() => setRest(until + 30_000)} />
        <Button title="Skip" bg="#0000001A" color={colors.onFill} style={styles.restAction} onPress={() => setRest(null)} />
      </View>
      <AlertPrompt color={colors.onFill} />
    </View>
  );
}

/** Cheers for a new record, then gets out of the way. */
function RecordBanner({ record, onDone }: { record: SetRecord & { name: string }; onDone: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const weight = useWeight();
  const [enter] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.spring(enter, { toValue: 1, friction: 6, useNativeDriver: Platform.OS !== 'web' }).start();
    const id = setTimeout(onDone, 7000);
    return () => clearTimeout(id);
  }, [enter, onDone]);
  return (
    <Animated.View accessibilityLiveRegion="polite" style={{ opacity: enter, transform: [{ scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }] }}>
      <Touch accessibilityRole="button" accessibilityHint="Closes this message" onPress={onDone} style={styles.record}>
        <Ionicons name="trophy" size={30} color={colors.onFill} />
        <View style={{ flex: 1 }}>
          <T variant="heading" color={colors.onFill}>New record! You’re going great.</T>
          <T variant="small" color={colors.onFill}>{record.name}: {describePart(record.part, weight)}, {recordText[record.kind]}</T>
        </View>
      </Touch>
    </Animated.View>
  );
}

/** Only says something when sets have been waiting for a while, which means there's no connection. */
function SyncNote() {
  const { colors } = useTheme();
  const styles = useStyles();
  const waiting = useStore((s) => s.setsWaiting > 0);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setStuck(waiting), waiting ? 6000 : 0);
    return () => clearTimeout(id);
  }, [waiting]);
  if (!waiting || !stuck) return null;
  return (
    <View style={styles.offline}>
      <Ionicons name="cloud-offline-outline" size={18} color={colors.onPanelMuted} />
      <T variant="small" color={colors.onPanelMuted} style={{ flex: 1 }}>No connection. Your sets are saved on this phone and will sync later.</T>
    </View>
  );
}

const useStyles = makeStyles(({ colors, sweep, tones }) => ({
  root: { flex: 1, backgroundColor: colors.panel },
  glow: { position: 'absolute', top: 0, left: 0, right: 0, height: 460, backgroundImage: `linear-gradient(to bottom, ${tones.violet.deep}, ${colors.panel})` },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  content: { paddingVertical: space.xl, gap: space.md },
  rest: { ...blend(tones.blue.fill, tones.blue.sweep), borderRadius: radius.lg, paddingLeft: space.xl, paddingRight: space.sm, paddingVertical: space.sm, marginBottom: space.md },
  restRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  record: { flexDirection: 'row', alignItems: 'center', gap: space.lg, padding: space.lg, marginBottom: space.md, borderRadius: radius.lg, ...blend(colors.accent, sweep) },
  offline: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingTop: space.md },
  restAction: { minHeight: 48, paddingHorizontal: space.md },
  effort: {
    flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 76, paddingHorizontal: space.lg,
    borderRadius: radius.md, backgroundColor: colors.panelRaised,
  },
}));
