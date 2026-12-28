import { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { FoodSummary } from '@/components/FoodSummary';
import { MealRow } from '@/components/MealRow';
import { TabHeader } from '@/components/TabHeader';
import { Toast } from '@/components/Toast';
import { Button, Card, Heading, IconButton, Screen, T, Touch } from '@/components/ui';
import type { IconName } from '@/data/routines';
import { sync } from '@/lib/api';
import { describePortion, number } from '@/lib/format';
import { useNow } from '@/lib/hooks';
import { useMealLog } from '@/lib/log-meal';
import { nameMeal } from '@/lib/meals';
import { entryMacros, mealAt, meals, total, type FoodEntry } from '@/lib/nutrition';
import { saveMeal, useStore } from '@/lib/store';
import { dayKey } from '@/lib/training';
import { makeStyles, radius, space, useTheme, type Hue } from '@/theme';

const NONE: FoodEntry[] = [];
const looks: Record<(typeof meals)[number], [IconName, Hue]> = { Breakfast: ['cafe', 'gold'], Lunch: ['restaurant', 'green'], Dinner: ['moon', 'violet'], Snacks: ['nutrition', 'pink'] };
const shift = (day: string, by: number) => {
  const d = new Date(`${day}T12:00`);
  d.setDate(d.getDate() + by);
  return dayKey(d);
};

export default function FoodScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const params = useLocalSearchParams<{ day?: string }>();
  const now = useNow(60_000);
  const today = dayKey(now);
  // Following a link to another day replaces the day picked here.
  const [picked, setPicked] = useState({ from: params.day, day: params.day });
  if (picked.from !== params.day) setPicked({ from: params.day, day: params.day });
  const day = picked.day && /^\d{4}-\d\d-\d\d$/.test(picked.day) && picked.day <= today ? picked.day : today;
  const go = (by: number) => setPicked({ from: params.day, day: shift(day, by) });
  const entries = useStore((s) => s.food[day] ?? NONE);
  const saved = useStore((s) => s.savedMeals);
  const current = mealAt(new Date(now).getHours());
  const { notice, setNotice, clear, log } = useMealLog(day, current);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
    <Screen hue="green" rising>
      <TabHeader title="Food" />
      <View style={styles.days}>
        <IconButton name="chevron-back" label="Previous day" onPress={() => go(-1)} />
        <T variant="label" accessibilityLiveRegion="polite" style={{ flex: 1, textAlign: 'center' }}>
          {day === today ? 'Today' : new Date(`${day}T12:00`).toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' })}
        </T>
        <IconButton name="chevron-forward" label="Next day" disabled={day === today} onPress={() => go(1)} />
      </View>
      <FoodSummary day={day} full />
      <Button title="What you really burn" icon="flame" hue="orange" onPress={() => router.push('/burn')} />
      <View style={{ gap: space.md }}>
        <Heading title="Saved meals" icon="bookmark" hue="sky">
          <Button title="All meals" bg={colors.surface} style={styles.small} onPress={() => router.push({ pathname: '/food/meals', params: { day, meal: current } })} />
        </Heading>
        {saved.length > 0 && (
          <Card style={{ paddingVertical: space.sm }}>
            {saved.slice(0, 3).map((m, i) => <MealRow key={m.id} meal={m} divider={i > 0} onLog={() => log(m)} />)}
          </Card>
        )}
      </View>
      {meals.map((meal) => {
        const list = entries.filter((e) => e.meal === meal);
        return (
          <View key={meal} style={{ gap: space.md }}>
            <Heading title={meal} icon={looks[meal][0]} hue={looks[meal][1]}>
              {list.length > 0 && <T color={colors.muted}>{number(Math.round(total(list).kcal))} kcal</T>}
              {list.length > 0 && (
                <IconButton name="bookmark-outline" label={`Save ${meal.toLowerCase()} as a meal`} onPress={() => {
                  const name = nameMeal(list);
                  saveMeal(name, list);
                  setNotice({ id: Date.now(), text: `Saved ${name}`, detail: 'Log it in one tap from Saved meals' });
                  void sync();
                }} />
              )}
              <IconButton name="add" label={`Add to ${meal.toLowerCase()}`} onPress={() => router.push({ pathname: '/food/add', params: { day, meal } })} />
            </Heading>
            {list.length > 0 && (
              <Card style={{ paddingVertical: space.xs }}>
                {list.map((e, i) => <Entry key={e.id} entry={e} divider={i > 0}
                  onPress={() => router.push({ pathname: '/food/amount', params: { day, entry: e.id } })} />)}
              </Card>
            )}
          </View>
        );
      })}
      {entries.length === 0 && (
        <Button title="Log food" icon="add" onPress={() => router.push({ pathname: '/food/add', params: { day } })} />
      )}
    </Screen>
    {notice && <Toast key={notice.id} text={notice.text} detail={notice.detail} over={notice.over} onUndo={notice.undo} onDone={clear} />}
    </View>
  );
}

function Entry({ entry, divider, onPress }: { entry: FoodEntry; divider: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const m = entryMacros(entry);
  return (
    <Touch accessibilityRole="button" onPress={onPress} style={[styles.entry, divider && styles.divider]}>
      <View style={{ flex: 1 }}>
        <T variant="label" numberOfLines={2}>{entry.food.name}</T>
        <T variant="small" color={colors.muted}>{describePortion(entry.portion, entry.count)}</T>
        <T variant="small" color={colors.muted}>
          Protein {Math.round(m.protein)} g, carbs {Math.round(m.carbs)} g, fat {Math.round(m.fat)} g
        </T>
      </View>
      <T variant="label">{Math.round(m.kcal)} kcal</T>
    </Touch>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  days: { flexDirection: 'row', alignItems: 'center', padding: space.xs, borderRadius: radius.pill, backgroundColor: colors.surface },
  small: { minHeight: 44, paddingHorizontal: space.lg },
  entry: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  divider: { borderTopWidth: 1, borderTopColor: colors.bg },
}));
