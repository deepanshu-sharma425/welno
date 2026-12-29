import { useState, type ComponentProps, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View, type StyleProp, type TextProps, type ViewStyle } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Link, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { IconName } from '@/data/routines';
import { fonts } from '@/lib/fonts';
import { flip, press, tap } from '@/lib/haptics';
import { useBarSpace, useSides } from '@/lib/hooks';
import { blend, makeStyles, radius, space, useTheme, type Hue } from '@/theme';
import { Mark, Push, Rising } from './motion';
import { Scrolled } from './Stage';

const useVariants = makeStyles(({ colors }) => ({
  // Big letters are set tighter, as Apple does.
  display: { ...fonts.bold, fontSize: 56, lineHeight: 64, letterSpacing: -1.8, color: colors.ink },
  title: { ...fonts.bold, fontSize: 32, lineHeight: 38, letterSpacing: -0.8, color: colors.ink },
  heading: { ...fonts.semibold, fontSize: 19, lineHeight: 25, letterSpacing: -0.35, color: colors.ink },
  label: { ...fonts.semibold, fontSize: 16, lineHeight: 21, letterSpacing: -0.25, color: colors.ink },
  body: { ...fonts.regular, fontSize: 16, lineHeight: 23, letterSpacing: -0.2, color: colors.ink },
  small: { ...fonts.regular, fontSize: 14, lineHeight: 19, letterSpacing: -0.1, color: colors.ink },
}));

type Variant = 'display' | 'title' | 'heading' | 'label' | 'body' | 'small';
type TProps = TextProps & { variant?: Variant; color?: string };

export function T({ variant = 'body', color, style, ...rest }: TProps) {
  const variants = useVariants();
  return <Text {...rest} style={[variants[variant], color !== undefined && { color }, style]} />;
}

/** A soft light at the top of a page, in the colour of the part of the app it belongs to. Goes behind everything else. */
export function Glow({ hue }: { hue: Hue }) {
  const { colors, tones, vivid, bright } = useTheme();
  const styles = useStyles();
  const { glow, glowEnd } = tones[hue];
  // The top layer comes first: the page itself, which covers more and more of the light behind it.
  return vivid && <View style={[styles.glow, bright && { height: 400 }, { backgroundImage: `linear-gradient(to bottom, ${colors.bg}00, ${colors.bg}), linear-gradient(to right, ${glow}, ${glowEnd})` }]} />;
}

/** Keeps what scrolls inside it from sliding under the phone’s clock. */
export function Page({ children, hue }: { children: ReactNode; hue?: Hue }) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {hue && <Glow hue={hue} />}
      {children}
    </View>
  );
}

