import { Pressable, StyleSheet, View } from 'react-native';
import { tap, tick } from '@/lib/haptics';
import { useScrub } from '@/lib/scrub';
import { radius, space, useTheme } from '@/theme';
import { Column } from './motion';
import { useSeen } from './Stage';
import { T } from './ui';

export type Bar = { label: string; value: number; description: string };

/** Bars to tap or slide a finger over, scaled from zero to the largest value. */
export function BarChart({ bars, selected, onSelect, color, height = 180, slides = true }: {
  bars: Bar[]; selected: number; onSelect: (i: number) => void; color: string; height?: number;
  /** Whether a finger can slide from bar to bar. Not when choosing one changes the page around it. */
  slides?: boolean;
}) {
  const { colors, vivid } = useTheme();
  const [box, seen] = useSeen();
  const max = Math.max(...bars.map((b) => b.value), 1);
  const [row, slide] = useScrub((x, width) => {
    const i = Math.min(Math.max(Math.floor((x / width) * bars.length), 0), bars.length - 1);
    if (i === selected) return;
    tick();
    onSelect(i);
  });
  return (
    <View ref={box} collapsable={false}><View ref={row} {...(slides && slide)} style={styles.row}>
      {bars.map((b, i) => (
        <Pressable
          key={i}
          accessibilityRole="button"
          accessibilityLabel={b.description}
          accessibilityState={{ selected: i === selected }}
          onPress={() => {
            tap();
            onSelect(i);
          }}
          style={styles.column}
        >
          <View style={{ height, justifyContent: 'flex-end' }}>
            <Column key={`${color}${b.value}`} at={i} waits={!seen} style={{
              height: Math.max((b.value / max) * height, 6), borderRadius: radius.sm,
              backgroundColor: vivid || i === selected ? color : colors.mid, opacity: vivid && i !== selected ? 0.45 : 1,
            }} />
          </View>
          <T variant="small" color={i === selected ? colors.ink : colors.muted} style={styles.label}>
            {b.label}
          </T>
        </Pressable>
      ))}
    </View></View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.sm },
  column: { flex: 1, gap: space.sm },
  label: { textAlign: 'center', fontSize: 12, letterSpacing: -0.2 },
});
