import { useEffect, useRef, type ComponentProps } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { IconName } from '@/data/routines';
import { fonts } from '@/lib/fonts';
import { drop, grab, tick } from '@/lib/haptics';
import { barHeight, BAR } from '@/lib/hooks';
import { makeStyles, space, useTheme, type Hue } from '@/theme';
import { T } from './ui';

export type Tab = { name: string; title: string; hue: Hue; active: IconName; idle: IconName };

/** Between the bar and the mark that slides in it. */
const GAP = 5;
/** So far above or below the bar, a finger chooses nothing any more. */
const AWAY = 56;
const spring = { duration: 300, dampingRatio: 0.78 };
const follow = { duration: 110, dampingRatio: 1 };

/**
 * The menu at the bottom. Tap a tab, or hold the bar and slide along it: the mark follows the finger and opens the tab
 * it is let go on. Sliding off the bar changes nothing. The mark takes on the colour of the tab it's over.
 */
export function TabBar({ tabs, state, emitter, navigateToTab, insets }: BottomTabBarProps & { tabs: Tab[] }) {
  const { colors, tones, vivid } = useTheme();
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const places = tabs.map((_, i) => i);
  const fills = tabs.map(({ hue }) => (vivid ? tones[hue].fill : colors.ink));
  const across = Math.min(width - space.lg * 2, 440);
  const cell = (across - GAP * 2) / tabs.length;
  const last = tabs.length - 1;

  /** Where the mark is, counted in tabs. */
  const at = useSharedValue(state.index);
  /** From 0 to 1 while the bar is held. */
  const held = useSharedValue(0);
  const open = useSharedValue(state.index);
  /** The tab under the finger, or -1 once it has left the bar. */
  const under = useSharedValue(state.index);
  const slid = useSharedValue(false);
  /** When the last slide ended. */
  const ended = useRef(0);

  /** From 0 to 1 and back, as a tab opens. */
  const jump = useSharedValue(0);
  const first = useRef(true);

  useEffect(() => {
    open.set(state.index);
    at.set(withSpring(state.index, spring));
    if (!first.current) jump.set(withSequence(withTiming(1, { duration: 120 }), withSpring(0, { duration: 420, dampingRatio: 0.45 })));
    first.current = false;
  }, [open, at, jump, state.index]);

  const go = (i: number) => {
    const { key } = state.routes[i];
    const { defaultPrevented } = emitter.emit({ type: 'tabPress', target: key, canPreventDefault: true });
    if (i !== state.index && !defaultPrevented) navigateToTab(key);
  };

  const letGo = (i: number) => {
    ended.current = Date.now();
    if (i < 0) return;
    drop();
    go(i);
  };

  const slide = usePanGesture({
    minDistance: 6,
    onBegin: (e) => {
      under.set(Math.min(Math.max(Math.floor((e.x - GAP) / cell), 0), last));
      at.set(withSpring(under.get(), spring));
      held.set(withSpring(1, spring));
    },
    onActivate: () => {
      slid.set(true);
      scheduleOnRN(grab);
    },
    onUpdate: (e) => {
      if (e.y < -AWAY || e.y > BAR + AWAY) {
        if (under.get() < 0) return;
        under.set(-1);
        scheduleOnRN(drop);
        at.set(withSpring(open.get(), spring));
        return held.set(withSpring(0, spring));
      }
      const to = Math.min(Math.max((e.x - GAP) / cell - 0.5, 0), last);
      const next = Math.round(to);
      at.set(withSpring(to, follow));
      if (next === under.get()) return;
      under.set(next);
      held.set(withSpring(1, spring));
      scheduleOnRN(tick);
    },
    onDeactivate: (e) => {
      const to = e.canceled || under.get() < 0 ? -1 : under.get();
      at.set(withSpring(to < 0 ? open.get() : to, spring));
      scheduleOnRN(letGo, to);
    },
    onFinalize: () => {
      held.set(withSpring(0, spring));
      // A tap is answered by the button under it. If the tap came to nothing, the mark goes back by itself.
      if (!slid.get()) at.set(withSequence(withSpring(under.get(), spring), withDelay(400, withSpring(open.get(), spring))));
      slid.set(false);
    },
  });

  const mark = useAnimatedStyle(() => ({
    transform: [{ translateX: at.get() * cell }, { scale: 1 + held.get() * 0.1 }],
    // Around the colour wheel, because halfway between pink and green in a straight line is brown.
    backgroundColor: interpolateColor(at.get(), places, fills, 'HSV'),
  }));
  // What's inside the mark stays where it is while the mark moves, so each icon changes colour right at its edge.
  const inside = useAnimatedStyle(() => ({ transform: [{ translateX: -at.get() * cell }] }));
  const hop = useAnimatedStyle(() => ({ transform: [{ translateY: jump.get() * -3 }, { scale: 1 + jump.get() * 0.2 }] }));

  return (
    <View style={[styles.dock, { height: barHeight(insets.bottom) }]}>
      <GestureHandlerRootView style={{ width: across, height: BAR }}>
        <GestureDetector gesture={slide}>
          <View accessibilityRole="tablist" style={styles.bar}>
            {tabs.map(({ name, title, idle }, i) => (
              <Pressable key={name} accessibilityRole="tab" accessibilityLabel={title} aria-selected={i === state.index}
                // After a slide with a mouse, the browser also clicks the tab where it began.
                onPress={() => Date.now() - ended.current > 100 && go(i)} style={[styles.tab, { width: cell }]}>
                <Face icon={idle} title={title} color={colors.muted} />
              </Pressable>
            ))}
            <Animated.View aria-hidden importantForAccessibility="no-hide-descendants" style={[styles.mark, { width: cell }, mark]}>
              <Animated.View style={[styles.row, inside]}>
                {tabs.map(({ name, title, active }) => (
                  <View key={name} style={[styles.tab, { width: cell }]}><Face icon={active} title={title} color={vivid ? colors.onFill : colors.onInk} hop={hop} /></View>
                ))}
              </Animated.View>
            </Animated.View>
          </View>
        </GestureDetector>
      </GestureHandlerRootView>
    </View>
  );
}

