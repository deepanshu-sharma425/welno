import { View } from 'react-native';
import { setLook } from '@/lib/store';
import { space, useTheme } from '@/theme';
import { Button, Card, T } from './ui';

/** Asked once, before anything is sent to another company to be read. */
export function Consent({ text, onAgree, onLater }: { text: string; onAgree?: () => void; onLater: () => void }) {
  const { colors } = useTheme();
  return (
    <Card style={{ gap: space.lg }}>
      <T>{text}</T>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button title="Not now" bg={colors.bg} style={{ flex: 1 }} onPress={onLater} />
        <Button title="OK" style={{ flex: 1 }} onPress={() => {
          setLook({ ai: true });
          onAgree?.();
        }} />
      </View>
    </Card>
  );
}
