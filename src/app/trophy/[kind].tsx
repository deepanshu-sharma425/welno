import { useMemo, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, router, useLocalSearchParams, type Href } from 'expo-router';
import { Model3D } from '@/components/Model3D';
import { Bar } from '@/components/motion';
import { StreakRow } from '@/components/Streak';
import { prizeIcon } from '@/components/Trophies';
import { Button, Card, IconButton, Screen, T, Touch } from '@/components/ui';
import type { IconName } from '@/data/routines';
import { fonts } from '@/lib/fonts';
import { tap } from '@/lib/haptics';
import { useSides } from '@/lib/hooks';
import { useStore } from '@/lib/store';
import { feat, levels, metals, nameOf, nextLevel, prizes, progressText, shortText, task, titleOf, type Prize } from '@/lib/trophies';
import { useTrophies } from '@/lib/use-trophies';
import { prizePaint, shapes } from '@/models/prizes';
import { makeStyles, radius, space, useTheme } from '@/theme';

/** Where to go to get further with it. */
const ways: Record<Prize, [title: string, icon: IconName, to: Href]> = {
  streak: ['Start a workout', 'barbell', '/workouts'], workouts: ['Start a workout', 'barbell', '/workouts'], lifted: ['See your strength in 3D', 'cube', '/progress'],
  records: ['Personal records', 'star', '/records'], hours: ['Start a workout', 'barbell', '/workouts'], energy: ['Your real burn', 'flame', '/burn'],
  steps: ['Steps by day', 'footsteps', '/steps'], food: ['Log food', 'restaurant', '/food'], crown: ['All trophies', 'trophy', '/trophies'],
};

/** One kind of trophy with its six levels. */
export default function TrophyScreen() {
  const { colors, tones } = useTheme();
  const styles = useStyles();
  const { kind: asked, level: wanted } = useLocalSearchParams<{ kind: string; level?: string }>();
  const kind = prizes.find((k) => k === asked) ?? 'streak';
  const all = useTrophies();
  const { units, gymDays } = useStore((s) => s.profile);
  const { width } = useWindowDimensions();
  const sides = useSides();
  const [picked, setPicked] = useState({ kind, level: Number(wanted ?? -1) });
  const [broken, setBroken] = useState(false);

  const { have, won } = all[kind];
  // The highest one they have, until another is picked.
  const level = picked.kind === kind && metals[picked.level] ? picked.level : Math.max(won.length - 1, 0);
  const goal = levels[kind][level];
  const at = won[level] as number | undefined;
  const share = at === undefined ? Math.min(have / goal, 0.99) : 1;
  const name = nameOf(kind, level);
  const model = useMemo(() => shapes[kind](String(goal)), [kind, goal]);
  const paint = useMemo(() => prizePaint(kind, metals[level].color, share, colors.accent), [kind, level, share, colors.accent]);
  if (asked !== kind) return <Redirect href="/trophies" />;

  const [way, icon, to] = ways[kind];
  const next = nextLevel(kind, all[kind]);
  const turn = (by: number) => router.setParams({ kind: prizes[(prizes.indexOf(kind) + by + prizes.length) % prizes.length], level: undefined });
  return (
    <Screen hue="gold" bottomInset rising>
      <View style={styles.header}>
        <IconButton name="arrow-back" label="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/trophies'))} />
        <T variant="title" numberOfLines={1} adjustsFontSizeToFit style={{ flex: 1 }}>{titleOf(kind)}</T>
        <IconButton name="chevron-back" label="Trophy before this one" onPress={() => turn(-1)} />
        <IconButton name="chevron-forward" label="Next trophy" onPress={() => turn(1)} />
      </View>
      <View style={styles.panel}>
        {!broken ? (
          <Model3D model={model} paint={paint} size={Math.min(width - sides * 2, 380)} back={tones.violet.deep} halo={tones.violet.halo} accent={colors.accent} tilt={0.12} draggable
            label={`${name}, ${at === undefined ? `${Math.floor(share * 100)}% full` : 'won'}`} onFail={() => setBroken(true)} />
        ) : <Ionicons name={prizeIcon[kind]} size={120} color={at === undefined ? colors.onPanelMuted : metals[level].color} style={{ paddingVertical: space.xxl }} />}
        <View style={styles.levels}>
          {metals.map((metal, i) => {
            const has = i < won.length;
            return (
              <Pressable key={metal.name} accessibilityRole="button" accessibilityState={{ selected: i === level }} accessibilityLabel={`${nameOf(kind, i)}, ${levels[kind][i]}${has ? ', won' : ''}`}
                style={[styles.level, i === level && { borderColor: colors.onPanel }]}
                onPress={() => {
                  tap();
                  setPicked({ kind, level: i });
                }}>
                <View style={[styles.coin, { backgroundColor: has ? metal.color : colors.panelRaised }]}>
                  <T variant="small" numberOfLines={1} maxFontSizeMultiplier={1.15} color={has ? colors.onFill : colors.onPanelMuted} style={[fonts.semibold, { fontSize: 13 }]}>{shortText(0, levels[kind][i]).split(' ').at(-1)}</T>
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>
      <Card style={{ gap: space.md }}>
        <View style={{ gap: 2 }}>
          <T variant="heading">{name}</T>
          {at === undefined ? <T color={colors.muted}>{task(kind, goal, units, gymDays)}</T> : <T color={colors.muted}>{feat(kind, goal, units)}</T>}
        </View>
        {at === undefined ? (
          <>
            <Bar value={share} color={metals[level].color} />
            <T variant="small" color={colors.muted}>{progressText(kind, have, goal, units)}</T>
          </>
        ) : (
          <View style={styles.won}>
            <Ionicons name="checkmark-circle" size={20} color={colors.good} />
            <T variant="label">Won on {new Date(at).toLocaleDateString('en', { month: 'long', day: 'numeric', year: 'numeric' })}</T>
          </View>
        )}
      </Card>
      {at !== undefined && won.length < metals.length && (
        <Touch style={styles.next} onPress={() => setPicked({ kind, level: next.level })}>
          <View style={styles.won}>
            <T variant="label" style={{ flex: 1 }}>Next: {nameOf(kind, next.level).toLowerCase()}</T>
            <Ionicons name="chevron-forward" size={20} color={colors.muted} />
          </View>
          <Bar value={next.share} color={metals[next.level].color} />
          <T variant="small" color={colors.muted}>{progressText(kind, have, next.to, units)}</T>
        </Touch>
      )}
      {kind === 'streak' && <StreakRow plain />}
      <Button title={way} icon={icon} bg={colors.surface} onPress={() => router.push(to)} />
      {kind !== 'crown' && <Button title="All trophies" icon="trophy" hue="gold" onPress={() => router.push('/trophies')} />}
    </Screen>
  );
}

const useStyles = makeStyles(({ colors, tones }) => ({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  panel: { alignItems: 'center', paddingBottom: space.lg, borderRadius: radius.lg, backgroundColor: tones.violet.deep, overflow: 'hidden' },
  levels: { flexDirection: 'row', alignSelf: 'stretch', justifyContent: 'center', gap: space.xs, paddingHorizontal: space.md },
  level: { flex: 1, maxWidth: 58, aspectRatio: 1, padding: 3, borderRadius: radius.pill, borderWidth: 2, borderColor: 'transparent' },
  coin: { flex: 1, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  won: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  next: { gap: space.md, padding: space.xl, borderRadius: radius.lg, backgroundColor: colors.surface },
}));
