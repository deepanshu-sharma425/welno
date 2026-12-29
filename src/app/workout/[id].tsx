import { useMemo } from 'react';
import { View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { ExercisePhoto } from '@/components/ExercisePhoto';
import { Tile } from '@/components/Tile';
import { categoryHue } from '@/components/rows';
import { Button, Card, Footer, IconButton, Screen, T, Touch } from '@/components/ui';
import { programs } from '@/data/programs';
import { builtIn, categoryFor, categoryIcon, minutesFor, toLog } from '@/data/routines';
import { plannedKcal } from '@/lib/calories';
import { duration, useWeight } from '@/lib/format';
import { useNow } from '@/lib/hooks';
import { suggestPart } from '@/lib/progression';
import { dayOfPlan, progressOf } from '@/lib/programs';
import { lastTime } from '@/lib/records';
import { begin } from '@/lib/haptics';
import { editRoutine, planFor, programDay, startWorkout, useStore } from '@/lib/store';
import { muscleNames } from '@/lib/training';
import { heart, heartPaint } from '@/models/heart';
import { looseKettlebell, looseKettlebellPaint } from '@/models/kettlebell';
import { mat, matPaint } from '@/models/mat';
import { makeStyles, radius, space, useTheme } from '@/theme';

/** What each kind of workout looks like, and how far to look down on it. */
const art = {
  Strength: { model: looseKettlebell, paint: looseKettlebellPaint, tilt: 0.16 }, Cardio: { model: heart, paint: () => heartPaint, tilt: 0.12, beat: 120 },
  Mobility: { model: mat, paint: matPaint, tilt: 0.42 },
} as const;

export default function WorkoutDetailScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { id, week } = useLocalSearchParams<{ id: string; week?: string }>();
  const weight = useWeight();
  const profile = useStore((s) => s.profile);
  const { goal } = profile;
  const active = useStore((s) => s.active);
  const sessions = useStore((s) => s.sessions);
  const now = useNow(60_000);
  const custom = useStore((s) => s.routines).find((r) => r.id === id);
  const following = useStore((s) => s.program);
  // A day of a programme: the week in the link, or the week they have reached.
  const day = dayOfPlan(id);
  const program = programs.find((p) => p.id === day?.id);
  const own = following?.id === program?.id ? following : null;
  const at = Number(week ?? (program && own && progressOf(program, own, sessions).next?.week) ?? 0);
  const plan = custom ?? builtIn.find((r) => r.id === id)
    ?? (program && day && day.day < program.days.length ? programDay(program, { week: Math.min(Math.max(at || 0, 0), program.weeks - 1), day: day.day }, own?.lighter ?? false) : undefined);
  if (!plan) return <Redirect href="/workouts" />;

  const { routine, changes } = planFor(plan, goal, sessions, now);
  const category = categoryFor(routine);
  const minutes = minutesFor(routine, goal);
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen hue="violet" rising>
        <View style={styles.bar}>
          <IconButton name="arrow-back" label="Go back"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/workouts'))} />
          {custom && (
            <IconButton name="create-outline" label="Edit routine" onPress={() => {
              editRoutine(custom);
              router.push('/routine');
            }} />
          )}
        </View>
        <Banner category={category} title={routine.title} />
        <T>{routine.summary}{program ? '.' : ''}{routine.items.some((i) => i.easy) ? ' This is a lighter week.' : ''}{!custom && !program && category === 'Strength' ? ` Sets and weights are for your goal: ${goal.toLowerCase()}.` : ''}</T>
        <View style={styles.bar}>
          <Fact value={`${minutes} min`} label="Duration" />
          <Fact value={`${plannedKcal(routine.items.map(toLog), goal, profile)} kcal`} label="Estimated burn" />
          <Fact value={category} label="Type" />
        </View>
        {changes.length > 0 && (
          <Card style={{ gap: space.xs }}>
            <T variant="label">Adjusted from your ratings</T>
            {changes.map((c) => <T key={c.muscle} color={colors.muted}>{muscleNames[c.muscle]}: one {c.by > 0 ? 'more set' : 'set fewer'} of {c.exercise}</T>)}
          </Card>
        )}
        <Card style={{ paddingVertical: space.sm }}>
          {routine.items.map((e, i) => {
            // A programme has no weights of its own, so show what the last time suggests.
            const kg = program ? suggestPart(0, e, lastTime(e.name, sessions)?.log ?? null, (x) => weight.step(x, 1)).kg : e.kg;
            return (
            <Touch key={e.name} accessibilityRole="button" accessibilityLabel={`How to do ${e.name}`} style={[styles.exercise, i > 0 && styles.divider]}
              onPress={() => router.push({ pathname: '/exercise', params: { name: e.name } })}>
              <ExercisePhoto name={e.name} />
              <View style={{ flex: 1, gap: 2 }}>
                <T variant="label">{e.name}</T>
                <T variant="small" color={colors.muted}>
                  {e.sets} × {e.seconds ? duration(e.seconds) : `${e.reps} reps`}{kg ? `, ${weight.lift(kg)}` : ''}{e.link && i < routine.items.length - 1 ? ', superset with the next one' : ''}
                </T>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.muted} />
            </Touch>
            );
          })}
        </Card>
      </Screen>
      <Footer>
        <Button
          title={active ? `Resume ${active.title}` : 'Start workout'}
          icon="play"
          onPress={() => {
            if (!active) {
              begin();
              startWorkout(plan);
            }
            router.push('/session');
          }}
        />
      </Footer>
    </View>
  );
}

function Banner({ category, title }: { category: keyof typeof art; title: string }) {
  const { colors, tones } = useTheme();
  const styles = useStyles();
  const { paint: paintIn, ...look } = art[category];
  const paint = useMemo(() => paintIn(colors.accent), [paintIn, colors.accent]);
  return (
    <View style={[styles.banner, { backgroundColor: tones[categoryHue[category]].deep }]}>
      <View style={styles.art}><Tile {...look} hue={categoryHue[category]} size={210} paint={paint} facing={null} returns={false} instead={categoryIcon[category]} label="" /></View>
      <T variant="title" color={colors.onPanel} style={{ maxWidth: '56%', pointerEvents: 'none' }}>{title}</T>
    </View>
  );
}

const Fact = ({ value, label }: { value: string; label: string }) => {
  const { colors } = useTheme();
  return (
    <View>
      <T variant="label">{value}</T>
      <T variant="small" color={colors.muted}>{label}</T>
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  bar: { flexDirection: 'row', justifyContent: 'space-between' },
  banner: { height: 210, borderRadius: radius.lg, padding: space.xl, justifyContent: 'flex-end', overflow: 'hidden' },
  art: { position: 'absolute', right: -12, top: 0 },
  exercise: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.md, gap: space.md },
  divider: { borderTopWidth: 1, borderTopColor: colors.bg },
}));
