import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { onOff } from '@/components/choices';
import { useProgram } from '@/components/ProgramCard';
import { Tile } from '@/components/Tile';
import { Button, Card, IconButton, Screen, Segments, T } from '@/components/ui';
import { programs, type Program } from '@/data/programs';
import { minutesFor } from '@/data/routines';
import { sync } from '@/lib/api';
import { duration } from '@/lib/format';
import { complete, remove, tap } from '@/lib/haptics';
import { isLightWeek, planIdOf } from '@/lib/programs';
import { changeProgram, get, leaveProgram, programDay, startProgram, useStore } from '@/lib/store';
import { stairs, stairsPaint } from '@/models/stairs';
import { blend, makeStyles, radius, space, useTheme } from '@/theme';

export default function ProgramScreen() {
  const { colors, tones } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const program = programs.find((p) => p.id === id);
  const at = useProgram();
  const mine = at?.program.id === id;
  if (!program) return <Redirect href="/workouts" />;
  return (
    <Screen hue="violet" bottomInset rising>
      <IconButton name="arrow-back" label="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/workouts'))} />
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md, paddingLeft: space.xl, backgroundColor: tones.violet.deep }}>
        <View style={{ flex: 1, gap: space.xs }}>
          <T variant="title" color={colors.onPanel} style={{ fontSize: 28, lineHeight: 33 }}>{program.title}</T>
          <T color={colors.onPanelMuted}>{program.weeks} weeks, {program.days.length} days a week, {program.level.toLowerCase()}</T>
        </View>
        <Climb weeks={mine ? at.weeks.map((cells) => cells.filter((c) => c.state === 'done' || c.state === 'skipped').length / cells.length) : Array.from({ length: program.weeks }, () => 0)} />
      </Card>
      {mine ? <Following /> : <Offer program={program} replaces={at && at.next ? at.program.title : undefined} />}
    </Screen>
  );
}

/** A step for every week, in the accent as far as they have come. */
function Climb({ weeks }: { weeks: number[] }) {
  const { colors } = useTheme();
  const key = weeks.join();
  const paint = useMemo(() => stairsPaint(key.split(',').map(Number), colors.accent), [key, colors.accent]);
  const done = weeks.filter((w) => w >= 1).length;
  return <Tile hue="violet" size={132} model={() => stairs(weeks.length)} paint={paint} facing={0.45} tilt={0.2} instead="flag" label={`Stairs with a step for each of ${weeks.length} weeks, ${done} done`} />;
}

/** What someone sees before they start it. */
function Offer({ program, replaces }: { program: Program; replaces?: string }) {
  const { colors } = useTheme();
  const [lighter, setLighter] = useState(false);
  const goal = useStore((s) => s.profile.goal);
  return (
    <>
      <T>{program.about}</T>
      <T color={colors.muted}>{program.gear.length ? `You need: ${program.gear.join(', ').toLowerCase()}.` : 'You need nothing but some floor.'}</T>
      <Lighter value={lighter} onChange={setLighter} />
      {replaces && <T color={colors.muted}>This takes the place of {replaces}. Your finished workouts stay.</T>}
      <Button title="Start this programme" icon="flag" onPress={() => {
        startProgram(program.id, lighter);
        complete();
        void sync();
      }} />
      <T variant="heading">The first week</T>
      {program.days.map((d, day) => {
        const { items } = programDay(program, { week: 0, day }, false);
        return (
          <Card key={d.title} style={{ gap: space.xs }}>
            <T variant="label">{d.title}</T>
            <T variant="small" color={colors.muted}>About {minutesFor({ items }, goal)} min</T>
            {items.map((i) => <T key={i.name} color={colors.muted}>{i.sets} × {i.seconds ? duration(i.seconds) : i.reps} {i.name}</T>)}
          </Card>
        );
      })}
    </>
  );
}

const Lighter = ({ value, onChange }: { value: boolean; onChange: (on: boolean) => void }) => {
  const { colors } = useTheme();
  return (
    <View style={{ gap: space.sm }}>
      <T variant="label">Lighter fourth week</T>
      <Segments options={onOff} value={onOff[value ? 0 : 1]} onChange={(v) => onChange(v === 'On')} />
      <T variant="small" color={colors.muted}>Fewer sets with less weight every fourth week. Good if you often feel worn out.</T>
    </View>
  );
};

