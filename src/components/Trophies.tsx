import { useMemo } from 'react';
import { View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { IconName } from '@/data/routines';
import { shortDate } from '@/lib/format';
import { useStore } from '@/lib/store';
import { ALL, feat, levels, metals, nameOf, nextLevel, wins, type Prize, type Standing, type Win } from '@/lib/trophies';
import { useTrophies } from '@/lib/use-trophies';
import { prizePaint, shapes } from '@/models/prizes';
import { makeStyles, radius, space, useTheme } from '@/theme';
import { Bar } from './motion';
import { Tile } from './Tile';
import { T, Touch } from './ui';

export const prizeIcon: Record<Prize, IconName> = {
  streak: 'flame', workouts: 'barbell', lifted: 'trophy', records: 'star', hours: 'stopwatch', energy: 'flash', steps: 'footsteps', food: 'nutrition', crown: 'ribbon',
};

/** One bar for the six levels: those won in their metal, and the next one filled as far as they got. For panels that are always dark. */
export function Levels({ kind, standing }: { kind: Prize; standing: Standing }) {
  const { colors } = useTheme();
  const { level, share } = nextLevel(kind, standing);
  return (
    <View style={{ flexDirection: 'row', gap: 2, alignSelf: 'stretch' }}>
      {metals.map(({ color }, i) => (
        <View key={i} style={{ flex: 1 }}>
          <Bar value={i < standing.won.length ? 1 : i === level ? share : 0} color={color} track={colors.panelRaised} height={5} />
        </View>
      ))}
    </View>
  );
}

/** A trophy in a list, with what it was for. The way to its own page. */
export function WinRow({ win: { kind, level, at }, dated = false }: { win: Win; /** With the day it was won. */ dated?: boolean }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const units = useStore((s) => s.profile.units);
  const name = nameOf(kind, level);
  const what = feat(kind, levels[kind][level], units);
  return (
    <Touch accessibilityLabel={`${name}. ${what}${dated ? `. ${shortDate(at)}` : ''}`} style={styles.row} onPress={() => router.push({ pathname: '/trophy/[kind]', params: { kind, level: String(level) } })}>
      <View style={[styles.badge, { backgroundColor: metals[level].color }]}><Ionicons name={prizeIcon[kind]} size={20} color={colors.onFill} /></View>
      <View style={{ flex: 1 }}>
        <T variant="label" numberOfLines={1}>{name}</T>
        <T variant="small" color={colors.muted}>{what}</T>
      </View>
      {dated && <T variant="small" numberOfLines={1} color={colors.muted} style={{ flexShrink: 0 }}>{new Date(at).toLocaleDateString('en', { month: 'short', day: 'numeric' })}</T>}
      <Ionicons name="chevron-forward" size={20} color={colors.muted} />
    </Touch>
  );
}

/** The way to all the trophies, with the one that was won last. Before the first, it shows how far that one is. */
export function TrophyCard() {
  const { colors } = useTheme();
  const styles = useStyles();
  const all = useTrophies();
  const list = useMemo(() => wins(all), [all]);
  const { kind, level } = list[0] ?? { kind: 'workouts', level: 0 };
  const paint = useMemo(() => prizePaint(kind, metals[level].color, list.length ? 1 : 0, colors.accent), [kind, level, list.length, colors.accent]);
  const detail = list.length ? `Newest: ${nameOf(kind, level).toLowerCase()}` : 'Your first workout wins the first one';
  return (
    <Touch accessibilityLabel={`Trophies: ${list.length} of ${ALL} won. ${detail}`} style={styles.card} onPress={() => router.push('/trophies')}>
      <Tile hue="violet" size={112} width={96} model={() => shapes[kind](String(levels[kind][level]))} paint={paint} facing={null} tilt={0.12} draggable={false} returns={false} rest={30} instead={prizeIcon[kind]} label="" />
      <View style={{ flex: 1, gap: 2 }}>
        <T variant="heading" color={colors.onPanel}>Trophies</T>
        <T color={colors.onPanelMuted}>{list.length} of {ALL} won</T>
        <T variant="small" color={colors.onPanelMuted}>{detail}</T>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.onPanelMuted} />
    </Touch>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.xs, paddingLeft: space.sm, paddingRight: space.lg, borderRadius: radius.lg, backgroundColor: colors.panel },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.lg, backgroundColor: colors.surface },
  badge: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
}));
