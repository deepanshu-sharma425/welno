import type { ReactNode } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { nameOf, useStore } from '@/lib/store';
import { makeStyles, space, useTheme } from '@/theme';
import { T, Touch } from './ui';

/** The top of a tab: where you are, and the way to your own page in the corner. */
export function TabHeader({ title, detail, children }: { title: string; detail?: string; /** Beside that corner. */ children?: ReactNode }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.header}>
      <View style={{ flex: 1 }}>
        <T variant="title" numberOfLines={1} adjustsFontSizeToFit>{title}</T>
        {detail !== undefined && <T color={colors.muted}>{detail}</T>}
      </View>
      {children}
      <ProfileButton />
    </View>
  );
}

function ProfileButton() {
  const styles = useStyles();
  const expired = useStore((s) => !!s.account?.expired);
  return (
    <Touch accessibilityLabel={expired ? 'Profile. Log in again' : 'Profile'} hitSlop={6} onPress={() => router.push('/profile')}>
      <Avatar size={46} />
      {expired && <View style={styles.alert} />}
    </Touch>
  );
}

/** Someone's initials in a circle. */
export function Avatar({ size }: { size: number }) {
  const { colors, vivid } = useTheme();
  const name = useStore(nameOf);
  const initials = name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || '?';
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: vivid ? colors.accent : colors.ink, alignItems: 'center', justifyContent: 'center' }}>
      <T variant="label" color={vivid ? colors.onFill : colors.onInk} maxFontSizeMultiplier={1.2} style={{ fontSize: size * 0.36, lineHeight: size * 0.5 }}>{initials}</T>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 46 },
  // Something there needs them.
  alert: { position: 'absolute', top: -1, right: -1, width: 15, height: 15, borderRadius: 8, borderWidth: 2.5, borderColor: colors.bg, backgroundColor: colors.accent },
}));
