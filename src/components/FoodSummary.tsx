import { useMemo } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { number } from '@/lib/format';
import { calorieState, meals, total, type FoodEntry } from '@/lib/nutrition';
import { useStore } from '@/lib/store';
import { apple, applePaint } from '@/models/apple';
import { makeStyles, radius, space, useTheme } from '@/theme';
import { Bar, Count } from './motion';
import { Tile } from './Tile';
import { Card, T } from './ui';

const NONE: FoodEntry[] = [];
const macros = [['Protein', 'protein'], ['Carbs', 'carbs'], ['Fat', 'fat']] as const;
/** The colours of the bar below it, bright enough for the dark tile. */
const juice = { good: '#35C26B', close: '#F5A623', over: '#FF453A' };

/** What was eaten in a day against its goals. `full` adds an apple that fills up with it. */
export function FoodSummary({ day, full = false }: { day: string; full?: boolean }) {
  const { colors, data } = useTheme();
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const entries = useStore((s) => s.food[day] ?? NONE);
  const goals = useStore((s) => s.foodGoals);
  const eaten = useMemo(() => total(entries), [entries]);
  const { level, left, over, percent } = calorieState(eaten.kcal, goals.kcal);
  const biggest = useMemo(() => meals.map((meal) => ({ meal, kcal: total(entries.filter((e) => e.meal === meal)).kcal })).sort((a, b) => b.kcal - a.kcal)[0], [entries]);
  const protein = Math.round(goals.protein - eaten.protein);
  const share = Math.min(eaten.kcal / goals.kcal, 1);
  const color = juice[level];
  const paint = useMemo(() => applePaint(share, color), [share, color]);
  const eatenOf = (
    <View style={!full && { flex: 1 }}>
      <T variant="small" color={colors.muted}>Eaten of {number(goals.kcal)}</T>
      <T variant="title" numberOfLines={1} color={over ? colors.over : colors.ink}><Count to={eaten.kcal} /><T color={colors.muted}> kcal</T></T>
    </View>
  );
  const variant = full ? 'small' : 'body';
  const textAlign = full ? 'left' : 'right';
  const leftOver = (
    <View style={{ gap: full ? 2 : 0 }}>
      <T variant={over ? 'label' : variant} color={over ? colors.over : colors.muted} style={{ textAlign }}>{over ? `${number(over)} kcal over` : `${number(left)} kcal left`}</T>
      <T variant={variant} color={colors.muted} style={{ textAlign }}>{protein > 0 ? `${number(protein)} g protein left` : 'Protein goal reached'}</T>
    </View>
  );
  return (
    <Card style={{ gap: space.lg }}>
      {full ? (
        <View style={styles.beside}>
          <Tile size={width < 350 ? 104 : 132} model={apple} paint={paint} facing={0.3} tilt={0.26} instead="nutrition" label={`An apple, ${Math.round(share * 100)}% full`} />
          <View style={{ flex: 1, gap: space.sm }}>{eatenOf}{leftOver}</View>
        </View>
      ) : <View style={styles.head}>{eatenOf}{leftOver}</View>}
      <Bar value={eaten.kcal / goals.kcal} color={colors[level]} />
      {over > 0 && (
        <View style={styles.alert} accessibilityRole="alert">
          <Ionicons name="alert-circle" size={24} color={colors.over} />
          <View style={{ flex: 1, gap: 2 }}>
            <T variant="label" color={colors.over}>Calorie goal exceeded</T>
            <T variant="small">{number(over)} kcal more than your {number(goals.kcal)} kcal goal, {percent < 1 ? 'less than 1' : percent}% over. {biggest.meal} was the biggest part, at {number(Math.round(biggest.kcal))} kcal.</T>
          </View>
        </View>
      )}
      <View style={styles.macros}>
        {macros.map(([label, key]) => (
          <View key={key} style={{ flex: 1, gap: space.xs }}>
            <T variant="small" color={colors.muted}>{label}</T>
            <T variant="label" color={key !== 'protein' && Math.round(eaten[key]) > goals[key] ? colors.over : colors.ink}>{Math.round(eaten[key])}<T variant="small" color={colors.muted}>/{goals[key]} g</T></T>
            <Bar value={eaten[key] / goals[key]} color={data[key]} />
          </View>
        ))}
      </View>
    </Card>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  head: { flexDirection: 'row', alignItems: 'flex-end' },
  beside: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  alert: { flexDirection: 'row', gap: space.md, padding: space.lg, borderRadius: radius.md, backgroundColor: colors.overTint },
  macros: { flexDirection: 'row', gap: space.md },
}));
