import { memo, useMemo, useState } from 'react';
import { Keyboard, Pressable, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { syncSoon } from '@/lib/api';
import { describePart, describeSet, duration, MANY_LEFT, shortDate, useWeight } from '@/lib/format';
import { celebrate, complete, remove, success, tap } from '@/lib/haptics';
import { activeKcal, hasIncline, hasPace, speedOf } from '@/lib/calories';
import { isPair } from '@/lib/moves';
import { nextStep, spent, suggestPart, withTime } from '@/lib/progression';
import { bestsIn, lastTime, recordsBySet, type SetRecord } from '@/lib/records';
import { findExercise } from '@/data/routines';
import { logDrop, logSet, removeExercise, setRepsLeft, setWarm, toggleLink, undoSet, useStore } from '@/lib/store';
import { warmUps } from '@/lib/warmup';
import { nextDrop, type ExerciseLog, type Muscle, type Part, type Target } from '@/lib/training';
import { makeStyles, radius, space, useTheme } from '@/theme';
import { ExercisePhoto } from './ExercisePhoto';
import { Pop } from './motion';
import { Plates } from './Plates';
import { SorePrompt } from './RateMuscle';
import { Button, Chip, IconButton, Stepper, T, Tool, Touch } from './ui';
import { WeightStepper } from './WeightStepper';

const same = (a: Part, b: Part) => a.reps === b.reps && a.kg === b.kg && a.seconds === b.seconds && a.km === b.km && a.incline === b.incline;

export const ExerciseCard = memo(function ExerciseCard({ exercise, open, cold, partners, last: isLast, sore, onToggle, onRecord }: {
  exercise: ExerciseLog; open: boolean; /** Nothing has warmed its muscle up yet. */ cold: boolean;
  /** The others in its superset. */ partners: string; /** Nothing comes after it to make a superset with. */ last: boolean; /** The muscle to ask about soreness, if this is the place to. */ sore?: Muscle; onToggle: (name: string) => void; onRecord: (record: SetRecord & { name: string }) => void;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { name, sets, target } = exercise;
  const weight = useWeight();
  const sessions = useStore((s) => s.sessions);
  const last = useMemo(() => lastTime(name, sessions), [name, sessions]);
  const bests = useMemo(() => bestsIn(name, sessions), [name, sessions]);
  const records = useMemo(() => recordsBySet(sets, bests), [sets, bests]);
  // In these weeks the plan asks for something else than last time, so repeating that would be wrong.
  const differs = target.easy || (target.wave && last !== null && last.log.target.reps !== target.reps);
  const suggestion = (i: number) => suggestPart(i, target, last?.log ?? null, (kg) => weight.step(kg, 1));

  const [part, setPart] = useState(() => suggestion(sets.length));
  /** The full-weight values to return to after a drop. */
  const [dropFrom, setDropFrom] = useState<Part | null>(null);
  /** The weight before it was being typed. The warm-up sets and the plates wait for the new one, or they would come and go with every digit. */
  const [typedFrom, setTypedFrom] = useState<number | null>(null);
  const [bad, setBad] = useState(false);
  const timed = target.seconds > 0;
  const allDone = sets.length >= target.sets;
  const note = useStore((s) => s.exerciseNotes[name]);
  const asksLeft = useStore((s) => s.look.repsLeft) && !timed && exercise.kind === 'reps';
  const secondStep = part.seconds >= 300 ? 60 : 15;

  const add = (parts: Part[]) => {
    Keyboard.dismiss();
    const record = logSet(name, parts);
    if (record) {
      celebrate();
      onRecord({ name, ...record });
    } else if (sets.length + 1 === target.sets) complete();
    else success();
    syncSoon();
  };
  const log = () => {
    if (dropFrom) {
      Keyboard.dismiss();
      success();
      logDrop(name, part);
      setPart(dropFrom);
      setDropFrom(null);
      syncSoon();
      return;
    }
    add([part]);
    // Follow the suggestions until someone picks their own numbers, then keep those.
    if (same(part, suggestion(sets.length))) setPart(suggestion(sets.length + 1));
  };
  const startDrop = () => {
    const before = sets.at(-1)?.parts.at(-1);
    if (!before) return;
    Keyboard.dismiss();
    setDropFrom(part);
    setPart(nextDrop(before, weight.round, (kg) => weight.step(kg, -1)));
  };
  const cancelDrop = () => {
    Keyboard.dismiss();
    if (dropFrom) setPart(dropFrom);
    setDropFrom(null);
  };

  return (
    <View style={styles.card}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} style={styles.head}
        onPress={() => {
          tap();
          onToggle(name);
        }}>
        <ExercisePhoto name={name} done={allDone} />
        <View style={{ flex: 1 }}>
          <T variant="label" color={colors.onPanel}>{name}</T>
          <T variant="small" color={colors.onPanelMuted}>{sets.length} of {target.sets} {target.sets === 1 ? 'set' : 'sets'}{partners && `, superset with ${partners}`}</T>
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={colors.onPanelMuted} />
      </Pressable>

      {open && (
        <View style={styles.body}>
          {sore && <SorePrompt muscle={sore} />}
          <View style={styles.actions}>
            <Tool dark icon="help-circle-outline" label="How to" onPress={() => router.push({ pathname: '/exercise', params: { name } })} />
            <Tool dark icon="create-outline" label="Note" onPress={() => router.push({ pathname: '/note', params: { exercise: name } })} />
            <Tool dark icon="swap-horizontal" label="Swap" onPress={() => router.push({ pathname: '/swap', params: { name } })} />
            <Tool dark icon="link" label="Superset" on={target.link} disabled={isLast && !target.link} onPress={() => toggleLink(name)} />
          </View>
          {note && (
            <Touch accessibilityLabel={`Your note: ${note}. Change it`} onPress={() => router.push({ pathname: '/note', params: { exercise: name } })}>
              <T color={colors.onPanel}>{note}</T>
            </Touch>
          )}
          {cold && sets.length === 0 && !timed && <WarmUp exercise={exercise} kg={typedFrom ?? part.kg} />}
          {last && <Advice last={last.log} at={last.at} first={suggestion(0)} target={target} />}
          <View>
            {Array.from({ length: Math.max(target.sets, sets.length) }, (_, i) => {
              const done = sets[i];
              const before = differs ? undefined : last?.log.sets[i];
              const planned = suggestion(i);
              return (
                <View key={i} style={i > 0 && styles.divider}>
                  <View style={styles.set}>
                    <View style={{ width: 22 }}>
                      {done ? <Pop><Ionicons name="checkmark-circle" size={22} color={colors.onPanel} accessibilityLabel={`Set ${i + 1}`} /></Pop> : <T variant="label" color={colors.onPanelMuted}>{i + 1}</T>}
                    </View>
                    <View style={{ flex: 1 }}>
                      {done && <T variant="label" color={colors.onPanel}>{describeSet(done, weight)}</T>}
                      {(before || !done) && (
                        <T variant="small" color={colors.onPanelMuted}>
                          {before ? `Last time ${describeSet(before, weight)}` : `Plan ${describePart(planned, weight)}`}
                        </T>
                      )}
                    </View>
                    {records[i] && <Pop><Ionicons name="trophy" size={20} color={colors.accent} accessibilityLabel="New record" /></Pop>}
                    {i === sets.length - 1 && !dropFrom && (
                      <IconButton name="arrow-undo" label="Undo last set" bg={colors.panel} color={colors.onPanel} onPress={() => {
                        remove();
                        undoSet(name);
                        syncSoon();
                      }} />
                    )}
                    {i === sets.length && !dropFrom && (
                      <Button title={before ? 'Repeat' : 'Done'} bg={colors.panel} color={colors.onPanel} style={styles.repeat}
                        onPress={() => add(before?.parts ?? [planned])} />
                    )}
                  </View>
                  {asksLeft && done && i === sets.length - 1 && !dropFrom && <RepsLeft name={name} value={done.rir} />}
                </View>
              );
            })}
          </View>
          {timed ? (
            <>
              <Stepper dark label="Time" value={duration(part.seconds)} atMin={part.seconds <= 15}
                onStep={(d) => setPart((p) => withTime(p, Math.max(15, p.seconds + d * secondStep)))} />
              {hasPace(exercise) && <Pace exercise={exercise} part={part} onChange={setPart} />}
            </>
          ) : (
            <>
              <WeightStepper dark label={isPair(name) ? 'Weight in each hand' : 'Weight'} kg={part.kg} onChange={(kg) => setPart((p) => ({ ...p, kg }))}
                onBad={setBad} onOpen={(open) => setTypedFrom(open ? part.kg : null)} />
              {findExercise(name)?.equipment === 'Barbell' && <Plates kg={typedFrom ?? part.kg} />}
              <Stepper dark label="Reps" value={String(part.reps)} atMin={part.reps <= 1}
                onStep={(d) => setPart((p) => ({ ...p, reps: Math.max(1, p.reps + d) }))} />
            </>
          )}
          <View style={styles.actions}>
            <Button title={dropFrom ? 'Log drop' : 'Log set'} disabled={bad} onPress={log} bg={dropFrom ? colors.accent : colors.onPanel} color={colors.onFill} style={styles.action} />
            {dropFrom ? (
              <Button title="Cancel" onPress={cancelDrop} bg={colors.panel} color={colors.onPanel} style={styles.action} />
            ) : sets.length === 0 ? (
              <Button title="Remove" onPress={() => removeExercise(name)} bg={colors.panel} color={colors.onPanel} style={styles.action} />
            ) : !timed && (
              <Button title="Drop set" disabled={bad} onPress={startDrop} bg={colors.panel} color={colors.onPanel} style={styles.action} />
            )}
          </View>
        </View>
      )}
    </View>
  );
});

/** How close the last set was to the limit. Tapping the same answer again clears it. */
function RepsLeft({ name, value }: { name: string; value?: number }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.left}>
      <T variant="small" color={colors.onPanelMuted}>Reps you had left</T>
      <View style={styles.actions}>
        {Array.from({ length: MANY_LEFT + 1 }, (_, n) => (
          <Chip key={n} dark fill label={n === MANY_LEFT ? `${n}+` : String(n)} name={n === MANY_LEFT ? `${n} or more reps left` : `${n} ${n === 1 ? 'rep' : 'reps'} left`}
            selected={value === n} onPress={() => {
              setRepsLeft(name, n);
              syncSoon();
            }} />
        ))}
      </View>
    </View>
  );
}

