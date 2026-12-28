import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Activity } from '@/components/Activity';
import { NextInProgram, useProgram } from '@/components/ProgramCard';
import { RoutineRow, SessionRow } from '@/components/rows';
import { Dashboard } from '@/components/Dashboard';
import { Mark } from '@/components/motion';
import { StreakBadge } from '@/components/Streak';
import { FoodSummary } from '@/components/FoodSummary';
import { StepsCard, StepsWeek } from '@/components/StepsCard';
import { TabHeader } from '@/components/TabHeader';
import { Button, Screen, T, Touch } from '@/components/ui';
import { WaterCard } from '@/components/WaterCard';
import { builtIn, findExercise } from '@/data/routines';
import { tap } from '@/lib/haptics';
import { useNow } from '@/lib/hooks';
import { intro } from '@/lib/metadata';
import { useSteps } from '@/lib/steps';
import { useStore } from '@/lib/store';
import { dayKey, freshest, lastDays, recovery, totalsByDay } from '@/lib/training';
import { makeStyles, radius, space, useTheme } from '@/theme';

const none = { kcal: 0, minutes: 0 };

export const generateMetadata = () => intro;

export default function HomeScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const sessions = useStore((s) => s.sessions);
  const steps = useSteps();
  const now = useNow(60_000);
  const todayKey = dayKey(now);
  const [picked, setPicked] = useState<string | null>(null);

  const days = useMemo(() => lastDays(7, new Date(`${todayKey}T12:00`)), [todayKey]);
  const totals = useMemo(() => totalsByDay(sessions), [sessions]);
  const selected = picked && days.some((d) => dayKey(d) === picked) ? picked : todayKey;
  const isToday = selected === todayKey;
  const date = new Date(`${selected}T12:00`);
  const { kcal, minutes } = totals[selected] ?? none;
  const thatDay = sessions.filter((s) => dayKey(s.startedAt) === selected);

  return (
    <Screen rising>
      <TabHeader title={isToday ? 'Today' : date.toLocaleDateString('en', { weekday: 'long' })} detail={date.toLocaleDateString('en', { month: 'long', day: 'numeric' })}>
        <StreakBadge />
      </TabHeader>

      <View style={styles.week}>
        <Mark at={days.findIndex((d) => dayKey(d) === selected)} of={7} gap={space.xs} color={colors.ink} round={radius.md} />
        {days.map((d) => {
          const key = dayKey(d);
          const on = key === selected;
          const trained = key in totals;
          return (
            <Pressable key={key} accessibilityRole="button" accessibilityLabel={`${d.toDateString()}${trained ? ', trained' : ''}`} accessibilityState={{ selected: on }}
              onPress={() => {
                tap();
                setPicked(key);
              }}
              style={styles.day}>
              <T variant="small" color={on ? colors.onInkMuted : colors.muted}>{d.toLocaleDateString('en', { weekday: 'narrow' })}</T>
              <T variant="label" color={on ? colors.onInk : colors.ink}>{d.getDate()}</T>
              <View style={[styles.trained, trained && { backgroundColor: colors.accent }]} />
            </Pressable>
          );
        })}
      </View>

      <Activity kcal={kcal} minutes={minutes} steps={steps.days[selected] ?? 0} counting={steps.status === 'connected'} isToday={isToday} />
      {isToday ? <Next now={now} /> : thatDay.length > 0 && <Finished sessions={thatDay} />}
      {isToday && <Dashboard now={now} />}
      {steps.known ? <StepsWeek days={days} selected={selected} onSelect={setPicked} /> : <StepsCard />}
      <Touch accessibilityLabel="Open food log" onPress={() => router.navigate({ pathname: '/food', params: { day: selected } })}>
        <FoodSummary day={selected} />
      </Touch>
      {isToday && <WaterCard day={todayKey} />}
      {isToday && thatDay.length > 0 && <Finished sessions={thatDay} />}
    </Screen>
  );
}

const Finished = ({ sessions }: { sessions: Parameters<typeof SessionRow>[0]['session'][] }) => (
  <View style={{ gap: space.md }}>
    <T variant="heading">Finished</T>
    {sessions.map((s) => <SessionRow key={s.id} session={s} />)}
  </View>
);

/** What to train now. */
function Next({ now }: { now: number }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const sessions = useStore((s) => s.sessions);
  const routines = useStore((s) => s.routines);
  const active = useStore((s) => s.active);
  const program = useProgram();
  // Suggest whatever trains the most recovered muscles, the user's own routines first.
  const next = useMemo(
    () => freshest([...routines, ...builtIn], (r) => r.items.flatMap((i) => findExercise(i.name)?.primary ?? []), recovery(sessions, now)),
    [routines, sessions, now]);
  return (
    <View style={{ gap: space.md }}>
      <T variant="heading">{active ? 'In progress' : 'Next workout'}</T>
      {active ? <Button title={`Resume ${active.title}`} icon="play" onPress={() => router.push('/session')} /> : program?.next ? <NextInProgram now={now} /> : (
        <>
          <RoutineRow routine={next.pick} />
          {sessions.length > 0 && (
            <T variant="small" color={colors.muted}>
              {next.ready ? 'Picked because these muscles have recovered.' : 'Your least tired option. A rest day would be fine too.'}
            </T>
          )}
        </>
      )}
      <View style={styles.pair}>
        {!active && <Button title="Build one" icon="flash" bg={colors.surface} style={styles.half} onPress={() => router.push('/generate')} />}
        <Button title="Ask the coach" icon="chatbubble-ellipses" bg={colors.surface} style={styles.half} onPress={() => router.push('/coach')} />
      </View>
    </View>
  );
}

const useStyles = makeStyles(() => ({
  week: { flexDirection: 'row', gap: space.xs },
  day: { flex: 1, minHeight: 68, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: 2 },
  trained: { width: 5, height: 5, borderRadius: 3, marginTop: 2 },
  // One under the other where they don't fit side by side.
  pair: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  half: { flexGrow: 1, paddingHorizontal: space.md },
}));
