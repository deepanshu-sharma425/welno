import { Linking } from 'react-native';
import { useTheme } from '@/theme';
import { T } from './ui';

/** Its licence asks for this wherever the numbers are shown. */
export function FoodFacts() {
  const { colors } = useTheme();
  const link = { textDecorationLine: 'underline' } as const;
  return (
    <T variant="small" color={colors.muted}>
      Numbers from <T variant="small" color={colors.muted} style={link} accessibilityRole="link" onPress={() => void Linking.openURL('https://world.openfoodfacts.org')}>Open Food Facts</T>
      {', under the '}<T variant="small" color={colors.muted} style={link} accessibilityRole="link" onPress={() => void Linking.openURL('https://opendatacommons.org/licenses/odbl/1-0/')}>Open Database License</T>. Anyone can edit them, so check the pack.
    </T>
  );
}
