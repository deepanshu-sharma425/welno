import { useMemo } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { programs } from '@/data/programs';
import { findExercise } from '@/data/routines';
import { isLightWeek, planIdOf, progressOf } from '@/lib/programs';
import { useStore } from '@/lib/store';
import { freshest, recovery } from '@/lib/training';
import { makeStyles, radius, space, useTheme } from '@/theme';
import { LinkRow } from './rows';
import { T, Touch } from './ui';

/** The programme this person follows and where they are in it, or null. */
export function useProgram() {
  const following = useStore((s) => s.program);
  const sessions = useStore((s) => s.sessions);
  return useMemo(() => {
    const program = programs.find((p) => p.id === following?.id);
    return program && following ? { program, following, ...progressOf(program, following, sessions) } : null;
  }, [following, sessions]);
}

/** Progress through the programme, on the workouts page. */
export function ProgramCard() {
  const { colors } = useTheme();
  const styles = useStyles();
  const at = useProgram();
  if (!at) return null;
  const { program, following, next, done, total } = at;
  return (
    <Touch accessibilityLabel={`${program.title}, open`} style={styles.card} onPress={() => router.push({ pathname: '/program/[id]', params: { id: program.id } })}>
      <View>
        <T variant="heading" color={colors.onPanel}>{program.title}</T>
        <T color={colors.onPanelMuted}>
          {next ? `Week ${next.week + 1} of ${program.weeks}. Next: ${program.days[next.day].title}${isLightWeek(program, next.week, following.lighter) ? ', a lighter one' : ''}` : 'You finished it. Well done.'}
        </T>
      </View>
      <View style={styles.track} accessible accessibilityLabel={`${done} of ${total} workouts done`}>
        <View style={[styles.bar, { width: `${(done / total) * 100}%` }]} />
      </View>
    </Touch>
  );
}

/** The next day of the programme, on Home. */
export function NextInProgram({ now }: { now: number }) {
  const { colors } = useTheme();
  const sessions = useStore((s) => s.sessions);
  const at = useProgram();
  if (!at?.next) return null;
  const { program, next } = at;
  const { title, items } = program.days[next.day];
  const { ready } = freshest([items], (list) => list.flatMap((i) => findExercise(i.name)?.primary ?? []), recovery(sessions, now));
  return (
    <>
      <LinkRow category="Strength" title={title} detail={`${program.title}, week ${next.week + 1} of ${program.weeks}`}
        onPress={() => router.push({ pathname: '/workout/[id]', params: { id: planIdOf(program, next.day), week: String(next.week) } })} />
      {!ready && <T variant="small" color={colors.muted}>Some of these muscles are still recovering. A rest day would be fine too.</T>}
    </>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  card: { gap: space.lg, padding: space.xl, borderRadius: radius.lg, backgroundColor: colors.panel },
  track: { height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: colors.panelRaised },
  bar: { height: 8, borderRadius: 4, backgroundColor: colors.accent },
}));
