import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';
import { router } from 'expo-router';
import { walkingKcal } from '@/lib/calories';
import { number, useWeight } from '@/lib/format';
import { connectSteps, useSteps, useStepTarget } from '@/lib/steps';
import { useStore } from '@/lib/store';
import { dayKey } from '@/lib/training';
import { space, useTheme } from '@/theme';
import { BarChart } from './BarChart';
import { Button, Card, T, Touch } from './ui';

const copy = {
  checking: ['Checking for step data', null],
  unsupported: ['Step counting works in the Android app.', null],
  install: ['Get Health Connect to see your steps here.', 'Get Health Connect'],
  disconnected: ['See your steps for every day here. They’re saved with your account.', 'Connect steps'],
  blocked: ['Steps access is off. In Health Connect, choose Welno and allow all.', 'Open Health Connect'],
  connected: ['Your steps are connected.', null],
  error: ['Couldn’t read your steps.', 'Try again'],
} as const;

/** What walking costs this person. */
export function WalkingNote() {
  const { colors } = useTheme();
  const weight = useWeight();
  const kg = useStore((s) => s.profile.kg);
  const cm = useStore((s) => s.profile.cm);
  return (
    <T variant="small" color={colors.muted}>
      1,000 steps burn about {walkingKcal(1000, { kg, cm })} kcal at {weight.body(kg)}.
    </T>
  );
}

export function StepsCard() {
  const { colors } = useTheme();
  const { status } = useSteps();
  const [text, action] = copy[status];
  return (
    <Card style={{ gap: space.lg }}>
      <View style={{ gap: space.xs }}>
        <T variant="heading">Steps</T>
        <T color={colors.muted}>{text}</T>
      </View>
      <WalkingNote />
      {action && <Button title={action} icon="footsteps" onPress={() => void connectSteps()} />}
    </Card>
  );
}

/** The last seven days, with the way to all the others. */
export function StepsWeek({ days, selected, onSelect }: { days: Date[]; selected: string; onSelect: (day: string) => void }) {
  const { colors, data } = useTheme();
  const { status, days: all } = useSteps();
  const target = useStepTarget();
  const keys = days.map(dayKey);
  const steps = all[selected] ?? 0;
  const again = status === 'connected' || status === 'checking' || status === 'unsupported' ? null : copy[status];
  return (
    <Card style={{ gap: space.lg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <T variant="heading" style={{ flex: 1 }}>Steps</T>
        <Touch accessibilityLabel={`${number(steps)} of ${number(target)} steps. Change your target.`} hitSlop={12} onPress={() => router.push('/steps?target=1')}
          style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <T color={colors.muted}>{number(steps)} of {number(target)}</T>
          <Ionicons name="pencil" size={14} color={colors.muted} />
        </Touch>
      </View>
      <BarChart height={84} slides={false} color={data.steps} selected={keys.indexOf(selected)} onSelect={(i) => onSelect(keys[i])} bars={days.map((d, i) => ({
        label: d.toLocaleDateString('en', { weekday: 'short' }), value: all[keys[i]] ?? 0,
        description: `${d.toLocaleDateString('en', { weekday: 'long' })}, ${number(all[keys[i]] ?? 0)} steps`,
      }))} />
      {again && <Button title={again[1]} icon="footsteps" onPress={() => void connectSteps()} />}
      <Button title="See every day" icon="calendar" hue="teal" bg={colors.bg} onPress={() => router.push('/steps')} />
    </Card>
  );
}
