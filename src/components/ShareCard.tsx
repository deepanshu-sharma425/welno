import type { Ref } from 'react';
import Svg, { Circle, Defs, G, Line, LinearGradient, Rect, Stop, Text } from 'react-native-svg';
import { fonts } from '@/lib/fonts';
import { describePart, number, useWeight } from '@/lib/format';
import { sessionRecords } from '@/lib/records';
import { workoutMinutes, setCount, volumeKg, type Session } from '@/lib/training';
import { useTheme } from '@/theme';

export const [WIDTH, HEIGHT] = [1080, 1350];
const EDGE = 84;
const ROOM = WIDTH - EDGE * 2;
/** Drawn text can't wrap, so long words get smaller. Letters are about this wide for their height. */
const LETTER = 0.56;
const fit = (text: string, size: number, room = ROOM) => Math.min(size, room / (text.length * LETTER));
const cut = (text: string, most: number) => (text.length > most ? `${text.slice(0, most - 1).trimEnd()}…` : text);

/** A finished workout as a picture. */
export function ShareCard({ session, sessions, size, ref }: { session: Session; sessions: Session[]; size: number; ref?: Ref<Svg> }) {
  const { colors, pop, tones } = useTheme();
  const weight = useWeight();
  const records = sessionRecords(session, sessions);
  const volume = volumeKg(session.exercises);
  const minutes = workoutMinutes(session.seconds);
  const stats = [
    [String(minutes), minutes === 1 ? 'minute' : 'minutes'],
    volume ? [weight.show(volume), 'lifted'] : [String(setCount(session.exercises)), 'sets'],
    [number(session.kcal), 'kcal'],
  ];
  const lines = session.exercises.flatMap((e) => {
    const best = e.sets.map((s) => s.parts[0]).sort((a, b) => b.kg - a.kg || b.reps - a.reps || b.seconds - a.seconds)[0];
    return best ? [{ name: e.name, best: describePart(best, weight), record: records.some((r) => r.name === e.name) }] : [];
  });
  const shown = lines.slice(0, 6);
  const date = new Date(session.startedAt).toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <Svg ref={ref} width={size} height={(size * HEIGHT) / WIDTH} viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
      <Defs><LinearGradient id="card" x1="0" y1="0" x2="1" y2="1"><Stop offset="0.15" stopColor={tones.accent.deep} /><Stop offset="0.9" stopColor={tones.violet.deep} /></LinearGradient></Defs>
      <Rect width={WIDTH} height={HEIGHT} fill="url(#card)" />
      <Rect x={EDGE} y={96} width={72} height={12} rx={6} fill={colors.accent} />
      <Text x={EDGE} y={212} {...fonts.bold} fontSize={fit(session.title, 92)} fill="#FFFFFF">{session.title}</Text>
      <Text x={EDGE} y={272} {...fonts.regular} fontSize={36} fill="#A8A8A8">{date}</Text>
      {stats.map(([value, label], i) => (
        <G key={label} x={EDGE + (i * ROOM) / 3} y={0}>
          <Text y={420} {...fonts.bold} fontSize={fit(value, 72, ROOM / 3 - 24)} fill="#FFFFFF">{value}</Text>
          <Text y={468} {...fonts.regular} fontSize={32} fill="#A8A8A8">{label}</Text>
        </G>
      ))}
      <Line x1={EDGE} x2={WIDTH - EDGE} y1={524} y2={524} stroke="#FFFFFF" strokeOpacity={0.18} strokeWidth={2} />
      {shown.map(({ name, best, record }, i) => (
        <G key={name} y={600 + i * 92}>
          {record && <Circle cx={EDGE + 10} cy={-11} r={10} fill={pop.gold} />}
          <Text x={EDGE + (record ? 38 : 0)} {...fonts.semibold} fontSize={36} fill="#FFFFFF">{cut(name, 26)}</Text>
          <Text x={WIDTH - EDGE} textAnchor="end" {...fonts.regular} fontSize={36} fill="#D2D2D2">{cut(best, 20)}</Text>
        </G>
      ))}
      {lines.length > shown.length && <Text x={EDGE} y={600 + shown.length * 92} {...fonts.regular} fontSize={32} fill="#A8A8A8">and {lines.length - shown.length} more</Text>}
      {records.length > 0 && (
        <G>
          <Circle cx={EDGE + 10} cy={1255} r={10} fill={pop.gold} />
          <Text x={EDGE + 38} y={1267} {...fonts.regular} fontSize={34} fill="#D2D2D2">New record</Text>
        </G>
      )}
      <Text x={WIDTH - EDGE} y={1267} textAnchor="end" {...fonts.bold} fontSize={40} fill="#FFFFFF">Welno</Text>
    </Svg>
  );
}