/** Lighter sets to do first. Ticking them off changes nothing else. */
function WarmUp({ exercise: { name, warm = 0 }, kg }: { exercise: ExerciseLog; kg: number }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const weight = useWeight();
  const on = useStore((s) => s.look.warmUps);
  const list = on ? warmUps(kg, findExercise(name)?.equipment ?? '', weight.round) : [];
  if (!list.length) return null;
  return (
    <View style={{ gap: space.sm }}>
      <T variant="small" color={colors.onPanelMuted}>Warm up first</T>
      <View style={[styles.actions, { flexWrap: 'wrap' }]}>
        {list.map((s, i) => (
          <Chip key={i} dark label={`${s.reps} × ${weight.lift(s.kg)}`} selected={i < warm} onPress={() => setWarm(name, warm === i + 1 ? i : i + 1)} />
        ))}
      </View>
    </View>
  );
}

/** Speed and slope for a walk or run. With them, and body weight, the calories no longer depend on a guess at the effort. */
function Pace({ exercise, part, onChange }: { exercise: ExerciseLog; part: Part; onChange: (change: (p: Part) => Part) => void }) {
  const { colors } = useTheme();
  const weight = useWeight();
  const kg = useStore((s) => s.profile.kg);
  const cm = useStore((s) => s.profile.cm);
  const kmh = speedOf(part);
  const incline = part.incline ?? 0;
  const start = /^walking/i.test(exercise.name) ? 5 : 8;
  const kcal = kmh ? activeKcal({ exercises: [{ ...exercise, sets: [{ parts: [part] }] }], seconds: part.seconds, effort: 6 }, { kg, cm }) : 0;
  return (
    <>
      <Stepper dark label="Speed" value={kmh ? weight.speed(kmh) : 'Not set'} atMin={!kmh}
        onStep={(d) => onChange((p) => {
          const next = speedOf(p) ? weight.speedStep(speedOf(p), d) : weight.speedStep(start, 0);
          const { km: _, incline: slope, ...rest } = p;
          // Below a slow stroll means "not set" again.
          return next < 1.5 ? rest : { ...rest, km: (Math.min(next, 25) * p.seconds) / 3600, ...(slope && { incline: slope }) };
        })} />
      {kmh > 0 && hasIncline(exercise.name) && (
        <Stepper dark label="Incline" value={`${incline}%`} atMin={incline <= 0}
          onStep={(d) => onChange((p) => ({ ...p, incline: Math.min(Math.max((p.incline ?? 0) + d, 0), 30) }))} />
      )}
      <T variant="small" color={colors.onPanelMuted}>{kmh ? `${weight.distance(part.km ?? 0)}, about ${kcal} kcal` : 'Set your speed to see the calories.'}</T>
    </>
  );
}

