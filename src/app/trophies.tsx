import { useMemo, useState, type ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Shelf, type Item } from '@/components/Shelf';
import { Levels, prizeIcon, WinRow } from '@/components/Trophies';
import { IconButton, Screen, T, Touch } from '@/components/ui';
import { fonts } from '@/lib/fonts';
import { useSides } from '@/lib/hooks';
import { useStore } from '@/lib/store';
import { ALL, levels, metals, nameOf, nextLevel, prizes, progressText, shortText, titleOf, wins, type Prize, type Standing } from '@/lib/trophies';
import { useTrophies } from '@/lib/use-trophies';
import { prizePaint, shapes } from '@/models/prizes';
import { makeStyles, radius, space, useTheme } from '@/theme';

const COLUMNS = 3;
/** The highest level they won, or the first one, as far as they are with it. */
function best(kind: Prize, standing: Standing) {
  const { won } = standing;
  return won.length ? { level: won.length - 1, full: 1 } : { level: 0, full: nextLevel(kind, standing).share };
}

/** Every kind of trophy on one shelf. */
export default function TrophiesScreen() {
  const { colors, tones } = useTheme();
  const styles = useStyles();
  const { width: window, fontScale } = useWindowDimensions();
  const all = useTrophies();
  const [flat, setFlat] = useState(false);
  const list = useMemo(() => wins(all), [all]);
  const items = useMemo(() => prizes.map((kind): Item => {
    const { level, full } = best(kind, all[kind]);
    return { id: kind, model: () => shapes[kind](String(levels[kind][level])), paint: prizePaint(kind, metals[level].color, full, colors.accent) };
  }), [all, colors.accent]);

  const width = Math.min(window - useSides() * 2 - space.sm * 2, 600);
  const cell = width / COLUMNS;
  const words = 62 * Math.min(fontScale, 1.3);
  const row = cell * 0.9 + words;
  const cellOf = (i: number) => (
    <Cell kind={prizes[i]} standing={all[prizes[i]]}>
      {flat && <Ionicons name={prizeIcon[prizes[i]]} size={cell * 0.42} color={all[prizes[i]].won.length ? items[i].paint[0].color : colors.onPanelMuted} />}
    </Cell>
  );
  return (
    <Screen hue="gold" bottomInset rising>
      <View style={styles.header}>
        <IconButton name="arrow-back" label="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <T variant="title" style={{ flex: 1 }}>Trophies</T>
        <T variant="label" color={colors.muted}>{list.length} of {ALL}</T>
      </View>
      <View style={styles.panel}>
        {flat ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', width }}>
            {prizes.map((kind, i) => <View key={kind} style={{ width: cell, height: row }}>{cellOf(i)}</View>)}
          </View>
        ) : (
          <Shelf items={items} columns={COLUMNS} width={width} row={row} back={tones.violet.deep} accent={colors.accent} onFail={() => setFlat(true)}>{cellOf}</Shelf>
        )}
      </View>
      {list.length > 0 ? (
        <View style={{ gap: space.md }}>
          <T variant="heading">Latest</T>
          <View style={{ gap: space.sm }}>{list.slice(0, 5).map((w) => <WinRow key={w.kind + w.level} win={w} dated />)}</View>
        </View>
      ) : <T color={colors.muted}>Each one has six levels, from bronze to diamond. Your first workout wins the first kettlebell.</T>}
    </Screen>
  );
}

function Cell({ kind, standing, children }: { kind: Prize; standing: Standing; children: ReactNode }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const units = useStore((s) => s.profile.units);
  const { have, won } = standing;
  const { to } = nextLevel(kind, standing);
  const done = won.length === metals.length;
  const said = `${titleOf(kind)}: ${won.length ? nameOf(kind, won.length - 1) : 'nothing won yet'}. ${done ? 'Every level won' : `${progressText(kind, have, to, units)} for the ${nameOf(kind, won.length).toLowerCase()}`}`;
  return (
    <Touch accessibilityLabel={said} onPress={() => router.push({ pathname: '/trophy/[kind]', params: { kind } })} style={styles.cell}>
      <View style={styles.flat}>{children}</View>
      <T variant="small" color={colors.onPanel} numberOfLines={1} maxFontSizeMultiplier={1.3} style={fonts.semibold}>{titleOf(kind)}</T>
      <Levels kind={kind} standing={standing} />
      <T variant="small" color={colors.onPanelMuted} numberOfLines={1} maxFontSizeMultiplier={1.3} style={{ fontSize: 13 }}>{done ? 'All won' : shortText(have, to)}</T>
    </Touch>
  );
}

const useStyles = makeStyles(({ tones }) => ({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  panel: { alignItems: 'center', paddingHorizontal: space.sm, paddingTop: space.md, paddingBottom: space.lg, borderRadius: radius.lg, backgroundColor: tones.violet.deep, overflow: 'hidden' },
  cell: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4, paddingHorizontal: space.sm, paddingBottom: space.xs },
  flat: { flex: 1, justifyContent: 'center' },
}));
