import { useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useWeight } from '@/lib/format';
import { barbell, barbellPaint, loadBar, plateText } from '@/models/barbell';
import { space, useTheme } from '@/theme';
import { Tile } from './Tile';
import { T, Touch } from './ui';

/** The plates to put on the bar for a weight. A tap shows the bar with them on. */
export function Plates({ kg }: { kg: number }) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const unit = useWeight().unit as 'kg' | 'lb';
  const [open, setOpen] = useState(false);
  const paint = useMemo(() => barbellPaint(unit), [unit]);
  const text = plateText(kg, unit);
  if (!text) return null;
  const size = Math.min(width - space.xl * 2 - space.lg * 2, 380);
  return (
    <View style={{ gap: space.sm }}>
      <Touch accessibilityRole="button" accessibilityLabel={`${text}. ${open ? 'Hide' : 'Show'} the bar`} aria-expanded={open}
        style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 40 }} onPress={() => setOpen(!open)}>
        <Ionicons name="barbell" size={18} color={colors.onPanelMuted} />
        <T variant="small" color={colors.onPanelMuted} style={{ flex: 1 }}>{text}</T>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.onPanelMuted} />
      </Touch>
      {open && <Tile hue="violet" size={size} height={size * 0.68} model={() => barbell(loadBar(kg, unit), unit)} paint={paint} facing={0.75} tilt={0.22} label={`A bar with ${text}`} instead="barbell" />}
    </View>
  );
}
