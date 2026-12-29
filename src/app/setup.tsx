import { useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { AboutYou } from '@/components/AboutYou';
import { GearPicker, GoalPicker, GymDaysPicker, HapticsPicker, LengthPicker, LookPicker } from '@/components/choices';
import { HeightDial, WeightDial } from '@/components/BodySize';
import { LogOut } from '@/components/LogOut';
import { RackScene, RobotScene, RocketScene, TargetScene } from '@/components/Scenes';
import { Button, Card, Footer, IconButton, IconTile, Screen, Segments, T } from '@/components/ui';
import { findExercise, minutesFor, type IconName } from '@/data/routines';
import { sync } from '@/lib/api';
import { isMinor } from '@/lib/calories';
import { number, useWeight } from '@/lib/format';
import { generate, titleFor } from '@/lib/generate';
import { complete, fail } from '@/lib/haptics';
import { useBack } from '@/lib/hooks';
import { bmi, suggestFood } from '@/lib/nutrition';
import { get, nameOf, saveFoodGoals, saveProfile, useStore } from '@/lib/store';
import { space, useTheme, type Hue } from '@/theme';

/** Shown once, after the first login. */
export default function SetupScreen() {
  const { colors } = useTheme();
  const name = useStore(nameOf);
  const { units, born, sex } = useStore((s) => s.profile);
  const [step, setStep] = useState(0);
  const [sexAsked, setSexAsked] = useState(sex !== null);
  const [problem, setProblem] = useState('');

  const steps: { title: string; text: string; body: ReactNode; /** What still has to be filled in before moving on. */ missing?: string | false }[] = [
    {
      title: 'Let’s get to know you', text: 'A few basics to set up your plan.',
      body: <AboutYou answered={sexAsked} onAnswer={() => setSexAsked(true)} />,
      missing: !name ? 'Enter your name.' : born === null ? 'Enter your age, from 13 to 99.' : !sexAsked && 'Choose your sex, or Skip.',
    },
    {
      title: 'What’s your size?', text: 'Slide each scale to your weight and height. You can also tap your weight to type it.',
      body: (
        <View style={{ gap: space.lg }}>
          <Segments options={['Metric', 'Imperial'] as const} value={units} onChange={(u) => saveProfile({ units: u })} />
          <WeightDial />
          <HeightDial />
        </View>
      ),
    },
    { title: `${name.split(' ')[0]}, what’s your goal?`, text: 'Your plans, scores and advice are built around this.', body: <GoalPicker /> },
    {
      title: 'How do you like to train?', text: 'Workouts built for you will fit this.',
      body: (
        <View style={{ gap: space.xl }}>
          <Part title="Days a week"><GymDaysPicker /></Part>
          <Part title="Minutes a workout"><LengthPicker /></Part>
          <Part title="Equipment you can use"><GearPicker /></Part>
        </View>
      ),
    },
    {
      title: 'Look and feel', text: 'You can change this any time in Settings.',
      body: (
        <View style={{ gap: space.xl }}>
          <LookPicker />
          <Part title="Haptics"><HapticsPicker /></Part>
        </View>
      ),
    },
    { title: 'What we recommend', text: 'A starting point from your answers. You can change any of it later.', body: <Recommended /> },
  ];
  const { title, text, body, missing } = steps[step];
  const art = [<RobotScene key="robot" size={190} height={170} />, null, <TargetScene key="target" size={190} height={170} />, <RackScene key="rack" size={190} height={170} />, null, <RocketScene key="rocket" size={170} height={150} />][step];
  const last = step === steps.length - 1;

  const go = (to: number) => {
    setProblem('');
    setStep(to);
  };
  useBack(step > 0 ? () => go(step - 1) : null);
  const next = () => {
    if (missing) {
      fail();
      return setProblem(missing);
    }
    if (!last) return go(step + 1);
    complete();
    saveFoodGoals(suggestFood(get().profile));
    saveProfile({ kg: get().profile.kg, ready: true }); // The router moves on to Home.
    void sync();
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen key={step} hue="accent" rising>
        <View style={styles.top}>
          {step > 0 && <IconButton name="arrow-back" label="Back" onPress={() => go(step - 1)} />}
          <View style={styles.dots} accessible accessibilityLabel={`Step ${step + 1} of ${steps.length}`}>
            {steps.map((s, i) => <View key={i} style={[styles.dot, { backgroundColor: i <= step ? colors.accent : colors.sunken }]} />)}
          </View>
        </View>
        <View style={{ gap: space.sm }}>
          <T variant="title">{title}</T>
          <T color={colors.muted}>{text}</T>
        </View>
        {art}
        {body}
        {step === 0 && <LogOut bg={colors.bg} />}
      </Screen>
      <Footer>
        {missing && problem !== '' && <T accessibilityRole="alert" accessibilityLiveRegion="polite" color={colors.error}>{missing}</T>}
        <Button title={last ? 'Start training' : 'Next'} onPress={next} />
      </Footer>
    </View>
  );
}

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <View style={{ gap: space.md }}>
    <T variant="heading">{title}</T>
    {children}
  </View>
);

/** What the answers add up to: food, training, a first workout and a usual weight. */
function Recommended() {
  const { colors } = useTheme();
  const weight = useWeight();
  const profile = useStore((s) => s.profile);
  const [now] = useState(() => Date.now());
  const { goal, gymDays, minutes, gear, kg, cm, born } = profile;
  const food = suggestFood(profile);
  const first = useMemo(() => generate({ minutes, gear, muscles: null, goal, seed: 0 }, [], findExercise, now), [minutes, gear, goal, now]);
  const minor = isMinor(born);
  const range = bmi(kg, cm);
  const list: { icon: IconName; hue: Hue; title: string; text: string }[] = [
    {
      icon: 'restaurant', hue: 'green', title: `Eat about ${number(food.kcal)} kcal a day`,
      text: `With ${food.protein} g protein, ${food.carbs} g carbs and ${food.fat} g fat. ${minor && goal === 'Lose fat' ? 'You’re still growing, so this doesn’t cut calories. ' : ''}Log food and weight for two weeks and the app works out what you really burn.`,
    },
    { icon: 'calendar', hue: 'orange', title: `Train ${gymDays} ${gymDays === 1 ? 'day' : 'days'} a week`, text: `About ${minutes} minutes each time. Reach this every week to keep your streak.` },
    {
      icon: 'barbell', hue: 'violet', title: `Start with: ${titleFor(first, findExercise).toLowerCase()}`,
      text: `${first.slice(0, 3).map((i) => i.name).join(', ')}${first.length > 3 ? ` and ${first.length - 3} more` : ''}, ${minutesFor({ items: first }, goal)} minutes. It’s in Workouts, under “Build one for me”.`,
    },
    ...(minor ? [] : [{ icon: 'scale' as const, hue: 'sky' as const, title: `${weight.show(Math.ceil(range.low))} to ${weight.show(Math.floor(range.high))} is usual`, text: `That’s the usual weight range for your height. You’re at ${weight.body(kg)}.` }]),
  ];
  return (
    <View style={{ gap: space.md }}>
      {list.map((r) => (
        <Card key={r.icon} style={styles.advice}>
          <IconTile name={r.icon} hue={r.hue} />
          <View style={{ flex: 1, gap: space.xs }}>
            <T variant="label">{r.title}</T>
            <T variant="small" color={colors.muted}>{r.text}</T>
          </View>
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: space.lg, minHeight: 46 },
  dots: { flexDirection: 'row', gap: space.sm },
  dot: { width: 12, height: 12, borderRadius: 6 },
  advice: { flexDirection: 'row', gap: space.lg },
});
