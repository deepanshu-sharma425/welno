import { useMemo, type ReactNode } from 'react';
import { View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { number, useWeight } from '@/lib/format';
import { dailyEnergy, isMinor } from '@/lib/calories';
import { change, highlights, plateau, plateauAdvice, wantsLess, weekSoFar, weeklyAverages, weightPlan, type Compared } from '@/lib/insights';
import { bmi } from '@/lib/nutrition';
import { useSteps } from '@/lib/steps';
import { useStore } from '@/lib/store';
import { useBurn } from '@/lib/use-burn';
import { dayKey, lastDays, muscleNames, recovery } from '@/lib/training';
import { ranges, strengthTrend } from '@/lib/trends';
import type { IconName } from '@/data/routines';
import { blend, makeStyles, radius, space, useTheme, type Hue } from '@/theme';
import { Line } from './Line';
import { Bar, Column } from './motion';
import { percent, type Graph } from './OverTime';
import { Button, T, Touch } from './ui';

const versus = (c: Compared) => {
  const percent = change(c);
  if (percent === null) return 'This week';
  return percent === 0 ? 'Same as last week' : `${percent > 0 ? '+' : '−'}${Math.abs(percent)}% vs last week`;
};

/** Key numbers at a glance. Each one opens the screen with the detail. */
export function Dashboard({ now, isToday, totals, walked }: {
  now: number; isToday: boolean; totals: Record<string, { kcal: number }>; walked: Record<string, number>;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  const all = useStore((s) => s.sessions);
  const sessions = useMemo(() => isToday ? all : all.filter((s) => s.startedAt <= now), [isToday, all, now]);
  const profile = useStore((s) => s.profile);
  const { cm, weights, target, goal, born } = profile;
  const day = dayKey(now);
  const burnLink: Href = { pathname: '/burn', params: { day: isToday ? '' : day } };
  const graph = (show: Graph): Href => ({ pathname: '/stats', params: { show, day: isToday ? '' : day } });
  const last = Object.keys(weights).filter((key) => key <= day).sort().at(-1);
  const kg = last ? weights[last] : profile.kg;
  const known = isToday || !!last;
  const steps = useSteps();
  const weight = useWeight();
  const real = useBurn(now);

  const { week, days, ready, notes } = useMemo(() => {
    const recentDays = lastDays(7, new Date(now));
    return {
      week: weekSoFar(sessions, now, walked),
      days: recentDays.map((d) => {
        const key = dayKey(d);
        return totals[key]?.kcal ?? 0;
      }),
      ready: Object.keys(muscleNames).length - recovery(sessions, now).filter((r) => r.recovered < 0.9).length,
      notes: isToday ? highlights(sessions, now) : [],
    };
  }, [sessions, totals, walked, isToday, now]);
  const strength = useMemo(() => strengthTrend(sessions, now, ranges['3M']), [sessions, now]);
  const stronger = strength.points.length > 1 ? strength.points[strength.points.length - 1].value : null;
  const weeks = useMemo(() => weeklyAverages(weights, now, 5), [weights, now]);
  const moved = weeks.length > 1 ? weeks[weeks.length - 1].kg - weeks[0].kg : null;
  const minor = isMinor(born);
  const stuck = useMemo(() => plateau(weights, now, { losing: !minor && wantsLess(kg, target, goal), lowest: bmi(kg, cm).low }), [weights, now, minor, kg, cm, target, goal]);
  const plan = weightPlan(weights, kg, target, now);
  const newest = Object.keys(weights).sort().at(-1);
  const due = target !== null && !plan.reached && (!newest || newest <= dayKey(now - 7 * 86_400_000));
  const energy = dailyEnergy(day, days[6], profile, now);
  const walking = walked[day] ?? 0;
  const completion = plan.reached ? 100 : Math.floor(plan.progress * 100);

  return (
    <View style={{ gap: space.md }}>
      <T variant="heading">{isToday ? 'Insights' : `Insights · ${new Date(now).toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' })}`}</T>
      {target && known ? (
        <Touch onPress={() => router.push('/weight')} style={{ backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.lg, gap: space.sm }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T variant="label">{isToday ? 'Weight target' : 'Current target'}</T>
            <T variant="label">{completion}%</T>
          </View>
          <T variant="heading">{weight.body(kg)} → {weight.body(target.kg)}</T>
          <View accessible accessibilityRole="progressbar" accessibilityLabel="Weight target" accessibilityValue={{ min: 0, max: 100, now: completion }}>
            <Bar value={plan.progress} track={colors.sunken} color={colors.accent} height={12} />
          </View>
          <T color={colors.muted}>Started at {weight.body(target.from)} · {plan.reached ? 'Target reached' : `${weight.body(plan.left!)} to go`}</T>
        </Touch>
      ) : isToday && <Button title="Set a target weight" icon="flag" hue="green" onPress={() => router.push('/weight?edit=1')} />}
      <View style={styles.grid}>
        <Tile label="Weight" icon="scale" hue="sky" value={known ? weight.body(kg) : '–'} to={isToday ? '/weight' : '/weigh-ins'}
          detail={!known ? 'No weigh-in yet' : !isToday ? `Last logged ${last}` : plan.reached ? 'Target reached' : plan.left !== null ? `${weight.body(plan.left)} to go` : moved === null ? (minor ? 'Tap to log it' : `BMI ${number(bmi(kg, cm).value, 1)}`)
            : Math.abs(moved) < 0.1 ? 'Steady this month' : `${moved > 0 ? '+' : '−'}${weight.show(Math.abs(moved))} this month`}>
          {weeks.length > 1 && <Line hue="sky" points={weeks.map((w) => w.kg)} at={weeks.map((w) => w.at)} />}
        </Tile>
        <Tile label="Strength" icon="barbell" hue="violet" value={stronger === null ? '–' : percent(stronger)} to={graph('Strength')}
          detail={stronger === null ? 'Repeat a lift to see it' : `In 3 months, over ${strength.lifts.length} ${strength.lifts.length === 1 ? 'lift' : 'lifts'}`}>
          {stronger !== null && <Line hue="violet" points={strength.points.map((p) => p.value)} at={strength.points.map((p) => p.at)} />}
        </Tile>
        <Tile label="Active burn" icon="flame" hue="orange" value={`${number(energy.active)} kcal`} to={graph('Calories')}
          detail={`${number(walking)} walking + ${number(energy.active - walking)} workout`}>
          <Bars values={days} hue="orange" />
        </Tile>
        <Tile label="Week burn" icon="flash" hue="orange" value={`${number(week.kcal.now)} kcal`} detail={versus(week.kcal)} to={graph('Calories')} />
        <Tile label="Training time" icon="time" hue="blue" value={`${number(Math.round(week.minutes.now))} min`} detail={versus(week.minutes)} to={graph('Time')} />
        <Tile label="Weight lifted" icon="trending-up" hue="gold" value={weight.show(Math.round(week.volume.now))} detail={versus(week.volume)} to={graph('Lifted')} />
        <Tile label={isToday ? 'Burn so far' : 'Day burn'} icon="flame" hue="orange" value={`${number(energy.total)} kcal`} to={burnLink}
          detail={`Est. ${number(energy.rest)} resting + ${number(energy.active)} active`} />
        <Tile label="Muscles ready" icon="body" hue="pink" value={`${ready} of ${Object.keys(muscleNames).length}`} detail={isToday ? 'Recovered' : 'End of day · See today'} to="/recovery" />
        <Tile label="Avg daily burn" icon="bonfire" hue="orange" value={real.kcal === null ? '–' : `${number(real.kcal)} kcal`} to={burnLink}
          detail={real.kcal === null ? 'Log food and weight for two weeks' : 'From your food and weight'} />
      </View>
      <T variant="small" color={colors.muted}>Active calories include logged workouts and extra walking. Weekly figures start on Monday. Average burn uses food and weight trends.</T>
      {isToday && <Button title={due ? 'Time to weigh in' : 'Update weight'} icon="scale-outline" hue={due ? undefined : 'sky'} onPress={() => router.push('/weight')} />}
      {isToday && stuck !== null && (
        <Touch onPress={() => router.push('/weight')} style={styles.note}>
          <View style={styles.dot} />
          <View style={{ flex: 1 }}>
            <T variant="label">Your weight has held at {weight.show(stuck)} for two weeks</T>
            <T color={colors.muted}>{plateauAdvice(lastDays(7, new Date(now)).slice(0, 6).map((d) => steps.days[dayKey(d)] ?? 0))}</T>
          </View>
        </Touch>
      )}
      {notes.map((note) => (
        <View key={note} style={styles.note}>
          <View style={styles.dot} />
          <T style={{ flex: 1 }} color={colors.ink}>{note}</T>
        </View>
      ))}
    </View>
  );
}

function Tile({ label, value, detail, to, icon, hue, children }: { icon: IconName; hue: Hue; label: string; value: string; detail: string; to: Href; children?: ReactNode }) {
  const { from, to: end, ink, quiet, mark } = useTheme().tones[hue].card;
  const styles = useStyles();
  return (
    <Touch accessibilityLabel={`${label}: ${value}. ${detail}`} onPress={() => router.navigate(to)} style={[styles.tile, blend(from, end, '150deg')]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Ionicons name={icon} size={16} color={mark} />
        <T variant="small" color={quiet} numberOfLines={1} style={{ flex: 1 }}>{label}</T>
      </View>
      <T variant="heading" color={ink} numberOfLines={1} adjustsFontSizeToFit>{value}</T>
      {children}
      <T variant="small" color={quiet} numberOfLines={2}>{detail}</T>
    </Touch>
  );
}

function Bars({ values, hue }: { values: number[]; hue: Hue }) {
  const { colors, tones, vivid, bright } = useTheme();
  const [bar, today] = bright ? ['#0B0B0B38', tones[hue].card.mark] : vivid ? [`${tones[hue].fill}66`, tones[hue].fill] : [colors.sunken, colors.accent];
  const max = Math.max(...values, 1);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 32 }}>
      {values.map((v, i) => (
        <Column key={`${i} ${v}`} at={i} style={{ flex: 1, height: Math.max(3, (v / max) * 32), borderRadius: 3, backgroundColor: i === values.length - 1 ? today : bar }} />
      ))}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: { flexGrow: 1, flexBasis: '47%', minWidth: 0, gap: space.xs, padding: space.lg, borderRadius: radius.md },
  note: { flexDirection: 'row', gap: space.md, padding: space.lg, borderRadius: radius.md, backgroundColor: colors.surface },
  dot: { width: 10, height: 10, borderRadius: 5, marginTop: 7, backgroundColor: colors.accent },
}));
