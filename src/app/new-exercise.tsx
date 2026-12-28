import { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Field } from '@/components/Field';
import { Button, Chip, IconButton, Screen, Segments, T } from '@/components/ui';
import { allExercises, defaultTarget, exercises, findExercise, type Exercise } from '@/data/routines';
import { sync } from '@/lib/api';
import { fail, success } from '@/lib/haptics';
import { addOwnExercise, get, swapExercise, toggleExercise } from '@/lib/store';
import { muscleNames, type Kind, type Muscle } from '@/lib/training';
import { space, useTheme } from '@/theme';

const kinds = ['Reps', 'Cardio', 'Stretch'] as const;
const kindOf: Record<(typeof kinds)[number], Kind> = { Reps: 'reps', Cardio: 'cardio', Stretch: 'stretch' };
const muscles = Object.keys(muscleNames) as Muscle[];
const equipment = [...new Set(exercises.map((e) => e.equipment))];

/** An exercise that isn't in the library. It then works like any other, in recovery, records and the coach. */
export default function NewExerciseScreen() {
  const { colors } = useTheme();
  const { to, swap, name: typed = '' } = useLocalSearchParams<{ to?: string; swap?: string; name?: string }>();
  const [name, setName] = useState(typed);
  const [kind, setKind] = useState<(typeof kinds)[number]>('Reps');
  const [kit, setKit] = useState('Machine');
  const [main, setMain] = useState<Muscle[]>([]);
  const [helpers, setHelpers] = useState<Muscle[]>([]);
  const [error, setError] = useState('');
  const flip = (list: Muscle[], m: Muscle) => (list.includes(m) ? list.filter((x) => x !== m) : [...list, m]);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/workouts'));

  const save = () => {
    const title = name.trim().replace(/\s+/g, ' ');
    const problem = !title ? 'Give it a name.' : !main.length ? 'Pick the muscle it’s mainly for.'
      : allExercises(get().ownExercises).some((e) => e.name.toLowerCase() === title.toLowerCase()) ? 'There’s already an exercise with this name.' : '';
    if (problem) {
      fail();
      return setError(problem);
    }
    const made: Exercise = { name: title, equipment: kit, kind: kindOf[kind], primary: main, secondary: helpers.filter((m) => !main.includes(m)) };
    addOwnExercise(made);
    success();
    void sync();
    if (swap) {
      swapExercise(swap, title);
      return router.dismissTo('/session');
    }
    if ((to === 'routine' || to === 'workout') && findExercise(title)) toggleExercise(to, { name: title, ...defaultTarget(made) });
    back();
  };

  return (
    <Screen hue="violet" bottomInset rising>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <IconButton name="close" label="Close without saving" onPress={back} />
        <T variant="heading">Your own exercise</T>
      </View>
      <Field label="Name" value={name} onChangeText={setName} maxLength={60} placeholder="Such as Landmine press" placeholderTextColor={colors.muted} />
      <Segments options={kinds} value={kind} onChange={setKind} />
      <Pick title="Equipment">
        {equipment.map((e) => <Chip key={e} label={e} selected={e === kit} onPress={() => setKit(e)} />)}
      </Pick>
      <Pick title="Main muscles">
        {muscles.map((m) => <Chip key={m} label={muscleNames[m]} selected={main.includes(m)} onPress={() => setMain(flip(main, m))} />)}
      </Pick>
      <Pick title="Also helping">
        {muscles.filter((m) => !main.includes(m)).map((m) => <Chip key={m} label={muscleNames[m]} selected={helpers.includes(m)} onPress={() => setHelpers(flip(helpers, m))} />)}
      </Pick>
      {error !== '' && <T accessibilityRole="alert" color={colors.error}>{error}</T>}
      <Button title="Save exercise" onPress={save} />
    </Screen>
  );
}

const Pick = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <View style={{ gap: space.md }}>
    <T variant="heading">{title}</T>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{children}</View>
  </View>
);