/** A list that keeps the box being typed in above the keyboard. */
export function Scroller({ children, style }: { children: ReactNode; /** For what's inside it. */ style: StyleProp<ViewStyle> }) {
  const [looking] = useState(() => new Set<() => void>());
  return (
    // Android lays the keyboard over the app. With less room, the list scrolls to the box, as it does by itself on an iPhone.
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={space.lg} enabled={Platform.OS === 'android'} style={{ flex: 1 }}>
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={style}
        onScroll={() => looking.forEach((look) => look())} scrollEventThrottle={100}>
        <Scrolled value={looking}>{children}</Scrolled>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Screen({ children, hue, bottomInset = false, rising = false }: { children: ReactNode; hue?: Hue; bottomInset?: boolean; /** Its blocks come up into place when it opens. */ rising?: boolean }) {
  const insets = useSafeAreaInsets();
  const bar = useBarSpace();
  const sides = useSides();
  return (
    <Page hue={hue}>
      <Scroller style={{ paddingHorizontal: sides, paddingTop: space.lg, paddingBottom: (bar ? bar + space.sm : space.xxl) + (bottomInset ? insets.bottom : 0), gap: space.xl }}>
        {rising ? <Rising>{children}</Rising> : children}
      </Scroller>
    </Page>
  );
}

/** Stays at the bottom while the page above it scrolls. */
export function Footer({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const sides = useSides();
  return (
    <View style={{ gap: space.md, paddingHorizontal: sides, paddingTop: space.md, paddingBottom: insets.bottom + space.md, backgroundColor: colors.bg }}>
      {children}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  return <View style={[styles.card, style]}>{children}</View>;
}

/** Google wants this within reach of anyone who can log in. */
export function PrivacyLink() {
  const { colors } = useTheme();
  return (
    <Link href="/privacy" asChild>
      <T variant="small" color={colors.muted} style={{ alignSelf: 'center', textDecorationLine: 'underline', padding: space.sm }}>Privacy policy</T>
    </Link>
  );
}

export function IconTile({ name, hue, bg, small }: { name: IconName; hue: Hue; /** Instead of the hue's own colour. */ bg?: string; small?: boolean }) {
  const { colors, tones } = useTheme();
  const styles = useStyles();
  return (
    <View style={[styles.iconTile, small && styles.smallTile, bg ? { backgroundColor: bg } : blend(tones[hue].fill, tones[hue].sweep)]}>
      <Ionicons name={name} size={small ? 18 : 22} color={colors.onFill} />
    </View>
  );
}

/** The title of a part of a page, with an icon that makes it quick to find. What goes at the end of the line comes after it. */
export function Heading({ title, icon, hue, children }: { title: string; icon: IconName; hue: Hue; children?: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.heading}>
      <IconTile small name={icon} hue={hue} />
      <T variant="heading" style={{ flex: 1 }}>{title}</T>
      {children}
    </View>
  );
}

/** Anything else that can be pressed, such as a row. It answers with a light tick, like everything you touch. */
export const Touch = ({ onPress, ...rest }: ComponentProps<typeof Push>) => (
  <Push accessibilityRole="button" {...rest} onPress={(e) => {
    tap();
    onPress?.(e);
  }} />
);

/** White clock and battery, for screens that are always dark. Only while the screen is in front, or lighter ones opened from it get them too. */
export const LightStatusBar = () => (useIsFocused() ? <StatusBar style="light" /> : null);

export function Button({ title, onPress, icon, disabled, hue, bg: given, color: textColor, style }: {
  title: string; onPress: () => void; icon?: IconName; disabled?: boolean; /** For the ways to other pages. */ hue?: Hue; /** With a hue, only used by whoever wants one colour. */ bg?: string; color?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, tones, vivid, sweep } = useTheme();
  const styles = useStyles();
  const bg = hue && (vivid || !given) ? tones[hue].tint : given;
  // On the accent, text is always black.
  const color = textColor ?? (bg ? colors.ink : colors.onFill);
  return (
    <Push
      accessibilityRole="button"
      accessibilityLabel={title} // Without this, Android reads the icon's letter out too.
      disabled={disabled}
      onPress={() => {
        press();
        onPress();
      }}
      style={[styles.button, bg ? { backgroundColor: bg } : blend(colors.accent, sweep), disabled && styles.disabled, style]}
    >
      {icon && <Ionicons name={icon} size={20} color={hue ? tones[hue].ink : color} />}
      <T variant="label" color={color}>{title}</T>
    </Push>
  );
}

export function IconButton({ name, label, onPress, disabled, hue, bg, color }: {
  name: IconName; label: string; onPress: () => void; disabled?: boolean; hue?: Hue; /** With a hue, only used by whoever wants one colour. */ bg?: string; color?: string;
}) {
  const { colors, tones, vivid } = useTheme();
  const styles = useStyles();
  return (
    <Push
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={() => {
        tap();
        onPress();
      }}
      style={[styles.iconButton, { backgroundColor: hue && (vivid || !bg) ? tones[hue].tint : bg ?? colors.surface }, disabled && styles.disabled]}
    >
      <Ionicons name={name} size={22} color={color ?? (hue ? tones[hue].ink : colors.ink)} />
    </Push>
  );
}

/** A small button with its word under the icon, for a row of side actions. `dark` is for panels that are always dark. */
export function Tool({ icon, label, onPress, on, disabled, dark }: { icon: IconName; label: string; onPress: () => void; on?: boolean; disabled?: boolean; dark?: boolean }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const color = dark ? (on ? colors.onFill : colors.onPanel) : on ? colors.onInk : colors.ink;
  const bg = dark ? (on ? colors.onPanel : colors.panel) : on ? colors.ink : colors.surface;
  return (
    <Push accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on, disabled }} disabled={disabled} onPress={() => {
      tap();
      onPress();
    }} style={[styles.tool, { backgroundColor: bg }, disabled && styles.disabled]}>
      <Ionicons name={icon} size={20} color={color} />
      <T variant="small" color={color} numberOfLines={1} style={{ fontSize: 13 }}>{label}</T>
    </Push>
  );
}

/** Row of mutually exclusive options. Null means none has been chosen yet. `dark` is for panels that are always dark. */
export function Segments<V extends string>({ options, value, onChange, dark }: {
  options: readonly V[]; value: V | null; onChange: (v: V) => void; dark?: boolean;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  const variants = useVariants();
  return (
    <View style={[styles.segments, dark && { backgroundColor: colors.panel }]}>
      <Mark at={options.findIndex((o) => o === value)} of={options.length} inset={space.xs} color={dark ? colors.onPanel : colors.ink} />
      {options.map((o) => {
        const selected = o === value;
        return (
          <Pressable
            key={o}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => {
              if (o === 'On' || o === 'Off') flip(o === 'On');
              else tap();
              onChange(o);
            }}
            style={styles.segment}
          >
            <Animated.Text numberOfLines={1} style={[variants.small, fonts.semibold, {
              color: dark ? (selected ? colors.onFill : colors.onPanel) : selected ? colors.onInk : colors.ink, transitionProperty: 'color', transitionDuration: 180,
            }]}>
              {o}
            </Animated.Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** One of several things to pick, side by side. `fill` shares a row out between them, so five short ones fit on a phone. */
export function Chip({ label, selected, onPress, fill, dark, name, hue }: {
  label: string; selected: boolean; onPress: () => void; /** Its colour once it's picked. */ hue?: Hue; fill?: boolean; /** For panels that are always dark. */ dark?: boolean; /** What a screen reader says, when the label is short. */ name?: string;
}) {
  const { colors, tones, vivid } = useTheme();
  const styles = useStyles();
  const [on, onIt] = hue && vivid ? [tones[hue].fill, colors.onFill] : dark ? [colors.onPanel, colors.onFill] : [colors.ink, colors.onInk];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={name ?? label} accessibilityState={{ selected }}
      style={[styles.chip, dark && { backgroundColor: colors.panel }, fill && styles.fill, selected && { backgroundColor: on }]}
      onPress={() => {
        tap();
        onPress();
      }}>
      <T variant="small" color={selected ? onIt : dark ? colors.onPanel : colors.ink}>{label}</T>
    </Pressable>
  );
}

/** A labelled value with minus and plus buttons. */
export function Stepper({ label, value, onStep, atMin, dark }: {
  label: string; value: string; onStep: (dir: 1 | -1) => void; atMin?: boolean; dark?: boolean;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  const bg = dark ? colors.panel : colors.bg;
  const color = dark ? colors.onPanel : colors.ink;
  return (
    <View style={styles.stepper}>
      <T color={dark ? colors.onPanelMuted : colors.muted} style={{ flex: 1 }}>{label}</T>
      <IconButton name="remove" label={`Less ${label.toLowerCase()}`} disabled={atMin} onPress={() => onStep(-1)} bg={bg} color={color} />
      <T variant="label" color={color} style={styles.stepperValue}>{value}</T>
      <IconButton name="add" label={`More ${label.toLowerCase()}`} onPress={() => onStep(1)} bg={bg} color={color} />
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  stepper: { flexDirection: 'row', alignItems: 'center' },
  stepperValue: { minWidth: 76, textAlign: 'center' },
  screen: { flex: 1, backgroundColor: colors.bg },
  glow: { position: 'absolute', top: 0, left: 0, right: 0, height: 300, pointerEvents: 'none' },
  heading: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  smallTile: { width: 34, height: 34, borderRadius: 11 },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.xl },
  iconTile: {
    width: 48, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center',
  },
  button: {
    minHeight: 56, borderRadius: radius.pill, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: space.sm, paddingHorizontal: space.xl,
  },
  iconButton: {
    width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center',
  },
  tool: { flex: 1, minHeight: 56, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 2 },
  disabled: { opacity: 0.4 },
  chip: { minHeight: 44, paddingHorizontal: space.lg, borderRadius: radius.pill, backgroundColor: colors.sunken, justifyContent: 'center' },
  fill: { flexGrow: 1, alignItems: 'center', paddingHorizontal: 6 },
  segments: {
    flexDirection: 'row', backgroundColor: colors.sunken, borderRadius: radius.pill, padding: space.xs,
  },
  segment: {
    flex: 1, minHeight: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: space.xs,
  },
}));
