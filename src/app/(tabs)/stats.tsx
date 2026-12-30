import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { BarChart } from '@/components/BarChart';
import { OverTime, views } from '@/components/OverTime';
import { Count } from '@/components/motion';
import { StepsCard, WalkingNote } from '@/components/StepsCard';
import { TabHeader } from '@/components/TabHeader';
import { Tile } from '@/components/Tile';
import { TrendChart } from '@/components/TrendChart';
import { Button, Card, Screen, Segments, T, Touch } from '@/components/ui';
import { number, shortDate, useWeight } from '@/lib/format';
import { tap } from '@/lib/haptics';
import { dailyEnergy, stepsKm } from '@/lib/calories';
import { useActivity } from '@/lib/use-activity';
import { useNow } from '@/lib/hooks';
import { maxHistory } from '@/lib/records';
import { useSteps } from '@/lib/steps';
import { useStore } from '@/lib/store';
import { dayKey, lastDays, personalBests } from '@/lib/training';
import { metals, nameOf, nextLevel, tonIn } from '@/lib/trophies';
import { useTrophies } from '@/lib/use-trophies';
import { prizePaint, shapes } from '@/models/prizes';
import { makeStyles, radius, space, useTheme } from '@/theme';

const series = { Calories: 'kcal', Minutes: 'minutes', Steps: 'steps' } as const;
const units = { Calories: 'kcal', Minutes: 'min', Steps: 'steps' };
type Metric = keyof typeof units;
const metrics = Object.keys(units) as Metric[];

