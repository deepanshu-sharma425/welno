import { useEffect, useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Confetti } from '@/components/Confetti';
import { Model3D } from '@/components/Model3D';
import { SlideIn } from '@/components/motion';
import { prizeIcon } from '@/components/Trophies';
import { Button, LightStatusBar, T } from '@/components/ui';
import { buildUp, celebrate } from '@/lib/haptics';
import { useSides } from '@/lib/hooks';
import { get, set, useStore } from '@/lib/store';
import { allShown, feat, fresh, levels, metals, nameOf, type Win } from '@/lib/trophies';
import { trophiesOf } from '@/lib/use-trophies';
import { prizePaint, shapes } from '@/models/prizes';
import { makeStyles, space, useTheme } from '@/theme';

/** What there is to celebrate. */
const waiting = () => {
  const { shown } = get();
  return shown ? fresh(trophiesOf(get()), shown) : [];
};

export default function WonScreen() {
  const [list] = useState(waiting);
  // From here on they count as shown.
  useEffect(() => set({ shown: allShown(trophiesOf(get())) }), []);
  return list.length ? <Won list={list} /> : <Redirect href="/trophies" />;
}

/** Hands over the trophies that were won, one by one. */
function Won({ list }: { list: Win[] }) {
  const { colors, tones, raised } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const sides = useSides();
  const { width, height } = useWindowDimensions();
  const units = useStore((s) => s.profile.units);
  const [at, setAt] = useState(0);
  const [broken, setBroken] = useState(false);
  const { kind, level } = list[at];
  const left = list.length - 1 - at;
  const { color } = metals[level];
  const model = useMemo(() => shapes[kind](String(levels[kind][level])), [kind, level]);
  const paint = useMemo(() => prizePaint(kind, color, 1, colors.accent), [kind, color, colors.accent]);
  const size = Math.min(width, height * 0.5, 460);
  useEffect(() => {
    // Once most of the dust has landed.
    const id = setTimeout(celebrate, 900);
    const stop = buildUp(900);
    return () => {
      clearTimeout(id);
      stop();
    };
  }, [at]);
  return (
    <View style={[styles.page, { paddingHorizontal: sides, paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.lg }]}>
      <LightStatusBar />
      <View style={styles.middle}>
        {!broken ? (
          <Model3D model={model} paint={paint} size={size} back={tones.violet.deep} halo={tones.violet.halo} accent={colors.accent} tilt={0.12} draggable label={nameOf(kind, level)} onFail={() => setBroken(true)} />
        ) : <Ionicons name={prizeIcon[kind]} size={size * 0.5} color={color} />}
        <SlideIn key={at} style={styles.words}>
          <T variant="label" color={color}>New trophy</T>
          <T variant="title" color={colors.onPanel} style={styles.text}>{nameOf(kind, level)}</T>
          <T color={colors.onPanelMuted} style={styles.text}>{feat(kind, levels[kind][level], units)}</T>
        </SlideIn>
      </View>
      <View style={{ gap: space.md }}>
        <Button title={left ? `Next trophy, ${left} more` : 'Great'} onPress={() => (left ? setAt(at + 1) : router.canGoBack() ? router.back() : router.replace('/'))} />
        <Button title="See all trophies" bg={raised} color={colors.onPanel} onPress={() => router.replace('/trophies')} />
      </View>
      <Confetti key={at} />
    </View>
  );
}

const useStyles = makeStyles(({ colors, tones }) => ({
  page: { flex: 1, backgroundColor: tones.violet.deep },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg },
  words: { alignItems: 'center', gap: space.xs },
  text: { textAlign: 'center' },
}));
