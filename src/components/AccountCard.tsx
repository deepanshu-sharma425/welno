import { View } from 'react-native';
import { router } from 'expo-router';
import { nameOf, useStore } from '@/lib/store';
import { space, useTheme } from '@/theme';
import { Avatar } from './TabHeader';
import { Button, Card, T } from './ui';

export function AccountCard() {
  const { colors } = useTheme();
  const account = useStore((s) => s.account);
  const name = useStore(nameOf);

  if (!account) return null;
  if (account.expired) {
    return (
      <Card style={{ gap: space.lg }}>
        <View style={{ gap: space.xs }}>
          <T variant="heading">Log in again</T>
          <T color={colors.muted}>
            Your login for {account.email} ran out. Everything is still on this phone and will back up once you log in.
          </T>
        </View>
        <Button title="Log in" onPress={() => router.push('/account?mode=login')} />
      </Card>
    );
  }

  return (
    <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
      <Avatar size={60} />
      <View style={{ flex: 1 }}>
        <T variant="heading" numberOfLines={1}>{name}</T>
        <T color={colors.muted} numberOfLines={1}>{account.email}</T>
      </View>
    </Card>
  );
}
