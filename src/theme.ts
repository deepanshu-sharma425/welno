import { createContext, use } from 'react';
import { StyleSheet, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';
import { accents, hues, mix, partners, toneOf, type Accent, type Hue, type Level, type ThemeColor, type Tone } from './lib/hues';

export { accents, blend, type Accent, type Hue } from './lib/hues';

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 };
export const radius = { sm: 12, md: 18, lg: 28, pill: 999 };

export const modes = ['System', 'Light', 'Dark'] as const;
export type Mode = (typeof modes)[number];

const light = {
  bg: '#EFEFEF', surface: '#FFFFFF', sunken: '#DEDEDE',
  /** Text, and the fill of whatever is selected. */
  ink: '#0B0B0B', onInk: '#FFFFFF', onInkMuted: '#A8A8A8', muted: '#5C5C5C', error: '#B8160F',
  /** Calories eaten: room left, nearly at the goal, and past it. */
  good: '#1E9E55', close: '#C77700', over: '#D70015', overTint: '#FBE4E6',
  /** Panels that stay dark in both modes, such as the rings and the live workout. */
  panel: '#0B0B0B', panelRaised: '#242424',
};
const dark: typeof light = {
  bg: '#000000', surface: '#1A1A1A', sunken: '#2B2B2B',
  ink: '#F4F4F4', onInk: '#0B0B0B', onInkMuted: '#5C5C5C', muted: '#A3A3A3', error: '#FF8A80',
  good: '#30B862', close: '#E8A020', over: '#FF453A', overTint: '#3A1B1A',
  panel: '#1A1A1A', panelRaised: '#303030',
};
const shared = {
  onPanel: '#FFFFFF', onPanelMuted: '#A8A8A8', onPanelOver: '#FF5A50',
  /** Greys that set things apart where the accent would be too much. */
  light: '#D2D2D2', mid: '#969696',
  /** Text on the accent and on the greys above. */
  onFill: '#0B0B0B',
};
export type Colors = typeof light & typeof shared & { accent: string };

/**
 * One colour per measure, the same on every screen. Each group of three was checked to stay distinct for people with
 * colour-blindness, on the light and the dark surface. Always shown next to a label.
 */
const vivid = {
  light: { kcal: '#F47230', minutes: '#257DE0', steps: '#00B894', protein: '#6A4CE2', carbs: '#F2A600', fat: '#EE7FAC' },
  dark: { kcal: '#E76624', minutes: '#338CED', steps: '#00A888', protein: '#9887EF', carbs: '#D28E05', fat: '#E24D8B' },
};
export type Series = keyof typeof vivid.light;

export type Look = { mode: Mode; /** One of the first six themes. Older versions of the app read this one. */ accent: ThemeColor['like']; /** The theme someone picked, if it's another one. */ theme?: Accent; haptics: boolean;
  /** Colours for the parts of the app and for each measure, or only the accent and greys. */ vivid: boolean; /** Quieter ones. */ soft?: boolean; /** A notification when a rest ends while the app isn't open. */ alerts: boolean;
  /** Offers lighter sets before the first heavy one. */ warmUps: boolean; /** Asks how many reps were left after a set. */ repsLeft: boolean;
  /** Workout reminders. Days count from 0 for Monday, and `at` is minutes after midnight. */ remind: { on: boolean; days: number[]; at: number };
  /** Independent choices on this device. A legacy shared permission grants neither. */
  coachAI?: boolean; mealAI?: boolean;
  /** The newest thing about the app that this phone has told them. */ news?: string };

/** Rested to hardest worked, in 32 steps so tiny changes don't redraw. The far end moves away from the background so it always stands out. */
function heatRamp(accent: string, onDark: boolean, rested: string) {
  const ramp = [rested, mix(rested, accent, 0.45), accent, mix(accent, onDark ? '#FFFFFF' : '#000000', 0.55)];
  const steps = Array.from({ length: 33 }, (_, k) => {
    const at = (k / 32) * (ramp.length - 1);
    const i = Math.min(Math.floor(at), ramp.length - 2);
    return mix(ramp[i], ramp[i + 1], at - i);
  });
  return (value: number) => steps[Math.round(Math.min(Math.max(value, 0), 1) * 32)];
}

