import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { lit } from '@/models/beads';

/** Dots `from` to `to` of a ring as a single shape, which draws far faster than one element per dot. */
function dotPath(center: number, r: number, dot: number, count: number, from: number, to: number) {
  let d = '';
  for (let k = from; k < to; k++) {
    const angle = (k / count) * 2 * Math.PI - Math.PI / 2;
    const [x, y] = [center + r * Math.cos(angle), center + r * Math.sin(angle)].map((n) => n.toFixed(2));
    const [w, right] = [dot.toFixed(2), (2 * dot).toFixed(2)];
    d += `M${x} ${y}m-${w} 0a${w} ${w} 0 1 0 ${right} 0a${w} ${w} 0 1 0-${right} 0`;
  }
  return d;
}

type Ring = { progress: number; color: string };

/** Concentric progress rings made of dots, outermost first. Progress runs from 0 to 1. */
export function Rings({ rings, size, stroke = 14, gap = 5, track, children }: {
  rings: Ring[]; size: number; stroke?: number; gap?: number; track: string; children?: ReactNode;
}) {
  const c = size / 2;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        {rings.map(({ progress, color }, i) => {
          const r = c - stroke / 2 - i * (stroke + gap);
          const count = Math.floor((2 * Math.PI * r) / (stroke * 0.95));
          const on = lit(progress, count);
          const dots = (from: number, to: number) => dotPath(c, r, stroke * 0.36, count, from, to);
          return [
            <Path key={`${i}t`} d={dots(on, count)} fill={track} />,
            <Path key={`${i}p`} d={dots(0, on)} fill={color} />,
          ];
        })}
      </Svg>
      <View style={styles.center}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
