import { memo, useDeferredValue, useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Pressable, ScrollView, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ExercisePhoto } from '@/components/ExercisePhoto';
import { RiseRow, useOpened } from '@/components/motion';
import { Button, Chip, Glow, IconButton, T, Touch } from '@/components/ui';
import { allExercises, defaultTarget, exercises, type Exercise } from '@/data/routines';
import { light } from '@/lib/device';
import { fonts } from '@/lib/fonts';
import { success, tap } from '@/lib/haptics';
import { useSides } from '@/lib/hooks';
import { swapExercise, toggleExercise, useStore } from '@/lib/store';
import { muscleNames, type Muscle } from '@/lib/training';
import { makeStyles, radius, space, useTheme } from '@/theme';

const muscles = Object.keys(muscleNames) as Muscle[];
const wordsOf = (e: Exercise) => `${e.name} ${e.equipment}`.toLowerCase().replace(/-/g, ' ');
const searchable = new Map(exercises.map((e) => [e.name, wordsOf(e)]));
const ROW = 76;

export default function ExercisesScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { to, swap } = useLocalSearchParams<{ to: string; swap?: string }>();
  const target = to === 'routine' ? 'routine' : 'workout';
  const opened = useOpened();
  const insets = useSafeAreaInsets();
  const sides = useSides();
  const active = useStore((s) => s.active);
  const draft = useStore((s) => s.draft);
  const own = useStore((s) => s.ownExercises);
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<Muscle | null>(null);
  // Typing stays smooth while the list catches up.
  const search = useDeferredValue(query);

  const shown = useMemo(() => {
    const words = search.toLowerCase().replace(/-/g, ' ').split(/\s+/).filter(Boolean);
    return allExercises(own).filter((e) => {
      const text = searchable.get(e.name) ?? wordsOf(e);
      return (!muscle || e.primary.includes(muscle)) && words.every((w) => text.includes(w));
    });
  }, [search, muscle, own]);
  const added = useMemo(
    () => new Set((target === 'routine' ? draft?.items : active?.exercises)?.map((e) => e.name)), [target, draft, active]);
  const logged = useMemo(
    () => new Set(target === 'workout' ? active?.exercises.filter((e) => e.sets.length).map((e) => e.name) : []), [target, active]);

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.root, { paddingTop: insets.top + space.lg }]}>
      <Glow hue="violet" />
      <View style={[styles.header, { paddingHorizontal: sides }]}>
        <View style={{ flex: 1 }}>
          <T variant="title">{swap ? 'Do this instead' : 'Exercises'}</T>
          <T variant="small" color={colors.muted} numberOfLines={1}>{swap ? `In place of ${swap}` : `${added.size} selected. Tap one for help.`}</T>
        </View>
        <IconButton name={swap ? 'close' : 'checkmark'} label={swap ? 'Keep the exercise' : 'Done adding'} onPress={() => (router.canGoBack() ? router.back() : router.replace('/workouts'))} />
      </View>
      <View style={[styles.search, { marginHorizontal: sides }]}>
        <Ionicons name="search" size={20} color={colors.muted} />
        <TextInput
          value={query} onChangeText={setQuery} placeholder={`Search ${exercises.length + own.length} exercises`}
          accessibilityLabel="Search exercises" placeholderTextColor={colors.muted} autoCorrect={false} style={styles.input}
        />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 0 }} contentContainerStyle={[styles.chips, { paddingHorizontal: sides }]}>
        {muscles.map((m) => <Chip key={m} label={muscleNames[m]} selected={m === muscle} onPress={() => setMuscle(m === muscle ? null : m)} />)}
      </ScrollView>
      <FlatList
        data={shown}
        extraData={[added, logged]}
        keyExtractor={(e) => e.name}
        renderItem={({ item, index }) => <RiseRow at={index} opened={opened}><Row exercise={item} added={added.has(item.name)} logged={logged.has(item.name)} to={target} swap={swap} /></RiseRow>}
        getItemLayout={(_, index) => ({ length: ROW, offset: ROW * index, index })}
        initialNumToRender={10} windowSize={light ? 5 : 7} removeClippedSubviews
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: sides, paddingBottom: insets.bottom + space.xl }}
        ListEmptyComponent={<T color={colors.muted}>No exercises match. Try fewer words or another muscle.</T>}
        ListFooterComponent={(
          <Button title="Make your own exercise" icon="add" bg={colors.surface} style={{ marginTop: space.xl }}
            onPress={() => router.push({ pathname: '/new-exercise', params: { to: target, name: query.trim(), ...(swap && { swap }) } })} />
        )}
      />
    </KeyboardAvoidingView>
  );
}

const Row = memo(function Row({ exercise, added, logged, to, swap }: { exercise: Exercise; added: boolean; logged: boolean; to: 'workout' | 'routine'; swap?: string }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <Touch accessibilityRole="button" accessibilityLabel={`How to do ${exercise.name}`} style={styles.open}
        onPress={() => router.push({ pathname: '/exercise', params: { name: exercise.name, to, ...(swap && { swap }) } })}>
        <ExercisePhoto name={exercise.name} />
        <View style={{ flex: 1 }}>
          <T variant="label" numberOfLines={1}>{exercise.name}</T>
          <T variant="small" color={colors.muted} numberOfLines={1}>
            {logged ? 'Has logged sets' : `${exercise.primary.map((m) => muscleNames[m]).join(', ')}, ${exercise.equipment.toLowerCase()}`}
          </T>
        </View>
      </Touch>
      <Pressable accessibilityRole="button" accessibilityLabel={logged ? `${exercise.name}, has logged sets` : `${swap ? 'Swap to' : added ? 'Remove' : 'Add'} ${exercise.name}`}
        accessibilityState={{ selected: added }} disabled={logged || (!!swap && added)} style={styles.tick}
        onPress={() => {
          if (swap) {
            swapExercise(swap, exercise.name);
            success();
            return router.dismissTo('/session');
          }
          tap();
          toggleExercise(to, { name: exercise.name, ...defaultTarget(exercise) });
        }}>
        <Ionicons name={added ? 'checkmark-circle' : swap ? 'swap-horizontal' : 'checkmark-circle-outline'} size={swap && !added ? 26 : 32} color={added ? colors.accent : colors.muted} />
      </Pressable>
    </View>
  );
});

const useStyles = makeStyles(({ colors }) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center' },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.lg,
    paddingHorizontal: space.lg, borderRadius: radius.pill, backgroundColor: colors.surface,
  },
  input: { flex: 1, minWidth: 0, height: 52, ...fonts.regular, fontSize: 16, color: colors.ink },
  chips: { gap: space.sm, paddingVertical: space.md },
  open: { flex: 1, height: '100%', flexDirection: 'row', alignItems: 'center', gap: space.md },
  tick: { width: 52, height: '100%', alignItems: 'flex-end', justifyContent: 'center' },
  row: { height: ROW, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.sunken },
}));
