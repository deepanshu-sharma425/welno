import Svg, { Circle, Line as Rule, Path } from 'react-native-svg';
import { useTheme, type Hue } from '@/theme';

/** A small line chart ending in a dot, for a card in its `hue`. `at` places points in time; without it they are evenly spaced. */
export function Line({ points, hue, at, width = 120, height = 32, goal }: {
  points: number[]; hue?: Hue; at?: number[]; width?: number; height?: number; goal?: number;
}) {
  const { colors, tones, vivid } = useTheme();
  const [line, dot] = hue && vivid ? [tones[hue].card.mark, tones[hue].card.mark] : [colors.muted, colors.accent];
  const all = goal === undefined ? points : [...points, goal];
  const low = Math.min(...all);
  const range = Math.max(...all) - low || 1;
  const times = at ?? points.map((_, i) => i);
  const length = times[times.length - 1] - times[0] || 1;
  const y = (v: number) => height - 6 - ((v - low) / range) * (height - 12);
  const spots = points.map((p, i) => [6 + ((times[i] - times[0]) / length) * (width - 12), y(p)]);
  const last = spots[spots.length - 1];
  return (
    <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
      {goal !== undefined && <Rule x1={0} x2={width} y1={y(goal)} y2={y(goal)} stroke={colors.accent} strokeWidth={2} strokeDasharray="2 6" strokeLinecap="round" />}
      <Path d={`M${spots.map((p) => p.join(' ')).join('L')}`} stroke={line} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" fill="none" />
      <Circle cx={last[0]} cy={last[1]} r={4} fill={dot} />
    </Svg>
  );
}
