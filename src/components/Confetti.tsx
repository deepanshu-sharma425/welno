import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';
import { light } from '@/lib/device';
import { useTheme } from '@/theme';

const PIECES = light ? 26 : 54;
const LASTS = 2600;
/** Shot up fast, then slowed down by the air. After that it flutters down. */
const shot = cubicBezier(0.08, 0.7, 0.3, 1);
const fall = cubicBezier(0.45, 0, 0.75, 0.6);
/** From 0 to 1, without a pattern to see, but the same every time. */
const any = (i: number, k: number) => {
  const n = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

/** Confetti from both sides of the page, for something to be proud of. It cleans up after itself. */
export function Confetti() {
  const { colors, pop, vivid } = useTheme();
  const { width, height } = useWindowDimensions();
  const still = useReducedMotion();
  const [over, setOver] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setOver(true), LASTS + 400);
    return () => clearTimeout(id);
  }, []);
  if (still || over) return null;
  const tints = vivid ? [colors.accent, pop.gold, pop.pink, pop.sky, pop.green, pop.violet, pop.orange] : [colors.accent, '#F2BE4A', colors.mid, colors.accent, colors.light];
  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, { overflow: 'hidden', pointerEvents: 'none' }]}>
      {Array.from({ length: PIECES }, (_, i) => {
        const side = i % 2 ? 1 : -1;
        const x = (part: number) => width / 2 + side * (width / 2) * part;
        const [across, up, twist] = [1 - any(i, 1) * 1.15, height * (0.06 + 0.5 * any(i, 2)), 300 + 500 * any(i, 3)];
        const at = (left: number, top: number, turned: number) => [{ translateX: left }, { translateY: top }, { rotateZ: `${side * turned * 0.4}deg` as const }, { rotateX: `${turned}deg` as const }];
        const wide = 6 + 5 * any(i, 4);
        return (
          <Animated.View key={i} style={{
            position: 'absolute', left: 0, top: 0, width: wide, height: i % 3 ? wide * 1.7 : wide, borderRadius: i % 3 ? 2 : wide, backgroundColor: tints[i % tints.length], opacity: 0,
            animationName: {
              from: { opacity: 1, transform: at(x(1.06), height * 0.72, 0), animationTimingFunction: shot },
              '42%': { opacity: 1, transform: at(x(across), up, twist), animationTimingFunction: fall },
              '85%': { opacity: 1 },
              to: { opacity: 0, transform: at(x(across - 0.12 + 0.24 * any(i, 5)), up + height * 0.62, twist * 2.1) },
            },
            animationDuration: LASTS - 500 * any(i, 6), animationDelay: 160 * any(i, 7),
          }} />
        );
      })}
    </View>
  );
}
