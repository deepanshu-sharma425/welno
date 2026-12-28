import type { ReactNode } from 'react';
import { View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { Program } from '@/data/programs';
import { categoryFor, categoryIcon, minutesFor, type Routine } from '@/data/routines';
import type { Category, Session } from '@/lib/training';
import { setCount } from '@/lib/training';
import { makeStyles, radius, space, useTheme } from '@/theme';
import { IconTile, T, Touch } from './ui';

export const categoryColor = { Strength: 'light', Cardio: 'accent', Mobility: 'mid' } as const;

export function LinkRow({ category, title, detail, trailing, onPress }: {
  category: Category; title: string; detail: string; trailing?: ReactNode; onPress: () => void;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Touch style={styles.row} onPress={onPress}>
      <IconTile name={categoryIcon[category]} bg={colors[categoryColor[category]]} color={colors.onFill} />
      <View style={{ flex: 1 }}>
        <T variant="label" numberOfLines={2}>{title}</T>
        <T variant="small" color={colors.muted}>{detail}</T>
      </View>
      {trailing}
      <Ionicons name="chevron-forward" size={20} color={colors.muted} />
    </Touch>
  );
}

export const RoutineRow = ({ routine }: { routine: Routine }) => (
  <LinkRow
    category={categoryFor(routine)}
    title={routine.title}
    detail={`${minutesFor(routine)} min, ${routine.items.length} exercise${routine.items.length === 1 ? '' : 's'}`}
    onPress={() => router.push(`/workout/${routine.id}`)}
  />
);

export const ProgramRow = ({ program: p }: { program: Program }) => (
  <LinkRow category="Strength" title={p.title} detail={`${p.weeks} weeks, ${p.days.length} days a week, ${p.level.toLowerCase()}`}
    onPress={() => router.push({ pathname: '/program/[id]', params: { id: p.id } })} />
);

export function SessionRow({ session }: { session: Session }) {
  const day = new Date(session.startedAt).toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' });
  const sets = setCount(session.exercises);
  return (
    <LinkRow category={session.category} title={session.title}
      detail={`${day}, ${Math.max(1, Math.round(session.seconds / 60))} min, ${sets} ${sets === 1 ? 'set' : 'sets'}`}
      trailing={<T variant="label">{session.kcal} kcal</T>} onPress={() => router.push(`/history/${session.id}`)} />
  );
}

const useStyles = makeStyles(({ colors }) => ({
  row: {
    flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md,
    backgroundColor: colors.surface, borderRadius: radius.lg,
  },
}));
