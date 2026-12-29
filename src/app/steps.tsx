import { memo, useMemo, useState } from 'react';
import { SectionList, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Count, RiseRow, Rising, useOpened } from '@/components/motion';
import { StepsCard } from '@/components/StepsCard';
import { StepTargetDial } from '@/components/StepTarget';
import { Beside } from '@/components/Tile';
import { Button, Card, IconButton, Page, T } from '@/components/ui';
import { stepsKm, walkingByDay } from '@/lib/calories';
import { light } from '@/lib/device';
import { number, shortDate, useWeight } from '@/lib/format';
import { success } from '@/lib/haptics';
import { useNow, useSides } from '@/lib/hooks';
import { stepMonths } from '@/lib/step-days';
import { useSteps, useStepTarget } from '@/lib/steps';
import { useStore } from '@/lib/store';
import { dayKey } from '@/lib/training';
import { trail, trailPaint } from '@/models/mountain';
import { makeStyles, radius, space, useTheme } from '@/theme';

const monthName = (at: number) => new Date(at).toLocaleDateString('en', { month: 'long', year: 'numeric' });

/** How many steps someone took on each day, newest first. */
export default function StepsScreen() {
  const { colors, panelData } = useTheme();
  const styles = useStyles();
  const opened = useOpened();
  const insets = useSafeAreaInsets();
  const sides = useSides();
  const weight = useWeight();
  const { days } = useSteps();
  const target = useStepTarget();
  const { target: change } = useLocalSearchParams<{ target?: string }>();
  const [editing, setEditing] = useState(change === '1');
  const sessions = useStore((s) => s.sessions);
  const profile = useStore((s) => s.profile);
  const months = useMemo(() => stepMonths(days), [days]);
  const all = useMemo(() => months.flatMap((m) => m.data), [months]);
  const burned = useMemo(() => walkingByDay(days, sessions, profile), [days, sessions, profile]);
  const today = days[dayKey(useNow(60_000))] ?? 0;
  const share = Math.min(today / target, 1);
  const paint = useMemo(() => trailPaint(share, panelData.steps), [share, panelData]);
  const best = all.reduce((a, b) => (b.steps > (a?.steps ?? 0) ? b : a), all[0]);

  return (
    <Page hue="teal">
      <SectionList
        contentContainerStyle={{ paddingHorizontal: sides, paddingTop: space.lg, paddingBottom: insets.bottom + space.xxl }}
        showsVerticalScrollIndicator={false} stickySectionHeadersEnabled={false} initialNumToRender={14} windowSize={light ? 5 : 9}
        sections={months} keyExtractor={(d) => d.day}
        ListHeaderComponent={
          <View style={{ gap: space.xl }}>
            <Rising>
            <View style={styles.header}>
              <IconButton name="arrow-back" label="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/stats'))} />
              <T variant="title">Steps by day</T>
            </View>
            {best && (
              <Card style={{ gap: space.lg }}>
                <Beside hue="teal" model={trail} paint={paint} facing={null} tilt={0.14} instead="footsteps" label={`A mountain, climbed ${Math.round(share * 100)}% of the way`}>
                  <View>
                    <T variant="small" color={colors.muted}>Today</T>
                    <T variant="title"><Count to={today} /></T>
                    <T variant="small" color={colors.muted}>{today >= target ? 'You reached the top' : `${number(target - today)} to the top`}</T>
                  </View>
                  <View>
                    <T variant="small" color={colors.muted}>Daily average</T>
                    <T variant="label">{number(Math.round(all.reduce((n, d) => n + d.steps, 0) / all.length))}</T>
                  </View>
                </Beside>
                <View style={styles.header}>
                  <Fact label={`Best, ${shortDate(best.at)}`} value={number(best.steps)} />
                  <Fact label={`Days with ${number(target)}`} value={`${all.filter((d) => d.steps >= target).length} of ${all.length}`} />
                </View>
              </Card>
            )}
            <Card style={{ gap: space.lg }}>
              {editing ? (
                <>
                  <StepTargetDial />
                  <Button title="Done" bg={colors.bg} onPress={() => {
                    success();
                    setEditing(false);
                  }} />
                </>
              ) : (
                <View style={styles.header}>
                  <Fact label="Daily target" value={`${number(target)} steps`} />
                  <IconButton name="create-outline" label="Change target" bg={colors.bg} onPress={() => setEditing(true)} />
                </View>
              )}
            </Card>
            </Rising>
          </View>
        }
        renderSectionHeader={({ section }) => (
          <View style={styles.month}>
            <T variant="heading" style={{ flex: 1 }}>{monthName(section.at)}</T>
            <T variant="small" color={colors.muted}>Average {number(section.average)}</T>
          </View>
        )}
        renderItem={({ item, index, section }) => (
          <RiseRow at={index + 3} opened={opened}><Row date={shortDate(item.at)} steps={item.steps} share={Math.min(item.steps / target, 1)} top={index === 0} bottom={index === section.data.length - 1}
            detail={`${weight.distance(Math.round(stepsKm(item.steps, profile.cm) * 10) / 10)}, ${number(burned[item.day] ?? 0)} kcal`} /></RiseRow>
        )}
        ListEmptyComponent={<View style={{ marginTop: space.xl }}><StepsCard /></View>}
      />
    </Page>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1 }}>
      <T variant="small" color={colors.muted}>{label}</T>
      <T variant="label" numberOfLines={1}>{value}</T>
    </View>
  );
}

const Row = memo(function Row({ date, steps, share, detail, top, bottom }: { date: string; steps: number; /** How much of the target that is. */ share: number; detail: string; top: boolean; bottom: boolean }) {
  const { colors, data } = useTheme();
  const styles = useStyles();
  return (
    <View accessible accessibilityLabel={`${date}, ${number(steps)} steps, ${detail}`} style={[styles.row, top ? styles.top : styles.divider, bottom && styles.bottom]}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <T variant="label">{date}</T>
          <T variant="small" color={colors.muted}>{detail}</T>
        </View>
        <T variant="heading">{number(steps)}</T>
      </View>
      <View style={styles.track}><View style={[styles.fill, { width: `${share * 100}%`, backgroundColor: data.steps }]} /></View>
    </View>
  );
});

const useStyles = makeStyles(({ colors }) => ({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  month: { flexDirection: 'row', alignItems: 'baseline', gap: space.md, marginTop: space.xl, marginBottom: space.md },
  row: { gap: space.sm, paddingVertical: space.md, paddingHorizontal: space.xl, backgroundColor: colors.surface },
  top: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  bottom: { borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg },
  divider: { borderTopWidth: 1, borderTopColor: colors.bg },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.sunken, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
}));
