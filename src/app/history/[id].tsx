import { isCoachNote } from '@/lib/validation';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, useWindowDimensions, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Confetti } from '@/components/Confetti';
import { HeatReplay } from '@/components/HeatBody';
import { MuscleRatings } from '@/components/RateMuscle';
import { Rings } from '@/components/Rings';
import { Tile } from '@/components/Tile';
import { WinRow } from '@/components/Trophies';
import { Button, Card, IconButton, Screen, T } from '@/components/ui';
import { fetchNote } from '@/lib/api';
import { describeNext, describePart, describeSet, number, useWeight } from '@/lib/format';
import { buildUp, success } from '@/lib/haptics';
import { recordText, sessionRecords } from '@/lib/records';
import { useStore } from '@/lib/store';
import { workoutMinutes, averageKg, heatFrames, previousOf, setCount, volumeKg, type Session } from '@/lib/training';
import { wonIn } from '@/lib/trophies';
import { useTrophies } from '@/lib/use-trophies';
import { assess, type Assessment } from '@/ml/coach';
import { medal, medalPaint, metals } from '@/models/medal';
import { blend, makeStyles, space, useTheme } from '@/theme';

const verdictColor = { Good: 'onPanel', Fair: 'mid', 'Needs work': 'accent' } as const;

/** How long the medal takes to gather itself, in milliseconds. */
const MEDAL = 1600;

export default function HistoryScreen() {
  const { id, finished } = useLocalSearchParams<{ id: string; /** Set when it was finished a moment ago. */ finished?: string }>();
  const sessions = useStore((s) => s.sessions);
  const session = sessions.find((s) => s.id === id);
  // Leads up to the medal, which has gathered by then.
  useEffect(() => {
    if (!finished) return;
    const start = setTimeout(success, MEDAL);
    const stop = buildUp(MEDAL);
    return () => {
      clearTimeout(start);
      stop();
    };
  }, [finished]);
  if (!session) return <Redirect href="/workouts" />;
  return (
    <>
      <Result session={session} sessions={sessions} />
      {finished && <Confetti />}
    </>
  );
}

