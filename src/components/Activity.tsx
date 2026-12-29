import { useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { goals } from '@/data/routines';
import { workoutGoal } from '@/lib/calories';
import { number } from '@/lib/format';
import { useStepTarget } from '@/lib/steps';
import { useStore } from '@/lib/store';
import { beadPaint, beads } from '@/models/beads';
import { makeStyles, space, useTheme } from '@/theme';
import { Model3D } from './Model3D';
import { Count } from './motion';
import { Rings } from './Rings';
import { Stage } from './Stage';
import { Card, T } from './ui';

/** A day's calories, minutes and steps as three rings of beads that light up on the way to their goals. */
export function Activity({ kcal, minutes, steps, counting, isToday }: { kcal: number; minutes: number; steps: number; /** Whether steps can be counted here. */ counting: boolean; isToday: boolean }) {
  const { colors, panelData, tones, raised } = useTheme();
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const goal = workoutGoal(useStore((s) => s.profile.kg));
  const target = useStepTarget();
  const [flat, setFlat] = useState(false);
  const rings = useMemo(() => [
    { progress: kcal / goal, color: panelData.kcal }, { progress: minutes / goals.minutes, color: panelData.minutes }, { progress: steps / target, color: panelData.steps },
  ], [kcal, goal, minutes, steps, target, panelData]);
  const paint = useMemo(() => beadPaint(rings), [rings]);
  const percent = Math.round((kcal / goal) * 100);
  const left = goal - kcal;
  const size = Math.min(width - space.xl * 4, 252);
  return (
    <Card style={styles.panel}>
      <View>
        {flat ? <View style={{ margin: size * 0.05 }}><Rings size={size * 0.9} track={raised} rings={rings} /></View> : (
          <Stage size={size}>
            {() => <Model3D model={beads()} paint={paint} size={size} back={tones.accent.deep} halo={tones.accent.halo} accent={colors.accent} label={`${percent}% of your workout goal`} draggable facing={0} returns rest={12} tilt={0.14} onFail={() => setFlat(true)} />}
          </Stage>
        )}
        <View style={styles.middle}><T variant="title" color={colors.onPanel}><Count to={percent} />%</T></View>
      </View>
      <T variant="heading" color={colors.onPanel} style={{ textAlign: 'center' }}>
        {left <= 0 ? 'Workout goal reached' : isToday ? `${left} kcal to your workout goal` : `${left} kcal short of the goal`}
      </T>
      <View style={styles.legend}>
        <Legend color={panelData.kcal} value={kcal} label="kcal" />
        <Legend color={panelData.minutes} value={minutes} label="minutes" />
        <Legend color={panelData.steps} value={counting || steps ? steps : null} label="steps" />
      </View>
    </Card>
  );
}

function Legend({ color, value, label }: { color: string; value: number | null; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <View style={{ width: 12, height: 12, borderRadius: 6, marginBottom: space.xs, backgroundColor: color }} />
      <T variant="heading" color={colors.onPanel}>{value === null ? '–' : <Count to={value} show={(n) => number(Math.round(n))} />}</T>
      <T variant="small" color={colors.onPanelMuted}>{label}</T>
    </View>
  );
}

const useStyles = makeStyles(({ tones }) => ({
  panel: { backgroundColor: tones.accent.deep, alignItems: 'center', gap: space.lg, paddingTop: space.lg, paddingBottom: space.xl },
  middle: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' },
  legend: { flexDirection: 'row', alignSelf: 'stretch' },
}));