/** What last time means for today, in one line. */
function Advice({ last, at, first, target }: { last: ExerciseLog; at: number; first: Part; target: Target }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const weight = useWeight();
  const step = nextStep(last);
  const top = last.sets[0].parts[0];
  let text = '';
  if (last.kind !== 'reps') text = '';
  else if (target.easy) text = 'This is a lighter week, so keep it easy and leave plenty in the tank.';
  else if (target.wave && target.reps < last.target.reps && first.kg > top.kg) text = `Your plan drops to ${target.reps} reps, so go up to ${weight.lift(first.kg)}.`;
  else if (top.kg > 0 && first.kg < top.kg) text = `Your plan now has ${target.reps} reps, so start lighter at ${weight.lift(first.kg)}.`;
  else if (step?.kind === 'weight') text = `You hit every rep${step.by > 2.5 ? ' with plenty left' : ''}, so go up to ${weight.lift(first.kg)} today.`;
  else if (step?.kind === 'reps') text = `You hit every rep, so try ${first.reps} today.`;
  else if (step?.kind === 'time') text = `You held every set, so try ${duration(first.seconds)} today.`;
  else if (spent(last) && top.kg > 0) text = `You had nothing left last time, so stay at ${weight.lift(top.kg)}.`;
  else if (top.kg > 0) text = `Stay at ${weight.lift(top.kg)} until ${last.target.sets === 1 ? 'the set reaches' : `all ${last.target.sets} sets reach`} ${last.target.reps} reps.`;
  return (
    <View style={styles.advice}>
      {step && !target.easy && <Ionicons name="trending-up" size={22} color={colors.accent} />}
      <View style={{ flex: 1 }}>
        <T variant="small" color={colors.onPanelMuted}>Last time: {shortDate(at)}</T>
        {text !== '' && <T color={colors.onPanel}>{text}</T>}
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  card: { backgroundColor: colors.panelRaised, borderRadius: radius.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, minHeight: 64 },
  body: { paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.md },
  advice: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  set: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 58, paddingVertical: space.xs },
  divider: { borderTopWidth: 1, borderTopColor: colors.panel },
  left: { gap: space.sm, paddingBottom: space.md },
  repeat: { minHeight: 46, paddingHorizontal: space.lg },
  actions: { flexDirection: 'row', gap: space.sm },
  action: { flex: 1, minHeight: 48, paddingHorizontal: space.sm },
}));
