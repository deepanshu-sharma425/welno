import { Children, isValidElement, useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';
import { light } from '@/lib/device';
import { number } from '@/lib/format';
import { radius, space, useTheme } from '@/theme';

// Everything that moves by itself. The phone runs these without the app's help, so they stay smooth while it is busy.
// Whoever has asked their phone for less motion gets the end result straight away.

const settle = cubicBezier(0.2, 0.8, 0.2, 1);
const Springy = Animated.createAnimatedComponent(Pressable);

/** Something to press. It gives way under the finger. */
export function Push({ style, onPressIn, onPressOut, ...rest }: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle> }) {
  const [down, setDown] = useState(false);
  const still = useReducedMotion();
  return (
    <Springy {...rest} style={[still ? null : giving, style, down && (still ? { opacity: 0.75 } : given)]}
      onPressIn={(e) => {
        setDown(true);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        setDown(false);
        onPressOut?.(e);
      }} />
  );
}
const giving = { transform: [{ scale: 1 }], transitionProperty: ['transform' as const, 'opacity' as const], transitionDuration: 140, transitionTimingFunction: settle };
const given = { transform: [{ scale: 0.965 }], opacity: 0.8 };

const rise = { from: { opacity: 0, transform: [{ translateY: 22 }] }, to: { opacity: 1, transform: [{ translateY: 0 }] } };

/** The blocks of a page, which come up into place one after the other when it opens. */
export function Rising({ children }: { children: ReactNode }) {
  const [opened] = useState(() => Date.now());
  return Children.toArray(children).map((child, i) => <Rise key={isValidElement(child) ? child.key : i} at={i} opened={opened}>{child}</Rise>);
}

function Rise({ at, opened, children }: { at: number; opened: number; children: ReactNode }) {
  const still = useReducedMotion();
  // What turns up later, such as when another day is picked, doesn't wait for the blocks above it.
  const [delay] = useState(() => (Date.now() - opened < 400 ? Math.min(at, 7) * 45 : 0));
  return (
    <Animated.View style={[{ gap: space.xl }, !still && { animationName: rise, animationDuration: 480, animationDelay: delay, animationTimingFunction: settle, animationFillMode: 'backwards' }]}>
      {children}
    </Animated.View>
  );
}

/** Slides up into view, for something that turns up over a page. */
export function SlideIn({ style, children }: { style: StyleProp<ViewStyle>; children: ReactNode }) {
  const still = useReducedMotion();
  return (
    <Animated.View accessibilityLiveRegion="polite" style={[style, !still && { animationName: arrive, animationDuration: 320, animationTimingFunction: settle, animationFillMode: 'backwards' }]}>
      {children}
    </Animated.View>
  );
}
const arrive = { from: { opacity: 0, transform: [{ translateY: 48 }, { scale: 0.96 }] }, to: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] } };

/** A number that counts up to its value, for inside a line of text. The app has to do this one itself, so light phones skip it. */
export function Count({ to, show = (n) => number(Math.round(n)) }: { to: number; show?: (n: number) => string }) {
  const still = useReducedMotion() || light;
  const [now, setNow] = useState(still ? to : 0);
  const at = useRef(now);
  useEffect(() => {
    if (still || at.current === to) return;
    const from = at.current;
    let start = 0;
    let id = requestAnimationFrame(function frame(time) {
      start ||= time;
      const t = Math.min((time - start) / 750, 1);
      at.current = t === 1 ? to : from + (to - from) * (1 - (1 - t) ** 3);
      setNow(at.current);
      if (t < 1) id = requestAnimationFrame(frame);
    });
    return () => cancelAnimationFrame(id);
  }, [to, still]);
  return show(still ? to : now);
}

const empty = { from: { transform: [{ translateX: '-100%' as const }] } };

/** A bar that fills to `value`, from 0 to 1. */
export function Bar({ value, color, track, height = 10 }: { value: number; color: string; track?: string; height?: number }) {
  const { colors } = useTheme();
  const still = useReducedMotion();
  // It slides in from the left instead of growing, which keeps its end round and costs the phone less.
  const at = (share: number) => [{ translateX: `${(Math.min(Math.max(share, 0), 1) - 1) * 100}%` as const }];
  return (
    <View style={{ height, borderRadius: radius.pill, backgroundColor: track ?? colors.bg, overflow: 'hidden' }}>
      <Animated.View style={[{ height, borderRadius: radius.pill, backgroundColor: color, transform: at(value) }, !still && {
        animationName: empty, animationDuration: 700, animationTimingFunction: settle, animationFillMode: 'backwards',
        transitionProperty: ['transform', 'backgroundColor'], transitionDuration: 500, transitionTimingFunction: settle,
      }]} />
    </View>
  );
}

const sprout = { from: { transform: [{ scaleY: 0 }] } };

/** One bar of a chart, which grows up from its foot, a little after the one before it. Give it its value as `key`, and it grows again when that changes. */
export function Column({ at, style }: { at: number; style: ViewStyle }) {
  const still = useReducedMotion();
  return (
    <Animated.View style={[{ transform: [{ scaleY: 1 }], transformOrigin: 'bottom' }, style, !still && {
      animationName: sprout, animationDuration: 520, animationDelay: at * 35, animationTimingFunction: settle, animationFillMode: 'backwards',
      transitionProperty: ['opacity', 'backgroundColor'], transitionDuration: 200,
    }]} />
  );
}

/** The mark behind the chosen one in a row of equal parts, which slides from one to the next. Put it first in that row. */
export function Mark({ at, of, gap = 0, inset = 0, color, round = radius.pill }: {
  at: number; of: number; /** Between the parts. */ gap?: number; /** Around all of them. */ inset?: number; color: string; round?: number;
}) {
  const still = useReducedMotion();
  return (
    <View style={{ position: 'absolute', top: inset, bottom: inset, left: inset - gap / 2, right: inset - gap / 2, pointerEvents: 'none' }}>
      <Animated.View style={[{ width: `${100 / of}%`, height: '100%', transform: [{ translateX: `${Math.max(at, 0) * 100}%` }], opacity: at < 0 ? 0 : 1 }, !still && {
        transitionProperty: ['transform', 'opacity'], transitionDuration: 260, transitionTimingFunction: settle,
      }]}>
        <View style={{ flex: 1, marginHorizontal: gap / 2, borderRadius: round, backgroundColor: color }} />
      </Animated.View>
    </View>
  );
}