export default function StatsScreen() {
  const { colors, data } = useTheme();
  const styles = useStyles();
  const steps = useSteps();
  const now = useNow(60_000);
  const todayKey = dayKey(now);
  const profile = useStore((s) => s.profile);
  const weight = useWeight();
  const { show, day } = useLocalSearchParams<{ show?: string; day?: string }>();
  const end = day && /^\d{4}-\d\d-\d\d$/.test(day) && day < todayKey && Number.isFinite(Date.parse(day)) ? day : todayKey;
  const [metric, setMetric] = useState<Metric>('Calories');
  const [selected, setSelected] = useState(6);
  const [anchor, setAnchor] = useState(end);
  if (anchor !== end) {
    setAnchor(end);
    setSelected(6);
    setMetric('Calories');
  }

  const days = useMemo(() => lastDays(7, new Date(`${end}T12:00`)), [end]);
  const { totals, walked } = useActivity();
  const values = days.map((d) => {
    const key = dayKey(d);
    if (metric === 'Steps') return steps.days[key] ?? 0;
    return Math.round((metric === 'Calories' ? totals[key]?.kcal : totals[key]?.minutes) ?? 0);
  });
  const key = dayKey(days[selected]);
  const energy = dailyEnergy(key, totals[key]?.kcal ?? 0, profile, now);
  const extra = walked[key] ?? 0;
  const unit = units[metric];
  const total = values.reduce((a, b) => a + b, 0);
  const best = days[values.indexOf(Math.max(...values))];
  const rows = [
    ['Daily average', `${number(Math.round(total / 7))} ${unit}`],
    ['Seven-day total', `${number(total)} ${unit}`],
    ['Best day', total ? best.toLocaleDateString('en', { weekday: 'long' }) : 'None yet'],
  ];

  return (
    <Screen hue="blue" rising>
      <TabHeader title="Stats" />
      {end !== todayKey && <Button title={`Through ${end} · Return to today`} onPress={() => router.setParams({ day: '' })} />}
      <OverTime view={views.find((v) => v === show) ?? 'Weight'} onView={(v) => router.setParams({ show: v })} at={new Date(`${end}T23:59:59.999`).getTime()} />
      <T variant="heading">{end === todayKey ? 'Last 7 days' : `7 days to ${end}`}</T>
      <Segments options={metrics} value={metric} onChange={setMetric} />
      {metric === 'Steps' && !steps.known ? <StepsCard /> : (
        <>
          <Card style={{ gap: space.xl }}>
            <View>
              <T variant="small" color={colors.muted}>
                {days[selected].toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' })}
              </T>
              <T variant="display">
                <Count to={values[selected]} /><T color={colors.muted}> {unit}</T>
              </T>
              {metric === 'Calories' && (
                <>
                  <T>Active · {number(extra)} walking + {number(energy.active - extra)} workout</T>
                  <T color={colors.muted}>Estimated {key === todayKey ? 'so far' : 'day total'} · {number(energy.total)} kcal including {number(energy.rest)} at rest</T>
                </>
              )}
              {metric === 'Steps' && (
                <T color={colors.muted}>
                  {weight.distance(Math.round(stepsKm(values[selected], profile.cm) * 10) / 10)}, about {number(walked[dayKey(days[selected])] ?? 0)} kcal of walking
                </T>
              )}
            </View>
            <BarChart color={data[series[metric]]} selected={selected} onSelect={setSelected} bars={days.map((d, i) => ({
              label: d.toLocaleDateString('en', { weekday: 'short' }), value: values[i],
              description: `${d.toLocaleDateString('en', { weekday: 'long' })}, ${number(values[i])} ${unit}`,
            }))} />
            {metric === 'Steps' && <WalkingNote />}
          </Card>
          <Card style={{ paddingVertical: space.sm }}>
            {rows.map(([label, value], i) => (
              <View key={label} style={[styles.row, i > 0 && styles.divider]}>
                <T color={colors.muted} style={{ flex: 1 }}>{label}</T>
                <T variant="label">{value}</T>
              </View>
            ))}
          </Card>
          {metric === 'Steps' && <Button title="See every day" icon="calendar" hue="teal" onPress={() => router.push('/steps')} />}
        </>
      )}
      <Lifted />
      <View style={{ gap: space.md }}>
        <Button title="Your progress in 3D" icon="cube" hue="blue" onPress={() => router.push('/progress')} />
        <Button title="Personal records" icon="star" hue="gold" onPress={() => router.push('/records')} />
      </View>
      <Strength />
    </Screen>
  );
}

/** Everything ever lifted, in a cup that fills up on the way to its next level. */
function Lifted() {
  const { colors } = useTheme();
  const styles = useStyles();
  const weight = useWeight();
  const { lifted } = useTrophies();
  const { level, to, share } = nextLevel('lifted', lifted);
  const name = nameOf('lifted', level).toLowerCase();
  const ton = tonIn(weight.unit === 'kg' ? 'Metric' : 'Imperial');
  const paint = useMemo(() => prizePaint('lifted', metals[level].color, share, colors.accent), [level, share, colors.accent]);
  const detail = share === 1 ? `You have the ${name}, the last one there is` : `${weight.show(Math.ceil((to - lifted.have) * ton))} more for the ${name}`;
  return (
    <Touch accessibilityLabel={`Lifted in total: ${weight.show(Math.round(lifted.have * ton))}. ${detail}. See all trophies`} style={styles.lifted} onPress={() => router.push('/trophies')}>
      <Tile hue="violet" size={140} width={118} model={() => shapes.lifted(String(to))} paint={paint} facing={null} tilt={0.12} draggable={false} returns={false} rest={Infinity} instead="trophy" label="" />
      <View style={{ flex: 1, gap: 2 }}>
        <T variant="small" color={colors.onPanelMuted}>Lifted in total</T>
        <T variant="title" color={colors.onPanel} numberOfLines={1} adjustsFontSizeToFit><Count to={lifted.have * ton} show={(n) => weight.show(Math.round(n))} /></T>
        <T variant="small" color={colors.onPanelMuted}>{detail}</T>
        <View style={styles.more}>
          <T variant="label" color={colors.onPanel}>See all trophies</T>
          <Ionicons name="chevron-forward" size={18} color={colors.onPanel} />
        </View>
      </View>
    </Touch>
  );
}

/** Estimated one-rep max over time for the strongest lifts. */
function Strength() {
  const { colors } = useTheme();
  const styles = useStyles();
  const weight = useWeight();
  const sessions = useStore((s) => s.sessions);
  const bests = useMemo(() => personalBests(sessions).slice(0, 5), [sessions]);
  const [picked, setPicked] = useState<string | null>(null);
  const name = bests.find((b) => b.name === picked)?.name ?? bests[0]?.name;
  const points = useMemo(() => (name ? maxHistory(name, sessions).map((m) => ({ at: m.at, value: m.max })) : []), [name, sessions]);
  return (
    <View style={{ gap: space.md }}>
      <T variant="heading">Estimated one-rep max</T>
      {!name ? (
        <T color={colors.muted}>Log weighted sets of 12 reps or fewer to see how strong each lift is getting.</T>
      ) : (
        <>
          <Card style={{ gap: space.md }}>
            <T variant="label">{name}</T>
            {points.length > 1 ? <TrendChart key={name} hue="violet" points={points} show={weight.show} caption={(p) => shortDate(p.at)} />
              : <T color={colors.muted}>{weight.show(points[0].value)} so far. Do it again to see a line.</T>}
          </Card>
          <Card style={{ paddingVertical: space.sm }}>
            {bests.map((b, i) => (
              <Pressable key={b.name} accessibilityRole="radio" accessibilityState={{ checked: b.name === name }}
                onPress={() => {
                  tap();
                  setPicked(b.name);
                }}
                style={[styles.row, i > 0 && styles.divider]}>
                <View style={[styles.pick, b.name === name && { backgroundColor: colors.accent }]} />
                <View style={{ flex: 1 }}>
                  <T variant="label">{b.name}</T>
                  <T variant="small" color={colors.muted}>Best set {b.reps} × {weight.lift(b.kg)}</T>
                </View>
                <T variant="label">{weight.show(b.max)}</T>
              </Pressable>
            ))}
          </Card>
        </>
      )}
    </View>
  );
}

const useStyles = makeStyles(({ colors, tones }) => ({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 56, gap: space.md, paddingVertical: space.sm },
  lifted: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, paddingRight: space.lg, borderRadius: radius.lg, backgroundColor: tones.violet.deep },
  more: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: space.sm },
  pick: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.sunken },
  divider: { borderTopWidth: 1, borderTopColor: colors.bg },
}));
