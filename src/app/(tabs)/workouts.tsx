import { useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import { router } from 'expo-router';
import { Dumbbell } from '@/components/Dumbbell';
import { MetalText } from '@/components/MetalText';
import { RiseRow, Rising, useOpened } from '@/components/motion';
import { ProgramCard } from '@/components/ProgramCard';
import { ProgramRow, RoutineRow, SessionRow } from '@/components/rows';
import { MonthScene } from '@/components/Scenes';
import { TabHeader } from '@/components/TabHeader';
import { Button, Card, Page, Screen, Segments, T } from '@/components/ui';
import { programs } from '@/data/programs';
import { builtIn } from '@/data/routines';
import { light } from '@/lib/device';
import { useBarSpace, useNow, useSides } from '@/lib/hooks';
import { begin } from '@/lib/haptics';
import { editRoutine, startWorkout, useStore } from '@/lib/store';
import { dayKey, type Session } from '@/lib/training';
import { space, useTheme } from '@/theme';

const views = ['Plans', 'History'] as const;
type ViewName = (typeof views)[number];

export default function WorkoutsScreen() {
  const [view, setView] = useState<ViewName>('Plans');
  const header = (
    <>
      <TabHeader title="Workouts" />
      <Segments options={views} value={view} onChange={setView} />
    </>
  );
  if (view === 'History') return <History header={header} />;
  return <Screen hue="violet">{header}<Plans /></Screen>;
}

function Plans() {
  const { colors, tones } = useTheme();
  const active = useStore((s) => s.active);
  const routines = useStore((s) => s.routines);
  const following = useStore((s) => s.program?.id);
  return (
    <Rising>
      <Card style={{ backgroundColor: tones.violet.deep, alignItems: 'center', gap: space.lg, paddingTop: 0, overflow: 'hidden' }}>
        <Dumbbell size={280} back={tones.violet.deep} halo={tones.violet.halo} accent={colors.accent} draggable />
        <View style={{ alignSelf: 'stretch', alignItems: 'center', gap: space.sm }}>
          <T variant="small" color={colors.onPanelMuted}>Workout</T>
          <MetalText>Planner</MetalText>
          <T color={colors.onPanelMuted} style={{ textAlign: 'center' }}>Build a routine you’ll stick to, or start from a ready-made plan.</T>
        </View>
        <Button
          title="Create routine" icon="add" bg={colors.onPanel} color={colors.onFill} style={{ alignSelf: 'stretch' }}
          onPress={() => {
            editRoutine();
            router.push('/routine');
          }}
        />
      </Card>
      <Button
        title={active ? `Resume ${active.title}` : 'Start empty workout'}
        icon="play"
        onPress={() => {
          if (!active) {
            begin();
            startWorkout();
          }
          router.push('/session');
        }}
      />
      <Button title="Build one for me" icon="flash" hue="violet" onPress={() => router.push('/generate')} />
      {routines.length > 0 && (
        <View style={{ gap: space.md }}>
          <T variant="heading">Your routines</T>
          {routines.map((r) => <RoutineRow key={r.id} routine={r} />)}
        </View>
      )}
      <View style={{ gap: space.md }}>
        <T variant="heading">Programmes</T>
        <ProgramCard />
        {programs.filter((p) => p.id !== following).map((p) => <ProgramRow key={p.id} program={p} />)}
      </View>
      <View style={{ gap: space.md }}>
        <T variant="heading">Single workouts</T>
        {builtIn.map((r) => <RoutineRow key={r.id} routine={r} />)}
      </View>
    </Rising>
  );
}

function History({ header }: { header: React.ReactNode }) {
  const { colors } = useTheme();
  const sessions = useStore((s) => s.sessions);
  const opened = useOpened();
  const bar = useBarSpace();
  const sides = useSides();
  return (
    <Page hue="violet">
      <FlatList
        data={sessions}
        keyExtractor={(s) => s.id}
        renderItem={({ item, index }) => <RiseRow at={index} opened={opened}><SessionRow session={item} /></RiseRow>}
        initialNumToRender={8} windowSize={light ? 5 : 9}
        ListHeaderComponent={<View style={{ gap: space.xl, marginBottom: space.sm }}>{header}{sessions.length > 0 && <Month sessions={sessions} />}</View>}
        ListEmptyComponent={<T color={colors.muted}>Workouts you finish show up here with their calories and score.</T>}
        contentContainerStyle={{ paddingHorizontal: sides, paddingTop: space.lg, paddingBottom: bar + space.sm, gap: space.md }}
        showsVerticalScrollIndicator={false}
      />
    </Page>
  );
}

/** This month so far. */
function Month({ sessions }: { sessions: Session[] }) {
  const { colors } = useTheme();
  const now = useNow(60_000);
  const month = dayKey(now).slice(0, 7);
  const { done, trained, minutes } = useMemo(() => {
    const done = sessions.filter((s) => dayKey(s.startedAt).startsWith(month));
    return {
      done: done.length, trained: [...new Set(done.map((s) => Number(dayKey(s.startedAt).slice(8))))].sort((a, b) => a - b),
      minutes: Math.round(done.reduce((sum, s) => sum + s.seconds, 0) / 60),
    };
  }, [sessions, month]);
  return (
    <MonthScene now={now} trained={trained}>
      <View>
        <T color={colors.muted}>{new Date(now).toLocaleDateString('en', { month: 'long' })}</T>
        <T variant="title">{done}</T>
        <T variant="label">{done === 1 ? 'workout' : 'workouts'}</T>
      </View>
      {minutes > 0 && <T color={colors.muted}>{minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`} in all</T>}
    </MonthScene>
  );
}