function Face({ icon, title, color, hop }: { icon: IconName; title: string; color: string; hop?: ComponentProps<typeof Animated.View>['style'] }) {
  const { width } = useWindowDimensions();
  return (
    <>
      <Animated.View style={hop}><Ionicons name={icon} size={22} color={color} /></Animated.View>
      {/* Five labels have to fit on phones only 320 wide, also with large letters. */}
      <T color={color} numberOfLines={1} maxFontSizeMultiplier={1.15}
        style={{ ...fonts.semibold, fontSize: Math.min(11, width / 32), lineHeight: 14, letterSpacing: -0.1 }}>{title}</T>
    </>
  );
}

const useStyles = makeStyles(({ colors, isDark }) => ({
  // The page fades out behind the bar.
  dock: {
    position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', paddingTop: space.lg, pointerEvents: 'box-none',
    backgroundImage: `linear-gradient(to bottom, ${colors.bg}00, ${colors.bg}E6 45%, ${colors.bg})`,
  },
  bar: {
    flex: 1, flexDirection: 'row', alignItems: 'center', padding: GAP, borderRadius: BAR / 2, backgroundColor: colors.surface,
    boxShadow: isDark ? `0 0 0 1px ${colors.sunken}` : '0 6px 22px #0000001F',
  },
  tab: { height: BAR - GAP * 2, alignItems: 'center', justifyContent: 'center', gap: 2 },
  mark: { position: 'absolute', left: GAP, top: GAP, height: BAR - GAP * 2, borderRadius: BAR / 2 - GAP, overflow: 'hidden', pointerEvents: 'none' },
  row: { flexDirection: 'row' },
}));
