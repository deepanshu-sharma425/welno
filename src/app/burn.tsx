import { useMemo, useState, type ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Bar, Count } from '@/components/motion';
import { Beside } from '@/components/Tile';
import { TrendChart } from '@/components/TrendChart';
import { Button, Card, IconButton, Screen, T } from '@/components/ui';
import { sync } from '@/lib/api';
import { burnHistory, KCAL_PER_KG, type Burn, type Missing } from '@/lib/burn';
import { number, shortDate, useWeight } from '@/lib/format';
import { success } from '@/lib/haptics';
import { useNow } from '@/lib/hooks';
import { suggestFood } from '@/lib/nutrition';
import { saveFoodGoals, useStore } from '@/lib/store';
import { dayKey } from '@/lib/training';
import { dailyEnergy } from '@/lib/calories';
import { useActivity } from '@/lib/use-activity';
import { useBurn } from '@/lib/use-burn';
import { campfire, campfirePaint } from '@/models/flame';
import { makeStyles, space, useTheme } from '@/theme';

const kcal = (n: number) => `${number(Math.round(n / 10) * 10)} kcal`;
const signed = (n: number, text: string) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${text}`;

/** What someone burns in a day, worked out from their own food log and weight. */
export default function BurnScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const clock = useNow(60_000);
  const { day } = useLocalSearchParams<{ day?: string }>();
  const past = day && /^\d{4}-\d\d-\d\d$/.test(day) && day < dayKey(clock) && Number.isFinite(Date.parse(day)) ? day : null;
  const now = past ? new Date(`${past}T23:59:59.999`).getTime() : clock;
  const key = dayKey(now);
  const { totals, walked } = useActivity();
  const profile = useStore((s) => s.profile);
  const extra = walked[key] ?? 0;
  const energy = dailyEnergy(key, totals[key]?.kcal ?? 0, profile, clock);
  const { result, intake, resting } = useBurn(now);
  const weights = useStore((s) => s.profile.weights);
  const history = useMemo(() => burnHistory(intake, weights, resting, now), [intake, weights, resting, now]);
  const burn = 'burn' in result ? result.burn : null;

  return (
    <Screen hue="orange" bottomInset rising>
      <View style={styles.header}>
        <IconButton name="arrow-back" label="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/food'))} />
        <T variant="title">Daily burn</T>
      </View>

      <Card style={{ gap: space.sm }}>
        <T variant="label">{past ?? 'Today so far'} · Estimated burn</T>
        <T variant="display" numberOfLines={1} adjustsFontSizeToFit>{number(energy.total)} kcal</T>
        <T>{number(energy.rest)} at rest + {number(energy.active)} active</T>
        <T color={colors.muted}>Active calories include {number(energy.active - extra)} from workouts and {number(extra)} from extra walking. Steps during logged walks and runs are estimated and deducted.</T>
      </Card>
      <T variant="heading">Average daily burn</T>
      <T color={colors.muted}>This separate estimate uses your food and weight trend. It already includes activity.</T>
      {!burn ? <Waiting missing={(result as { missing: Missing }).missing} /> : burn.odd ? <Odd burn={burn} /> : (
        <>
          <Card style={{ padding: space.md }}>
            <Fire full={1}>
              <View>
                <T variant="small" color={colors.muted}>You burn about</T>
                <T variant="display" numberOfLines={1} style={{ fontSize: Math.min(width / 7.6, 56) }}><Count to={Math.round(burn.kcal / 10) * 10} /></T>
                <T color={colors.muted}>kcal a day, workouts included</T>
              </View>
            </Fire>
          </Card>
          <Sum burn={burn} />
          {!past && <Goals burn={burn.kcal} />}
          {history.length > 1 && (
            <Card style={{ gap: space.md }}>
              <T variant="heading">Over time</T>
              <TrendChart hue="orange" points={history} show={(v) => `${number(Math.round(v / 10) * 10)} kcal`} caption={(p) => `4 weeks to ${shortDate(p.at)}`} />
            </Card>
          )}
        </>
      )}
    </Screen>
  );
}

/** What was eaten and what the body gave or kept add up to what was burned. */
function Sum({ burn }: { burn: Burn }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const weight = useWeight();
  const body = -burn.slope * KCAL_PER_KG;
  const moved = burn.slope * burn.days;
  const rows = [
    ['You ate', `${kcal(burn.eaten)} a day`, `Average of ${burn.foodDays} logged days`],
    [moved <= 0 ? 'Your weight fell' : 'Your weight rose', weight.fine(Math.abs(moved)), `Trend over ${burn.days} days`],
    [body >= 0 ? 'Energy from your body' : 'Energy stored', `${signed(body, kcal(Math.abs(body)))} a day`, body >= 0 ? 'From the weight you lost' : 'Kept as the weight you gained'],
  ];
  return (
    <Card style={{ paddingVertical: space.sm }}>
      {rows.map(([label, value, detail], i) => (
        <View key={label} style={[styles.row, i > 0 && styles.divider]}>
          <View style={{ flex: 1 }}>
            <T variant="label">{label}</T>
            <T variant="small" color={colors.muted}>{detail}</T>
          </View>
          <T variant="label">{value}</T>
        </View>
      ))}
      <View style={[styles.row, styles.divider]}>
        <T variant="heading" style={{ flex: 1 }}>You burned</T>
        <T variant="heading">{kcal(burn.kcal)}</T>
      </View>
      {burn.partial > 0 && (
        <T variant="small" color={colors.muted} style={{ paddingBottom: space.md }}>
          {burn.partial === 1 ? 'One day was' : `${burn.partial} days were`} left out because very little food was logged.
        </T>
      )}
    </Card>
  );
}

function Goals({ burn }: { burn: number }) {
  const { colors } = useTheme();
  const profile = useStore((s) => s.profile);
  const goals = useStore((s) => s.foodGoals);
  const [saved, setSaved] = useState(false);
  const next = suggestFood({ ...profile, burn });
  const same = next.kcal === goals.kcal && next.protein === goals.protein && next.carbs === goals.carbs && next.fat === goals.fat;
  return (
    <Card style={{ gap: space.md }}>
      <T variant="heading">{same ? 'Your food goal fits' : `Eat about ${number(next.kcal)} kcal a day`}</T>
      <T color={colors.muted}>
        {same ? `${number(goals.kcal)} kcal a day suits your goal to ${profile.goal.toLowerCase()}.` : `That suits your goal to ${profile.goal.toLowerCase()}. Your food goal is ${number(goals.kcal)} now.`}
      </T>
      {(!same || saved) && (
        <Button title={saved ? 'Saved' : 'Use this goal'} icon={saved ? 'checkmark' : undefined} disabled={saved && same} onPress={() => {
          success();
          saveFoodGoals(next);
          setSaved(true);
          void sync();
        }} />
      )}
    </Card>
  );
}

/** A fire that burns as high as `full`, from 0 to 1. */
function Fire({ full, children }: { full: number; children: ReactNode }) {
  const paint = useMemo(() => campfirePaint(full), [full]);
  return <Beside hue="orange" model={campfire} paint={paint} facing={null} tilt={0.16} instead="flame" label={full < 1 ? `A fire, ${Math.round(full * 100)}% lit` : 'A fire'}>{children}</Beside>;
}

function Waiting({ missing }: { missing: Missing }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const rows = [
    ['Days with food logged', missing.foodDays], ['Weigh-ins', missing.weighIns], ['Days from first to last weigh-in', missing.days],
  ] as const;
  return (
    <>
      <Card style={{ gap: space.lg }}>
        <Fire full={rows.reduce((n, [, { have, need }]) => n + Math.min(have / need, 1), 0) / rows.length}>
          <T variant="heading">Finding your number</T>
          <T color={colors.muted}>Log food and weight for two weeks to estimate your average daily burn.</T>
        </Fire>
        {rows.map(([label, { have, need }]) => (
          <View key={label} style={{ gap: space.xs }} accessible accessibilityLabel={`${label}: ${Math.min(have, need)} of ${need}`}>
            <View style={styles.header}>
              <T style={{ flex: 1 }}>{label}</T>
              <T variant="label">{Math.min(have, need)} of {need}</T>
            </View>
            <Bar value={have / need} color={colors.accent} height={12} />
          </View>
        ))}
      </Card>
      <Button title="Log food" icon="restaurant" onPress={() => router.navigate('/food')} />
      <Button title="Log weight" icon="scale-outline" hue="sky" onPress={() => router.push('/weight')} />
    </>
  );
}

function Odd({ burn }: { burn: Burn }) {
  return (
    <Card style={{ gap: space.sm }}>
      <T variant="heading">These numbers don’t add up</T>
      <T>
        {burn.odd === 'low' ? `Your logs come to ${kcal(burn.kcal)} a day, which is less than a body your size uses at rest. Some food is probably missing from the log, such as oil, drinks or snacks.`
          : `Your logs come to ${kcal(burn.kcal)} a day, which is more than almost anyone burns. Check your weigh-ins for a typing mistake.`}
      </T>
      <Button title={burn.odd === 'low' ? 'Check food' : 'Check weigh-ins'} onPress={() => (burn.odd === 'low' ? router.navigate('/food') : router.push('/weigh-ins'))} style={{ marginTop: space.sm }} />
    </Card>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 60, gap: space.md, paddingVertical: space.sm },
  divider: { borderTopWidth: 1, borderTopColor: colors.bg },
}));
