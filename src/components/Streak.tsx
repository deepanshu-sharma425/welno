import { useMemo } from 'react';
import { View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { fonts } from '@/lib/fonts';
import { useNow } from '@/lib/hooks';
import { useStore } from '@/lib/store';
import { dayKey, gymWeek } from '@/lib/training';
import { makeStyles, radius, space, useTheme } from '@/theme';
import { T, Touch } from './ui';

function useStreak() {
  const sessions = useStore((s) => s.sessions);
  const target = useStore((s) => s.profile.gymDays);
  const todayKey = dayKey(useNow(60_000));
  const week = useMemo(() => gymWeek(sessions, target, new Date(`${todayKey}T12:00`)), [sessions, target, todayKey]);
  return { week, target };
}

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** The streak in a flame and a number. Before there is one, it counts this week's days instead. */
export function StreakBadge() {
  const { colors, tones, vivid } = useTheme();
  const flame = vivid ? tones.orange.fill : colors.accent;
  const styles = useStyles();
  const { week: { weeks, done }, target } = useStreak();
  return (
    <Touch accessibilityLabel={weeks ? `Streak: ${count(weeks, 'week')}. Open trophies` : `No streak yet, ${done} of ${count(target, 'day')} this week. Open trophies`}
      hitSlop={8} onPress={() => router.push('/trophies')} style={styles.badge}>
      <Ionicons name={weeks ? 'flame' : 'flame-outline'} size={15} color={weeks ? flame : colors.muted} />
      <T variant="small" maxFontSizeMultiplier={1.3} style={fonts.semibold}>{weeks ? `${weeks} wk` : `${done}/${target}`}</T>
    </Touch>
  );
}

/** The streak in one line, with a dot for each day of this week. The way to its trophy, unless that's where it is: then it's `plain`. */
export function StreakRow({ plain = false }: { plain?: boolean }) {
  const { colors, tones, vivid } = useTheme();
  const flame = vivid ? tones.orange.fill : colors.accent;
  const styles = useStyles();
  const { week: { weeks, done, days, today }, target } = useStreak();
  const left = target - done;
  const title = weeks ? `${weeks}-week streak` : 'No streak yet';
  const detail = left > 0 ? `${count(left, 'more day')} this week` : 'This week is done';
  const inside = (
    <>
      <Ionicons name={weeks ? 'flame' : 'flame-outline'} size={22} color={weeks ? flame : colors.muted} />
      <View style={{ flex: 1 }}>
        <T variant="label">{title}</T>
        <T variant="small" color={colors.muted}>{detail}</T>
      </View>
      <View style={styles.week}>
        {days.map((trained, i) => <View key={i} style={[styles.day, trained && { backgroundColor: colors.accent }, i === today && { borderColor: colors.ink }]} />)}
      </View>
    </>
  );
  if (plain) return <View accessible accessibilityLabel={`${title}. ${detail}`} style={styles.row}>{inside}</View>;
  return (
    <Touch accessibilityLabel={`${title}. ${detail}. Open the streak trophy`} onPress={() => router.push({ pathname: '/trophy/[kind]', params: { kind: 'streak' } })} style={styles.row}>{inside}</Touch>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32, paddingLeft: 9, paddingRight: 12, borderRadius: radius.pill, backgroundColor: colors.surface },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, paddingHorizontal: space.lg, borderRadius: radius.lg, backgroundColor: colors.surface },
  week: { flexDirection: 'row', gap: 4 },
  day: { width: 12, height: 12, borderRadius: 6, borderWidth: 1.5, borderColor: 'transparent', backgroundColor: colors.sunken },
}));
