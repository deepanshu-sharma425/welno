import { useEffect, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { AboutYou } from '@/components/AboutYou';
import { AlertPrompt } from '@/components/AlertPrompt';
import { GearPicker, GoalPicker, GymDaysPicker, HapticsPicker, LengthPicker, LevelPicker, LookPicker, onOff } from '@/components/choices';
import { ConnectGoogle } from '@/components/ConnectGoogle';
import { ExportData } from '@/components/ExportData';
import { LogOut } from '@/components/LogOut';
import { RemindPicker } from '@/components/RemindPicker';
import { StepTargetDial } from '@/components/StepTarget';
import { Button, Card, Heading, IconButton, PrivacyLink, Screen, Segments, Stepper, T } from '@/components/ui';
import type { IconName } from '@/data/routines';
import { number } from '@/lib/format';
import { saveFoodGoals, saveProfile, setLook, useStore } from '@/lib/store';
import { sync } from '@/lib/api';
import { useNow } from '@/lib/hooks';
import { fetchNews } from '@/lib/news-feed';
import { suggestFood } from '@/lib/nutrition';
import { lookForUpdate, useUpdate } from '@/lib/updates';
import { useBurn } from '@/lib/use-burn';
import { space, useTheme, type Hue, type Series } from '@/theme';

export default function SettingsScreen() {
  const { colors } = useTheme();
  const { kcal: burn } = useBurn(useNow(60_000));
  const email = useStore((s) => s.account?.email);
  const units = useStore((s) => s.profile.units);
  const aiEnabled = useStore((s) => s.look.coachAI || s.look.mealAI);
  const alerts = useStore((s) => s.look.alerts);
  const warm = useStore((s) => s.look.warmUps);
  const left = useStore((s) => s.look.repsLeft);
  // Back up once on the way out rather than after every tap.
  useEffect(() => () => void sync(), []);
  return (
    <Screen hue="blue" bottomInset rising>
      <View style={styles.header}>
        <IconButton name="arrow-back" label="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/profile'))} />
        <T variant="title">Settings</T>
      </View>
      <Section title="Updates" icon="cloud-download" hue="sky"><Version /></Section>
      {aiEnabled && (
        <Section title="AI permissions" icon="shield-checkmark" hue="blue">
          <T color={colors.muted}>Welno will ask again before sending new questions or meals to Groq.</T>
          <Button title="Reset AI permissions" onPress={() => setLook({ coachAI: false, mealAI: false })} />
        </Section>
      )}
      <Section title="Haptics" icon="phone-portrait" hue="violet"><HapticsPicker /></Section>
      <Section title="Appearance" icon="contrast" hue="gold"><LookPicker /></Section>
      <Section title="Colours" icon="color-palette" hue="pink">
        <LevelPicker />
        <ColorKey />
      </Section>
      {Platform.OS !== 'web' && (
        <Section title="Rest alerts" icon="notifications" hue="orange">
          <Segments options={onOff} value={onOff[alerts ? 0 : 1]} onChange={(v) => setLook({ alerts: v === 'On' })} />
          <T variant="small" color={colors.muted}>Tells you when a rest is over while your phone is locked or you’re in another app.</T>
          <AlertPrompt color={colors.ink} />
        </Section>
      )}
      {Platform.OS !== 'web' && <Section title="Workout reminders" icon="alarm" hue="teal"><RemindPicker /></Section>}
      <Section title="Warm-up sets" icon="thermometer" hue="orange">
        <Segments options={onOff} value={onOff[warm ? 0 : 1]} onChange={(v) => setLook({ warmUps: v === 'On' })} />
        <T variant="small" color={colors.muted}>Suggests lighter sets before the first heavy one for a muscle.</T>
      </Section>
      <Section title="Reps left" icon="repeat" hue="violet">
        <Segments options={onOff} value={onOff[left ? 0 : 1]} onChange={(v) => setLook({ repsLeft: v === 'On' })} />
        <T variant="small" color={colors.muted}>After a set, say how many more reps you could have done. Your next weights follow it.</T>
      </Section>
      <Section title="Goal" icon="flag" hue="green">
        <T color={colors.muted}>Changing your goal also resets daily calories and macros. You can adjust them below.</T>
        <GoalPicker burn={burn} />
      </Section>
      <Section title="Gym days a week" icon="calendar" hue="blue">
        <GymDaysPicker />
        <T variant="small" color={colors.muted}>Your streak counts weeks that reach this.</T>
      </Section>
      <Section title="Minutes a workout" icon="time" hue="blue"><LengthPicker /></Section>
      <Section title="Equipment" icon="barbell" hue="violet"><GearPicker /></Section>
      <Section title="Units" icon="swap-horizontal" hue="teal">
        <Segments options={['Metric', 'Imperial'] as const} value={units} onChange={(u) => saveProfile({ units: u })} />
      </Section>
      <Section title="About you" icon="person" hue="pink"><AboutYou /></Section>
      <Section title="Daily steps" icon="footsteps" hue="teal"><Card><StepTargetDial /></Card></Section>
      <FoodGoals burn={burn} />
      <Section title="Export your data" icon="download" hue="sky"><ExportData /></Section>
      <Section title="Account" icon="key" hue="gold">
        <T color={colors.muted}>{email}</T>
        <ConnectGoogle />
        <LogOut bg={colors.surface} />
        <Button title="Delete account" icon="trash-outline" bg={colors.surface} color={colors.error} onPress={() => router.push('/delete-account')} />
        <PrivacyLink />
      </Section>
    </Screen>
  );
}

// Show 2.0.0 as 2.0, keeping nonzero patches such as 2.0.1.
const version = Constants.expoConfig?.version?.replace(/^(\d+\.\d+)\.0$/, '$1');

/** Which version this is, and the way to a newer one. */
function Version() {
  const { colors } = useTheme();
  const { able, waiting, made } = useUpdate();
  const [found, setFound] = useState<'unknown' | 'looking' | 'nothing' | 'failed'>('unknown');
  const look = async () => {
    setFound('looking');
    const [isNew] = await Promise.all([lookForUpdate().catch(() => null), fetchNews()]);
    setFound(isNew === null ? 'failed' : isNew ? 'unknown' : 'nothing');
    if (isNew) router.push('/news?get=1');
  };
  const from = made && `Built ${made.toLocaleDateString('en', { month: 'long', day: 'numeric', year: 'numeric' })}.`;
  return (
    <>
      {version && <T variant="label">Version {version}</T>}
      {able && (
        <>
          <T color={colors.muted} accessibilityLiveRegion="polite">
            {waiting ? 'A new version is ready.' : found === 'nothing' ? 'You have the newest version.' : found === 'failed' ? 'Couldn’t look for a new version. Check your connection and try again.' : from}
          </T>
          {waiting ? <Button title="See what’s new and update" icon="cloud-download" onPress={() => router.push('/news?get=1')} />
            : <Button title={found === 'looking' ? 'Looking…' : 'Check for updates'} icon="refresh" hue="sky" disabled={found === 'looking'} onPress={() => void look()} />}
        </>
      )}
      {!waiting && <Button title="What’s new" icon="sparkles" hue="gold" onPress={() => router.push('/news')} />}
    </>
  );
}

const measures: [Series, string][] = [['kcal', 'Calories'], ['minutes', 'Minutes'], ['steps', 'Steps'], ['protein', 'Protein'], ['carbs', 'Carbs'], ['fat', 'Fat']];
function ColorKey() {
  const { colors, data } = useTheme();
  return (
    <View style={styles.key}>
      {measures.map(([series, label]) => (
        <View key={series} style={styles.keyItem}>
          <View style={[styles.dot, { backgroundColor: data[series] }]} />
          <T variant="small" color={colors.muted}>{label}</T>
        </View>
      ))}
    </View>
  );
}

function FoodGoals({ burn }: { burn: number | null }) {
  const { colors } = useTheme();
  const goals = useStore((s) => s.foodGoals);
  const profile = useStore((s) => s.profile);
  const next = suggestFood({ ...profile, burn });
  const step = (key: keyof typeof goals, by: number, min: number) => (d: 1 | -1) =>
    saveFoodGoals({ ...goals, [key]: Math.max(min, goals[key] + d * by) });
  return (
    <Section title="Daily food goals" icon="restaurant" hue="green">
      <Card style={{ gap: space.sm }}>
        <T variant="label">{profile.goal} · Suggested {number(next.kcal)} kcal</T>
        <T variant="small" color={colors.muted}>{burn ? 'Based on your logged food and weight trend.' : 'Based on your profile and training schedule.'} Activity is already included.</T>
        <Stepper label="Kcal" value={number(goals.kcal)} atMin={goals.kcal <= 1200} onStep={step('kcal', 50, 1200)} />
        <Stepper label="Protein" value={`${goals.protein} g`} atMin={goals.protein <= 20} onStep={step('protein', 5, 20)} />
        <Stepper label="Carbs" value={`${goals.carbs} g`} atMin={goals.carbs <= 50} onStep={step('carbs', 5, 50)} />
        <Stepper label="Fat" value={`${goals.fat} g`} atMin={goals.fat <= 20} onStep={step('fat', 5, 20)} />
        <Button title="Suggest for my goal" bg={colors.bg} onPress={() => {
          saveFoodGoals(next);
        }} />
      </Card>
    </Section>
  );
}

const Section = ({ children, ...heading }: { title: string; icon: IconName; hue: Hue; children: ReactNode }) => (
  <View style={{ gap: space.md }}>
    <Heading {...heading} />
    {children}
  </View>
);

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  key: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  keyItem: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dot: { width: 12, height: 12, borderRadius: 6 },
});
