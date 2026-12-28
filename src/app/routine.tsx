import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ExercisePhoto } from '@/components/ExercisePhoto';
import { Button, Card, IconButton, Screen, Stepper, T } from '@/components/ui';
import { WeightStepper } from '@/components/WeightStepper';
import { minutesFor, type RoutineItem } from '@/data/routines';
import { sync } from '@/lib/api';
import { fonts } from '@/lib/fonts';
import { duration } from '@/lib/format';
import { remove, success } from '@/lib/haptics';
import { deleteRoutine, get, saveDraft, set, useStore, withoutItem } from '@/lib/store';
import { makeStyles, radius, space, useTheme } from '@/theme';

export default function RoutineScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const draft = useStore((s) => s.draft);
  const saved = useStore((s) => s.routines).some((r) => r.id === draft?.id);
  const [confirming, setConfirming] = useState(false);
  const [leaving, setLeaving] = useState(false);
  /** A weight is being typed that can't be used. */
  const [bad, setBad] = useState(false);
  if (!draft) return leaving ? null : <Redirect href="/workouts" />;

  const update = (name: string, patch: Partial<RoutineItem>) => {
    const now = get().draft;
    if (now) set({ draft: { ...now, items: now.items.map((i) => (i.name === name ? { ...i, ...patch } : i)) } });
  };
  const leave = (action: () => void) => {
    setLeaving(true);
    router.dismissTo('/workouts');
    action();
    void sync();
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen>
        <View style={styles.header}>
          <IconButton name="close" label="Close without saving" onPress={() => leave(() => set({ draft: null }))} />
          <T variant="heading" style={{ flex: 1 }}>{saved ? 'Edit routine' : 'New routine'}</T>
          {draft.items.length > 0 && <T color={colors.muted}>{minutesFor(draft)} min</T>}
        </View>
        <TextInput
          value={draft.title} onChangeText={(title) => set({ draft: { ...draft, title } })} maxLength={40}
          placeholder="Routine name" accessibilityLabel="Routine name" placeholderTextColor={colors.muted} style={styles.input}
        />
        {draft.items.map((i, at) => (
          <Card key={i.name} style={{ gap: space.sm }}>
            <View style={styles.header}>
              <ExercisePhoto name={i.name} />
              <T variant="label" style={{ flex: 1 }}>{i.name}</T>
              <IconButton name="trash-outline" label={`Remove ${i.name}`} bg={colors.bg}
                onPress={() => {
                  remove();
                  set({ draft: { ...draft, items: withoutItem(draft.items, i.name) } });
                }} />
            </View>
            <Stepper label="Sets" value={String(i.sets)} atMin={i.sets <= 1}
              onStep={(d) => update(i.name, { sets: Math.max(1, i.sets + d) })} />
            {i.seconds ? (
              <Stepper label="Time" value={duration(i.seconds)} atMin={i.seconds <= 15}
                onStep={(d) => update(i.name, { seconds: Math.max(15, i.seconds + d * (i.seconds >= 300 ? 60 : 15)) })} />
            ) : (
              <>
                <Stepper label="Reps" value={String(i.reps)} atMin={i.reps <= 1}
                  onStep={(d) => update(i.name, { reps: Math.max(1, i.reps + d) })} />
                <WeightStepper label="Weight" kg={i.kg} onChange={(kg) => update(i.name, { kg })} onBad={setBad} />
              </>
            )}
            {at < draft.items.length - 1 && (
              <Button title={i.link ? 'Superset with the next one' : 'Make a superset with the next one'} icon="link" bg={i.link ? colors.ink : colors.bg} color={i.link ? colors.onInk : undefined}
                style={{ minHeight: 48 }} onPress={() => update(i.name, { link: i.link ? undefined : true })} />
            )}
          </Card>
        ))}
        <Button title="Add exercises" icon="add" bg={colors.surface} onPress={() => router.push('/exercises?to=routine')} />
        {saved && (
          <Button title={confirming ? 'Tap again to delete' : 'Delete routine'} bg={colors.sunken}
            onPress={() => {
              remove();
              if (confirming) leave(() => deleteRoutine(draft.id));
              else setConfirming(true);
            }} />
        )}
      </Screen>
      <View style={[styles.footer, { paddingBottom: insets.bottom + space.md }]}>
        <Button title="Save routine" disabled={bad || !draft.title.trim() || !draft.items.length} onPress={() => {
          success();
          leave(saveDraft);
        }} />
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  input: {
    height: 60, borderRadius: radius.md, backgroundColor: colors.surface, paddingHorizontal: space.lg,
    ...fonts.semibold, fontSize: 18, color: colors.ink,
  },
  footer: { paddingHorizontal: space.xl, paddingTop: space.md, backgroundColor: colors.bg },
}));
