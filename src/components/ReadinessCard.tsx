import { View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { adviceFor, inHours, normalFor, readiness, type BodyDay } from '@/lib/readiness';
import { connectVitals, useVitals } from '@/lib/vitals';
import { heart, heartPaint } from '@/models/heart';
import { makeStyles, radius, space, useTheme } from '@/theme';
import { Rings } from './Rings';
import { Beside, Tile } from './Tile';
import { Button, Card, T } from './ui';

const copy = {
  install: ['Get Health Connect to use your sleep and heart rate here.', 'Get Health Connect'],
  disconnected: ['See how ready you are today, from your sleep and heart rate. You need a watch or an app that saves them to Health Connect.', 'Connect sleep and heart rate'],
  blocked: ['Access is off. In Health Connect, choose Welno and allow all.', 'Open Health Connect'],
  error: ['Couldn’t read your sleep and heart rate.', 'Try again'],
} as const;

const stats: { key: keyof BodyDay; label: string; show: (n: number) => string }[] = [
  { key: 'sleep', label: 'Sleep', show: inHours },
  { key: 'resting', label: 'Resting heart rate', show: (n) => `${n} bpm` },
  { key: 'hrv', label: 'Heart rate variability', show: (n) => `${n} ms` },
];
const levelColor = { Ready: 'good', Normal: 'close', 'Take it easy': 'over' } as const;

/** How ready someone is today, from last night's sleep and their heart. Shows nothing where the phone can't tell. */
export function ReadinessCard({ day }: { day: string }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { status, days } = useVitals();
  if (status === 'unsupported' || status === 'checking') return null;
  if (status !== 'connected') {
    const [text, action] = copy[status];
    return (
      <Card style={{ gap: space.lg }}>
        <Beside hue="pink" model={heart} paint={heartPaint} facing={0.3} tilt={0.12} beat={62} instead="heart" label="">
          <T variant="heading">Readiness</T>
          <T variant="small" color={colors.muted}>{text}</T>
        </Beside>
        <Button title={action} icon="heart" hue="pink" bg={colors.bg} onPress={() => void connectVitals()} />
      </Card>
    );
  }
  const today = days[day] ?? {};
  const result = readiness(days, day);
  const measured = stats.filter(({ key }) => today[key]);
  const usually = normalFor(days, day, 'resting');
  return (
    <Card style={{ gap: space.lg }}>
      {result ? (
        <View style={styles.row}>
          <Rings size={92} stroke={10} track={colors.bg} rings={[{ progress: result.score / 100, color: colors[levelColor[result.level]] }]}>
            <T variant="heading">{result.score}</T>
          </Rings>
          <View style={{ flex: 1 }}>
            <T variant="small" color={colors.muted}>Readiness today</T>
            <T variant="title">{result.level}</T>
            <T color={colors.muted}>{adviceFor[result.level]}</T>
          </View>
        </View>
      ) : (
        <View style={{ gap: space.xs }}>
          <T variant="heading">Readiness</T>
          <T color={colors.muted}>
            {measured.length ? 'A few more days of data and you’ll see how today compares with your normal.' : 'No sleep or heart data for today yet. Open the app of your watch to bring it in.'}
          </T>
        </View>
      )}
      {result?.notes.map((note) => (
        <View key={note} style={styles.note}>
          <Ionicons name="ellipse" size={8} color={colors.muted} style={{ marginTop: 8 }} />
          <T style={{ flex: 1 }}>{note}</T>
        </View>
      ))}
      {today.resting && (
        <View style={styles.heart} accessible accessibilityLabel={`Resting heart rate ${today.resting} bpm${usually === null ? '' : `, usually ${usually}`}`}>
          <Tile hue="pink" size={104} model={heart} paint={heartPaint} facing={0.3} tilt={0.12} beat={today.resting} instead="heart" label="" />
          <View style={{ flex: 1 }}>
            <T variant="title" color={colors.onPanel}>{today.resting}<T color={colors.onPanelMuted}> bpm</T></T>
            <T variant="small" color={colors.onPanelMuted}>Resting heart rate{usually !== null && `, usually ${usually}`}</T>
          </View>
        </View>
      )}
      {measured.some(({ key }) => key !== 'resting') && (
        <View>
          {measured.filter(({ key }) => key !== 'resting').map(({ key, label, show }) => {
            const usual = normalFor(days, day, key);
            return (
              <View key={key} style={styles.stat}>
                <T style={{ flex: 1 }}>{label}</T>
                <View>
                  <T variant="label" style={{ textAlign: 'right' }}>{show(today[key]!)}</T>
                  {usual !== null && <T variant="small" color={colors.muted}>usually {show(usual)}</T>}
                </View>
              </View>
            );
          })}
        </View>
      )}
    </Card>
  );
}

const useStyles = makeStyles(({ colors, tones }) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  heart: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingRight: space.lg, borderRadius: radius.md, backgroundColor: tones.pink.deep },
  note: { flexDirection: 'row', gap: space.md },
  stat: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56, borderTopWidth: 1, borderTopColor: colors.bg },
}));
