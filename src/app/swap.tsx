import { View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { ExercisePhoto } from '@/components/ExercisePhoto';
import { Button, Card, IconButton, Screen, T, Touch } from '@/components/ui';
import { allExercises, findExercise } from '@/data/routines';
import { alternatives } from '@/lib/generate';
import { success } from '@/lib/haptics';
import { swapExercise, useStore } from '@/lib/store';
import { makeStyles, space, useTheme } from '@/theme';

/** What to do when a machine is taken: exercises for the same muscle, with the equipment someone has. */
export default function SwapScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { name = '' } = useLocalSearchParams<{ name: string }>();
  const active = useStore((s) => s.active);
  const own = useStore((s) => s.ownExercises);
  const gear = useStore((s) => s.profile.gear);
  const taken = active?.exercises.map((e) => e.name) ?? [];
  const options = alternatives(name, taken, gear, allExercises(own));
  const back = () => (router.canGoBack() ? router.back() : router.replace('/session'));
  if (!active || !taken.includes(name)) return <Redirect href="/session" />;
  const done = active.exercises.find((e) => e.name === name)!.sets.length;
  return (
    <Screen hue="violet" bottomInset rising>
      <View style={styles.header}>
        <IconButton name="close" label="Keep this exercise" onPress={back} />
        <View style={{ flex: 1 }}>
          <T variant="heading">Do this instead</T>
          <T variant="small" color={colors.muted}>{done ? `Your ${done} ${done === 1 ? 'set' : 'sets'} of ${name} will stay.` : `In place of ${name}`}</T>
        </View>
      </View>
      {options.length > 0 ? (
        <Card style={{ paddingVertical: space.sm }}>
          {options.map((o, i) => (
            <Touch key={o} accessibilityLabel={`Swap to ${o}`} style={[styles.row, i > 0 && styles.divider]} onPress={() => {
              swapExercise(name, o);
              success();
              back();
            }}>
              <ExercisePhoto name={o} />
              <View style={{ flex: 1 }}>
                <T variant="label">{o}</T>
                <T variant="small" color={colors.muted}>{findExercise(o)?.equipment}</T>
              </View>
              <Ionicons name="swap-horizontal" size={22} color={colors.muted} />
            </Touch>
          ))}
        </Card>
      ) : <T color={colors.muted}>Nothing else for this muscle fits your equipment.</T>}
      <Button title="Choose from all exercises" icon="search" bg={colors.surface} onPress={() => router.replace({ pathname: '/exercises', params: { to: 'workout', swap: name } })} />
    </Screen>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  divider: { borderTopWidth: 1, borderTopColor: colors.bg },
}));
