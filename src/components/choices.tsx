import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { IconName } from '@/data/routines';
import { gear as allGear } from '@/data/staples';
import { fonts } from '@/lib/fonts';
import { success, tap } from '@/lib/haptics';
import { saveProfile, setLook, useStore } from '@/lib/store';
import { trainingGoals, type Goal } from '@/lib/training';
import { accents, blend, levelOf, makeStyles, modes, radius, space, themeOf, useTheme, type Accent, type Hue } from '@/theme';
import { GemScene } from './Scenes';
import { Chip, Segments, T } from './ui';

// Settings that appear both in first-time setup and on the Settings screen.

const goalInfo: Record<Goal, { icon: IconName; hue: Hue; text: string }> = {
  'Build muscle': { icon: 'body', hue: 'violet', text: 'More sets of 6 to 15 reps' },
  'Lose fat': { icon: 'flame', hue: 'orange', text: 'Longer sessions with short rests' },
  'Get stronger': { icon: 'barbell', hue: 'blue', text: 'Heavy sets of 3 to 6 reps' },
};

export function GoalPicker({ burn = null }: { burn?: number | null }) {
  const { colors, tones } = useTheme();
  const styles = useStyles();
  const goal = useStore((s) => s.profile.goal);
  return (
    <View style={{ gap: space.md }}>
      {trainingGoals.map((g) => {
        const on = g === goal;
        return (
          <Pressable key={g} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={g}
            onPress={() => {
              tap();
              if (!on) saveProfile({ goal: g }, burn);
            }} style={[styles.goal, on && styles.on]}>
            <Ionicons name={goalInfo[g].icon} size={26} color={on ? colors.onInk : tones[goalInfo[g].hue].ink} />
            <View style={{ flex: 1 }}>
              <T variant="label" color={on ? colors.onInk : colors.ink}>{g}</T>
              <T variant="small" color={on ? colors.onInkMuted : colors.muted}>{goalInfo[g].text}</T>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

export function GymDaysPicker() {
  const { colors } = useTheme();
  const styles = useStyles();
  const days = useStore((s) => s.profile.gymDays);
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {[1, 2, 3, 4, 5, 6, 7].map((n) => (
        <Pressable key={n} accessibilityRole="radio" accessibilityState={{ checked: n === days }}
          accessibilityLabel={`${n} ${n === 1 ? 'day' : 'days'} a week`} onPress={() => {
            tap();
            saveProfile({ gymDays: n });
          }}
          style={[styles.day, n === days && styles.on]}>
          <T variant="heading" color={n === days ? colors.onInk : colors.ink}>{n}</T>
        </Pressable>
      ))}
    </View>
  );
}

const lengths = ['20', '30', '45', '60', '75'] as const;
/** Minutes for a workout that the app builds. */
export function LengthPicker() {
  const minutes = useStore((s) => s.profile.minutes);
  return <Segments options={lengths} value={lengths.find((l) => Number(l) === minutes) ?? null} onChange={(l) => saveProfile({ minutes: Number(l) })} />;
}

export function GearPicker() {
  const { colors } = useTheme();
  const gear = useStore((s) => s.profile.gear);
  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {allGear.map((g) => (
          <Chip key={g} label={g} selected={gear.includes(g)} onPress={() => saveProfile({ gear: gear.includes(g) ? gear.filter((x) => x !== g) : [...gear, g] })} />
        ))}
      </View>
      {gear.length === 0 && <T variant="small" color={colors.muted}>Nothing ticked, so it’s all bodyweight.</T>}
    </>
  );
}

export const onOff = ['On', 'Off'] as const;
export function HapticsPicker() {
  const { colors } = useTheme();
  const on = useStore((s) => s.look.haptics);
  return (
    <>
      <Segments options={onOff} value={onOff[on ? 0 : 1]} onChange={(v) => {
        setLook({ haptics: v === 'On' });
        success(); // Felt only when they were just turned on.
      }} />
      <T variant="small" color={colors.muted}>Small vibrations when you tap, turn a dial, finish a set or a rest is about to end.</T>
    </>
  );
}

const names = Object.keys(accents) as Accent[];
const [plain, blends] = [names.filter((n) => !accents[n].to), names.filter((n) => accents[n].to)];

/** Light or dark, and the theme: one of the plain colours or a blend of two. */
export function LookPicker() {
  const styles = useStyles();
  const { colors } = useTheme();
  const look = useStore((s) => s.look);
  const theme = themeOf(look);
  const one = (name: Accent, style: StyleProp<ViewStyle>, inside: ReactNode) => (
    <Pressable key={name} accessibilityRole="radio" accessibilityState={{ checked: name === theme }} accessibilityLabel={`${name} theme`}
      onPress={() => {
        tap();
        setLook({ accent: accents[name].like, theme: name });
      }} style={[style, name === theme && { borderColor: colors.ink }]}>
      {inside}
    </Pressable>
  );
  return (
    <View style={{ gap: space.lg }}>
      <Segments options={modes} value={look.mode} onChange={(mode) => setLook({ mode })} />
      <GemScene>
        <T variant="title">{theme}</T>
        <T color={colors.muted}>Your theme, on buttons, Home and more.</T>
      </GemScene>
      <View style={styles.swatches}>
        {plain.map((name) => one(name, styles.swatch, (
          <View style={[styles.fill, { backgroundColor: accents[name].from }]}>
            {name === theme && <Ionicons name="checkmark" size={18} color={colors.onFill} />}
          </View>
        )))}
      </View>
      <View style={styles.blends}>
        {blends.map((name) => one(name, styles.blend, (
          <View style={[styles.wide, blend(accents[name].from, accents[name].to!)]}>
            <T variant="small" color={colors.onFill} maxFontSizeMultiplier={1.3} style={fonts.semibold}>{name}</T>
            {name === theme && <Ionicons name="checkmark" size={16} color={colors.onFill} />}
          </View>
        )))}
      </View>
    </View>
  );
}

const levels = { Bright: { vivid: true, soft: false }, Soft: { vivid: true, soft: true }, 'One colour': { vivid: false, soft: false } };
const levelNames = Object.keys(levels) as (keyof typeof levels)[];
/** How much colour there is besides the theme. */
export function LevelPicker() {
  const level = levelOf(useStore((s) => s.look));
  return <Segments options={levelNames} value={levelNames[(['bright', 'soft', 'one'] as const).indexOf(level)]} onChange={(name) => setLook(levels[name])} />;
}

const fixed = StyleSheet.create({ center: { alignItems: 'center', justifyContent: 'center' } });
const useStyles = makeStyles(({ colors }) => ({
  goal: { flexDirection: 'row', alignItems: 'center', gap: space.lg, minHeight: 76, paddingHorizontal: space.xl, borderRadius: radius.lg, backgroundColor: colors.surface },
  day: { ...fixed.center, flex: 1, height: 56, borderRadius: radius.sm, backgroundColor: colors.surface },
  on: { backgroundColor: colors.ink },
  // Eight in a row, also on phones only 320 wide.
  swatches: { flexDirection: 'row', justifyContent: 'space-between' },
  swatch: { flex: 1, maxWidth: 48, aspectRatio: 1, padding: 3, borderRadius: 24, borderWidth: 2, borderColor: 'transparent' },
  fill: { ...fixed.center, flex: 1, borderRadius: 24 },
  blends: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  blend: { flexGrow: 1, flexBasis: '31%', padding: 3, borderRadius: radius.md + 5, borderWidth: 2, borderColor: 'transparent' },
  wide: { ...fixed.center, flexDirection: 'row', gap: space.xs, height: 50, borderRadius: radius.md },
}));
