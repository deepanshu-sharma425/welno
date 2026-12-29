import { useMemo } from 'react';
import { View } from 'react-native';
import { goals } from '@/data/routines';
import { complete, pour } from '@/lib/haptics';
import { addWater, useStore, waterOn } from '@/lib/store';
import { bottle, bottlePaint } from '@/models/bottle';
import { space, useTheme } from '@/theme';
import { Tile } from './Tile';
import { Card, IconButton, T } from './ui';

/** Glasses of water drunk today, in a bottle that fills up with them. */
export function WaterCard({ day }: { day: string }) {
  const { colors } = useTheme();
  const water = waterOn(day, useStore((s) => s.water));
  const paint = useMemo(() => bottlePaint(water / goals.water, colors.accent), [water, colors.accent]);
  return (
    <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg, padding: space.md }}>
      <Tile hue="sky" size={164} width={116} model={() => bottle(goals.water)} paint={paint} facing={0.35} tilt={0.24} instead="water" label={`A bottle with ${water} of ${goals.water} glasses of water in it`} />
      <View style={{ flex: 1, gap: space.lg }}>
        <View>
          <T variant="heading">Water</T>
          <T variant="title">{water}<T color={colors.muted}> of {goals.water} glasses</T></T>
        </View>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <IconButton name="remove" label="Remove a glass" hue="sky" bg={colors.bg} disabled={water === 0} onPress={() => addWater(-1)} />
          <IconButton name="add" label="Add a glass" hue="sky" bg={colors.bg} disabled={water >= goals.water} onPress={() => {
            if (water + 1 >= goals.water) complete();
            else pour();
            addWater(1);
          }} />
        </View>
      </View>
    </Card>
  );
}