/** Where they are, and what to do next. */
function Following() {
  const { colors, tones, raised } = useTheme();
  const styles = useStyles();
  const { program, following, weeks, next, done, total } = useProgram()!;
  const [leaving, setLeaving] = useState(false);
  const open = (week: number, day: number) => router.push({ pathname: '/workout/[id]', params: { id: planIdOf(program, day), week: String(week) } });
  return (
    <>
      {next ? (
        <Card style={{ gap: space.lg, backgroundColor: tones.violet.deep }}>
          <View>
            <T color={colors.onPanelMuted}>Next, in week {next.week + 1}</T>
            <T variant="title" color={colors.onPanel}>{program.days[next.day].title}</T>
          </View>
          <Button title="See this workout" icon="play" onPress={() => open(next.week, next.day)} />
          <Button title="Skip this day" bg={raised} color={colors.onPanel} onPress={() => {
            changeProgram({ skipped: [...following.skipped, `${next.week}:${next.day}`] });
            void sync();
          }} />
        </Card>
      ) : (
        <Card style={[{ gap: space.md }, blend(tones.gold.fill, tones.gold.sweep)]}>
          <T variant="heading" color={colors.onFill}>You finished {program.title}</T>
          <T color={colors.onFill}>{done} of {total} workouts done. Start it again with your new weights, or pick another one.</T>
          <Button title="Start it again" bg={colors.onFill} color={colors.onPanel} onPress={() => {
            startProgram(program.id, following.lighter);
            complete();
            void sync();
          }} />
        </Card>
      )}
      <View style={{ gap: space.md }}>
        <T variant="heading">{done} of {total} workouts done</T>
        {weeks.map((cells, week) => (
          <View key={week} style={{ gap: space.xs }}>
            <T variant="small" color={colors.muted}>Week {week + 1}{isLightWeek(program, week, following.lighter) ? ', lighter' : ''}</T>
            <View style={styles.week}>
              {cells.map((c, day) => {
                const now = next?.week === week && next.day === day;
                const label = c.state === 'done' ? 'done' : c.state === 'skipped' ? 'skipped' : now ? 'next' : 'to do';
                return (
                  <Pressable key={day} accessibilityRole="button" accessibilityLabel={`Week ${week + 1}, ${program.days[day].title}, ${label}`}
                    style={[styles.cell, c.state === 'done' && { backgroundColor: colors.accent }, now && { borderColor: colors.ink }]}
                    onPress={() => {
                      tap();
                      if (c.state === 'done') router.push({ pathname: '/history/[id]', params: { id: c.sessionId! } });
                      else if (c.state === 'skipped') changeProgram({ skipped: get().program!.skipped.filter((x) => x !== `${week}:${day}`) });
                      else open(week, day);
                    }}>
                    {c.state === 'done' ? <Ionicons name="checkmark" size={20} color={colors.onFill} />
                      : c.state === 'skipped' ? <Ionicons name="play-skip-forward" size={16} color={colors.muted} />
                      : <T variant="label" color={now ? colors.ink : colors.muted}>{day + 1}</T>}
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
        {following.skipped.length > 0 && <T variant="small" color={colors.muted}>Tap a skipped day to bring it back.</T>}
      </View>
      <Lighter value={following.lighter} onChange={(lighter) => {
        changeProgram({ lighter });
        void sync();
      }} />
      <Button title={leaving ? 'Tap again to stop' : 'Stop this programme'} bg={colors.sunken} onPress={() => {
        remove();
        if (!leaving) return setLeaving(true);
        leaveProgram();
        void sync();
      }} />
    </>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  week: { flexDirection: 'row', gap: space.sm },
  cell: {
    flex: 1, height: 46, borderRadius: radius.sm, borderWidth: 2, borderColor: 'transparent', backgroundColor: colors.surface,
    alignItems: 'center', justifyContent: 'center',
  },
}));