/** The theme in use. */
export const themeOf = ({ theme, accent }: Look): Accent => (theme && accents[theme] ? theme : accent);
export const levelOf = ({ vivid, soft }: Look): Level => (vivid ? (soft ? 'soft' : 'bright') : 'one');

function build(isDark: boolean, accentName: Accent, level: Level) {
  const { from: accent, to, near = accent } = accents[accentName];
  const many = level !== 'one';
  const colors: Colors = { ...(isDark ? dark : light), ...shared, accent };
  const plain: Record<Series, string> = {
    kcal: accent, minutes: shared.light, steps: shared.mid, protein: accent, carbs: shared.light, fat: shared.mid,
  };
  const grey: Tone = {
    fill: shared.light, sweep: shared.light, ink: colors.ink, tint: colors.surface, glow: colors.bg, glowEnd: colors.bg, deep: colors.panel, halo: colors.panel,
    card: { from: colors.surface, to: colors.surface, ink: colors.ink, quiet: colors.muted, mark: colors.ink },
  };
  const tone = (color: string, partner: string): Tone => (level === 'one' ? grey : toneOf(color, partner, level, { isDark, ...colors }));
  return {
    isDark, colors, vivid: many, bright: level === 'bright',
    /** What the main buttons run into, from the accent. */
    sweep: to ?? (level === 'bright' ? mix(accent, near, 0.4) : accent),
    /** Buttons and empty bars on a dark panel, whatever its colour. */
    raised: level === 'bright' ? '#FFFFFF29' : colors.panelRaised,
    /** The two ends of the theme, for things in 3D. */
    ends: [accent, to ?? near] as const,
    /** What to use for each part of the app. All grey for whoever wants only one colour. */
    tones: Object.fromEntries([...Object.entries(hues).map(([name, color]) => [name, tone(color, partners[name as keyof typeof hues])]), ['accent', tone(accent, to ?? near)]]) as Record<Hue, Tone>,
    /** The same as they are, for things in 3D. Whoever wants only one colour gets the accent. */
    pop: Object.fromEntries(Object.entries({ ...hues, accent }).map(([name, color]) => [name, many ? color : accent])) as Record<Hue, string>,
    /** Chart colours for normal surfaces, and for panels that are always dark. */
    data: many ? vivid[isDark ? 'dark' : 'light'] : plain,
    panelData: many ? vivid.dark : plain,
    /** Body map colour for 0 (rested) to 1 (hardest), for normal surfaces and for panels that are always dark. */
    heat: heatRamp(accent, isDark, isDark ? '#3A3A3A' : '#DADADA'),
    panelHeat: heatRamp(accent, true, '#7A7A7A'),
  };
}
export type Theme = ReturnType<typeof build>;

const built = new Map<string, Theme>();
export function getTheme(look: Look, systemDark: boolean): Theme {
  const isDark = look.mode === 'System' ? systemDark : look.mode === 'Dark';
  const [accent, level] = [themeOf(look), levelOf(look)];
  const key = `${isDark}${accent}${level}`;
  if (!built.has(key)) built.set(key, build(isDark, accent, level));
  return built.get(key)!;
}

export const ThemeContext = createContext<Theme>(build(false, 'Red', 'bright'));
export const useTheme = () => use(ThemeContext);

type Styles<K extends string> = Record<K, ViewStyle | TextStyle | ImageStyle>;
/** Like StyleSheet.create, but rebuilt when the theme changes. Returns a hook. */
export function makeStyles<T extends Styles<string>>(factory: (theme: Theme) => T & Styles<string>) {
  const made = new Map<Theme, T>();
  return function useStyles(): T {
    const theme = useTheme();
    if (!made.has(theme)) made.set(theme, StyleSheet.create(factory(theme)) as T);
    return made.get(theme)!;
  };
}
