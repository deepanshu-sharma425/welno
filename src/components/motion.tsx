import { Children, isValidElement, useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';
import { light } from '@/lib/device';
import { number } from '@/lib/format';
import { radius, space, useTheme } from '@/theme';
import { useSeen } from './Stage';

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

/** When something opened. What turns up in it later doesn't wait for its turn, or doesn't move at all. */
export const useOpened = () => useState(() => Date.now())[0];
const JUST = 400;

/** The blocks of a page, which come up into place one after the other when it opens. */
export function Rising({ children }: { children: ReactNode }) {
  const opened = useOpened();
  return Children.toArray(children).map((child, i) => <Rise key={isValidElement(child) ? child.key : i} at={i} opened={opened}>{child}</Rise>);
}

function Rise({ at, opened, children }: { at: number; opened: number; children: ReactNode }) {
  const still = useReducedMotion();
  // What turns up later, such as when another day is picked, doesn't wait for the blocks above it.
  const [delay] = useState(() => (Date.now() - opened < JUST ? Math.min(at, 7) * 45 : 0));
  /** Some blocks have nothing to show. They shouldn't leave a gap between the others. */
  const [empty, setEmpty] = useState(false);
  return (
    <Animated.View onLayout={(e) => setEmpty(e.nativeEvent.layout.height === 0)}
      style={[{ gap: space.xl }, empty && gone, !still && { animationName: rise, animationDuration: 480, animationDelay: delay, animationTimingFunction: settle, animationFillMode: 'backwards' }]}>
      {children}
    </Animated.View>
  );
}
const gone = { position: 'absolute', left: 0, right: 0 } as const;

/** A row of a long list. Those that are there when it opens come up one after the other. Those scrolled to later are just there. */
export function RiseRow({ at, opened, children }: { at: number; opened: number; children: ReactNode }) {
  const still = useReducedMotion();
  const [moves] = useState(() => Date.now() - opened < JUST);
  return moves && !still ? (
    <Animated.View style={{ animationName: rise, animationDuration: 420, animationDelay: 90 + Math.min(at, 10) * 35, animationTimingFunction: settle, animationFillMode: 'backwards' }}>{children}</Animated.View>
  ) : children;
}

const pop = { from: { opacity: 0, transform: [{ scale: 0.4 }] }, '55%': { opacity: 1, transform: [{ scale: 1.18 }] }, to: { opacity: 1, transform: [{ scale: 1 }] } };
/** Something small that has just been earned or ticked off. */
export function Pop({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const still = useReducedMotion();
  return <Animated.View style={[style, !still && { animationName: pop, animationDuration: 380, animationTimingFunction: 'ease-out' }]}>{children}</Animated.View>;
}

const [curtain, against] = [{ from: { transform: [{ translateX: '-100%' as const }] } }, { from: { transform: [{ translateX: '100%' as const }] } }];
const draw = { animationDuration: 900, animationTimingFunction: cubicBezier(0.45, 0, 0.2, 1), animationFillMode: 'backwards' as const };
/** Shows something wide from left to right once it's in view, such as the line of a chart. A window slides over it while it stays where it is. */
export function Draw({ width, height, children }: { width: number; height: number; children: ReactNode }) {
  const still = useReducedMotion();
  const [at, seen] = useSeen();
  const box = { position: 'absolute', left: 0, top: 0, width, height } as const;
  const moves = { ...draw, animationPlayState: seen ? 'running' as const : 'paused' as const };
  return (
    <View ref={at} collapsable={false} style={[box, { pointerEvents: 'none' }]}>
      <Animated.View style={[box, { overflow: 'hidden' }, !still && { ...moves, animationName: curtain }]}>
        <Animated.View style={[box, !still && { ...moves, animationName: against }]}>{children}</Animated.View>
      </Animated.View>
    </View>
  );
}

const beat = { '0%': { transform: [{ scale: 1 }] }, '14%': { transform: [{ scale: 1.075 }] }, '28%': { transform: [{ scale: 1 }] }, '42%': { transform: [{ scale: 1.045 }] }, '64%': { transform: [{ scale: 1 }] } };
/** Beats like a heart, so many times a minute. It rests after a while, to save the battery. */
export function Beat({ perMinute, children }: { perMinute: number; children: ReactNode }) {
  const still = useReducedMotion();
  return <Animated.View style={!still && { animationName: beat, animationDuration: 60_000 / perMinute, animationIterationCount: Math.round(perMinute / 3), animationTimingFunction: 'ease-in-out' }}>{children}</Animated.View>;
}

/** Slides up into view, for something that turns up over a page. It goes back down once it's `leaving`, which takes LEAVE. */
export function SlideIn({ style, leaving = false, children }: { style: StyleProp<ViewStyle>; leaving?: boolean; children: ReactNode }) {
  const still = useReducedMotion();
  return (
    <Animated.View accessibilityLiveRegion="polite"
      style={[style, !still && { animationName: leaving ? leave : arrive, animationDuration: leaving ? LEAVE : 320, animationTimingFunction: settle, animationFillMode: leaving ? 'forwards' : 'backwards' }]}>
      {children}
    </Animated.View>
  );
}
const arrive = { from: { opacity: 0, transform: [{ translateY: 48 }, { scale: 0.96 }] }, to: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] } };
const leave = { from: arrive.to, to: arrive.from };
export const LEAVE = 260;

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
      <Animated.View style={[{ height, borderRadius: radius.pill, backgroundColor: color, transform: at(value), /** Or a sliver of it would show. */ opacity: value > 0 ? 1 : 0 }, !still && {
        animationName: empty, animationDuration: 700, animationTimingFunction: settle, animationFillMode: 'backwards',
        transitionProperty: ['transform', 'backgroundColor', 'opacity'], transitionDuration: 500, transitionTimingFunction: settle,
      }]} />
    </View>
  );
}

const sprout = { from: { transform: [{ scaleY: 0 }] } };

/** One bar of a chart, which grows up from its foot, a little after the one before it. Give it its value as `key`, and it grows again when that changes. */
export function Column({ at, waits = false, style }: { at: number; /** Until the chart is in view. */ waits?: boolean; style: ViewStyle }) {
  const still = useReducedMotion();
  return (
    <Animated.View style={[{ transform: [{ scaleY: 1 }], transformOrigin: 'bottom' }, style, !still && {
      animationName: sprout, animationDuration: 520, animationDelay: at * 35, animationTimingFunction: settle, animationFillMode: 'backwards', animationPlayState: waits ? 'paused' : 'running',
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
