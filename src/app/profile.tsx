import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { AccountCard } from '@/components/AccountCard';
import { HeightDial, WeightDial } from '@/components/BodySize';
import { BmiCard } from '@/components/BmiCard';
import { LogOut } from '@/components/LogOut';
import { Count } from '@/components/motion';
import { StepsCard } from '@/components/StepsCard';
import { StreakRow } from '@/components/Streak';
import { TrophyCard } from '@/components/Trophies';
import { Button, Card, IconButton, IconTile, Screen, T, Touch } from '@/components/ui';
import type { IconName } from '@/data/routines';
import { sync } from '@/lib/api';
import { number } from '@/lib/format';
import { fail, success } from '@/lib/haptics';
import { useActivity } from '@/lib/use-activity';
import { unsent, useStore } from '@/lib/store';
import { makeStyles, space, useTheme, type Hue } from '@/theme';

export default function ProfileScreen() {
  const { colors, tones } = useTheme();
  const styles = useStyles();
  const sessions = useStore((s) => s.sessions);
  const goal = useStore((s) => s.profile.goal);
  const { width } = useWindowDimensions();
  const { totals: activity } = useActivity();
  const totals = [
    ['Workouts', sessions.length, 0, 'violet'], ['Hours', sessions.reduce((n, s) => n + s.seconds, 0) / 3600, 1, 'blue'], ['Active kcal', Object.values(activity).reduce((n, s) => n + s.kcal, 0), 0, 'orange'],
  ] as const;
  const links: [title: string, icon: IconName, hue: Hue, to: Href][] = [
    ['Personal records', 'star', 'gold', '/records'], ['Weight progress and target', 'scale', 'sky', '/weight'],
    ['Photos and measurements', 'body', 'pink', '/body'], [`Goal: ${goal.toLowerCase()}`, 'flag', 'green', '/settings'],
  ];
  return (
    <Screen hue="accent" bottomInset rising>
      <View style={styles.header}>
        <IconButton name="arrow-back" label="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <T variant="title" style={{ flex: 1 }}>Profile</T>
        <IconButton name="settings-outline" label="Settings" onPress={() => router.push('/settings')} />
      </View>
      <AccountCard />
      <View style={styles.stats}>
        {totals.map(([label, value, digits, hue]) => (
          <Card key={label} style={[styles.stat, { backgroundColor: tones[hue].tint }]}>
            <T variant="title" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: Math.min(28, width / 14) * Math.min(5 / number(value, digits).length, 1) }}>
              <Count to={value} show={(n) => number(n, digits)} />
            </T>
            <T variant="small" color={colors.muted}>{label}</T>
          </Card>
        ))}
      </View>
      <StreakRow />
      <TrophyCard />
      <Card style={{ paddingVertical: space.sm }}>
        {links.map(([title, icon, hue, to], i) => (
          <Touch key={title} style={[styles.link, i > 0 && styles.divider]} onPress={() => router.push(to)}>
            <IconTile small name={icon} hue={hue} />
            <T variant="label" style={{ flex: 1 }}>{title}</T>
            <Ionicons name="chevron-forward" size={20} color={colors.muted} />
          </Touch>
        ))}
      </Card>
      <WeightDial />
      <HeightDial />
      <BmiCard />
      <StepsCard />
      <LogOut bg={colors.surface} />
      <Backup />
    </Screen>
  );
}

function Backup() {
  const { colors } = useTheme();
  const waiting = useStore(unsent);
  const expired = useStore((s) => s.account?.expired);
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
  if (!waiting || expired) return waiting ? null : <T variant="small" color={colors.muted}>Everything is backed up to your account.</T>;
  return (
    <Card style={{ gap: space.md }}>
      <T color={colors.muted}>
        {state === 'failed' ? 'Couldn’t back up. Check your connection. It will also retry by itself.' : 'Some changes aren’t backed up yet.'}
      </T>
      <Button title="Back up now" bg={colors.bg} disabled={state === 'busy'} onPress={async () => {
        setState('busy');
        const done = await sync();
        (done ? success : fail)();
        setState(done ? 'idle' : 'failed');
      }} />
    </Card>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  stats: { flexDirection: 'row', gap: space.sm },
  stat: { flex: 1, padding: space.md },
  link: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 54 },
  divider: { borderTopWidth: 1, borderTopColor: colors.bg },
}));