function Result({ session, sessions }: { session: Session; sessions: Session[] }) {
  const { colors, raised, tones, vivid } = useTheme();
  const { width } = useWindowDimensions();
  const styles = useStyles();
  const weight = useWeight();
  const result = useMemo(() => assess(session, sessions), [session, sessions]);
  const frames = useMemo(() => heatFrames(session.exercises), [session]);
  const previous = useMemo(() => previousOf(session, sessions), [session, sessions]);
  const paint = useMemo(() => medalPaint(result.score, metals[result.verdict], colors.accent), [result, colors.accent]);

  // The metal of the medal.
  const said = vivid ? metals[result.verdict] : colors[verdictColor[result.verdict]];
  const records = useMemo(() => sessionRecords(session, sessions), [session, sessions]);
  const won = wonIn(useTrophies(), session);
  const writeNote = () => router.push({ pathname: '/note', params: { session: session.id } });

  return (
    <Screen hue="violet" bottomInset rising>
      <View style={styles.row}>
        <IconButton name="arrow-back" label="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/workouts'))} />
        <View style={{ flex: 1 }}>
          <T variant="heading" numberOfLines={1}>{session.title}</T>
          <T variant="small" color={colors.muted}>
            {new Date(session.startedAt).toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' })}
          </T>
        </View>
        <IconButton name="share-social" label="Share this workout" onPress={() => router.push({ pathname: '/share', params: { id: session.id } })} />
      </View>

      <Card style={styles.verdict}>
        <Tile hue="violet" size={Math.min(width * 0.4, 164)} model={() => medal(result.score)} paint={paint} facing={0} tilt={0.1} label={`A medal with your score, ${result.score} of 100`} instead={(
          <Rings size={112} stroke={12} track={raised} rings={[{ progress: result.score / 100, color: said }]}>
            <T variant="title" color={colors.onPanel}>{result.score}</T>
          </Rings>
        )} />
        <View style={{ flex: 1 }}>
          <T variant="title" color={said}>{result.verdict}</T>
          <T color={colors.onPanelMuted}>
            For your goal: {result.goal.toLowerCase()}
          </T>
          <T color={colors.onPanelMuted}>
            {session.kcal} kcal in {workoutMinutes(session.seconds)} min
          </T>
        </View>
      </Card>

      {session.note ? (
        <Card style={{ gap: space.md }}>
          <T variant="heading">Your note</T>
          <T>{session.note}</T>
          <Button title="Change note" bg={colors.bg} onPress={writeNote} />
        </Card>
      ) : <Button title="Add a note" icon="create" bg={colors.surface} onPress={writeNote} />}

      {records.length > 0 && (
        <Card style={[{ gap: space.sm }, blend(tones.gold.fill, tones.gold.sweep)]}>
          <View style={styles.row}>
            <Ionicons name="trophy" size={22} color={colors.onFill} />
            <T variant="heading" color={colors.onFill}>{records.length === 1 ? 'New record' : `${records.length} new records`}</T>
          </View>
          <T color={colors.onFill}>You’re going great. Keep it up.</T>
          {records.map((r) => <T key={r.name} color={colors.onFill}>{r.name}: {describePart(r.part, weight)}, {recordText[r.kind]}</T>)}
        </Card>
      )}

      {won.length > 0 && (
        <View style={{ gap: space.md }}>
          <T variant="heading">{won.length === 1 ? 'Trophy won' : 'Trophies won'}</T>
          <View style={{ gap: space.sm }}>{won.map((w) => <WinRow key={w.kind} win={w} />)}</View>
        </View>
      )}

      <Findings title="What to improve" icon="arrow-up-circle" color={colors.accent} items={result.improvements}
        empty="Nothing stands out. Repeat this and build up slowly." />
      {result.strengths.length > 0 && <Findings title="What went well" icon="checkmark-circle" color={tones.green.ink} items={result.strengths} />}

      <NextTime session={session} />
      <MuscleRatings session={session} />
      <CoachNote key={session.id} session={session} result={result} />
      <Button title="Ask the coach" icon="chatbubble-ellipses" hue="sky" onPress={() => router.push({ pathname: '/coach', params: { ask: `How was my last ${session.title} workout?` } })} />
      <Compare session={session} previous={previous} />
      <Card><HeatReplay frames={frames} /></Card>

      <Card style={{ gap: space.lg }}>
        {session.exercises.map((e) => (
          <View key={e.name} style={{ gap: 2 }}>
            <T variant="label">{e.name}</T>
            {e.sets.length === 0 && <T variant="small" color={colors.muted}>Skipped</T>}
            {e.sets.map((s, i) => <T key={i} variant="small" color={colors.muted}>{i + 1}. {describeSet(s, weight)}</T>)}
          </View>
        ))}
      </Card>
    </Screen>
  );
}

function Findings({ title, icon, color, items, empty }: {
  title: string; icon: 'arrow-up-circle' | 'checkmark-circle'; color: string; items: string[]; empty?: string;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={{ gap: space.md }}>
      <T variant="heading">{title}</T>
      {items.length === 0 && <T color={colors.muted}>{empty}</T>}
      {items.map((text) => (
        <View key={text} style={styles.finding}>
          <Ionicons name={icon} size={22} color={color} />
          <T style={{ flex: 1 }}>{text}</T>
        </View>
      ))}
    </View>
  );
}

function CoachNote({ session, result }: { session: Session; result: Assessment }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const note = useStore((s) => s.notes[session.id]);
  const [status, setStatus] = useState<'idle' | 'loading' | 'failed'>('idle');
  const request = () => {
    setStatus('loading');
    void fetchNote(session, result).catch(() => setStatus('failed'));
  };

  return (
    <Card style={{ gap: space.md }}>
      <T variant="heading">Coach’s note</T>
      {isCoachNote(note) ? (
        <>
          <T>{note.summary}</T>
          {note.next.map((text) => (
            <View key={text} style={styles.finding}>
              <Ionicons name="arrow-forward" size={20} color={colors.muted} />
              <T style={{ flex: 1 }}>{text}</T>
            </View>
          ))}
        </>
      ) : status === 'idle' ? (
        <>
          <T color={colors.muted}>For an AI note, Welno sends this workout, your score, goal and the previous workout from this plan to Groq. Your name and email stay out of the request. AI can make mistakes.</T>
          <Button title="Send to Groq for a note" onPress={request} />
        </>
      ) : status === 'failed' ? (
        <>
          <T color={colors.muted}>Couldn’t reach the coach. Your score and workout are saved.</T>
          <Button title="Try again" bg={colors.bg} onPress={request} />
        </>
      ) : (
        <View style={styles.finding}>
          <ActivityIndicator color={colors.ink} />
          <T color={colors.muted}>Reading your workout</T>
        </View>
      )}
    </Card>
  );
}

/** Where every planned set reached its target, so the next session should ask for a little more. */
function NextTime({ session }: { session: Session }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const weight = useWeight();
  const ready = session.exercises.flatMap((e) => {
    const text = describeNext(e, weight);
    return text ? [{ name: e.name, text }] : [];
  });
  if (!ready.length) return null;
  return (
    <Card style={{ gap: space.md }}>
      <View>
        <T variant="heading">Next time</T>
        <T variant="small" color={colors.muted}>You finished every set of these at the full target.</T>
      </View>
      {ready.map((r) => (
        <View key={r.name} style={styles.finding}>
          <Ionicons name="trending-up" size={22} color={colors.accent} />
          <View style={{ flex: 1 }}>
            <T variant="label">{r.text}</T>
            <T variant="small" color={colors.muted}>{r.name}</T>
          </View>
        </View>
      ))}
    </Card>
  );
}

/** Effort times average weight. Work without weights compares effort alone. */
function intensity(s: Session, useKg: boolean) {
  return s.effort * (useKg ? averageKg(s.exercises) : 1);
}

function Compare({ session, previous }: { session: Session; previous?: Session }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const weight = useWeight();
  if (!previous) {
    return (
      <Card style={{ gap: space.xs }}>
        <T variant="heading">Compared with last time</T>
        <T color={colors.muted}>Do this workout again to see how its intensity changes.</T>
      </Card>
    );
  }
  const weighted = averageKg(session.exercises) > 0 && averageKg(previous.exercises) > 0;
  const before = intensity(previous, weighted);
  const light = session.exercises.some((e) => e.target.easy);
  const change = before ? Math.round((intensity(session, weighted) / before - 1) * 100) : 0;
  const rows: [string, (s: Session) => number, (n: number) => string][] = [
    ['Effort', (s) => s.effort, (n) => `${n}/10`],
    ...(weighted ? [
      ['Average weight', (s: Session) => averageKg(s.exercises), weight.show] as [string, (s: Session) => number, (n: number) => string],
      ['Total lifted', (s: Session) => volumeKg(s.exercises), weight.show] as [string, (s: Session) => number, (n: number) => string],
    ] : []),
    ['Sets', (s) => setCount(s.exercises), (n) => String(n)],
    ['Calories', (s) => s.kcal, (n) => `${number(n)}`],
  ];
  return (
    <Card style={{ gap: space.md }}>
      <T variant="heading">
        {change === 0 ? 'Same intensity as last time' : `${Math.abs(change)}% ${change > 0 ? 'more' : 'less'} intense than last time`}
      </T>
      {light && <T color={colors.muted}>This was a lighter week, so it should feel easier.</T>}
      <View style={styles.row}>
        <T variant="small" color={colors.muted} style={{ flex: 1.3 }}> </T>
        <T variant="small" color={colors.muted} style={styles.cell}>Last time</T>
        <T variant="small" color={colors.muted} style={styles.cell}>This time</T>
      </View>
      {rows.map(([label, value, show]) => (
        <View key={label} style={styles.row}>
          <T variant="small" color={colors.muted} style={{ flex: 1.3 }}>{label}</T>
          <T variant="small" style={styles.cell}>{show(value(previous))}</T>
          <T variant="label" style={styles.cell}>{show(value(session))}</T>
        </View>
      ))}
    </Card>
  );
}

const useStyles = makeStyles(({ colors, tones }) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  verdict: { flexDirection: 'row', alignItems: 'center', gap: space.lg, padding: space.md, backgroundColor: tones.violet.deep },
  finding: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  cell: { flex: 1, textAlign: 'right' },
}));
