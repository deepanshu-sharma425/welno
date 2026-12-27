import { useState } from 'react';
import { View } from 'react-native';
import { bodyCsv, foodCsv, stepsCsv, workoutsCsv } from '@/lib/export';
import { shareTable } from '@/lib/files';
import { fail } from '@/lib/haptics';
import { get } from '@/lib/store';
import { dayKey } from '@/lib/training';
import { space, useTheme } from '@/theme';
import { Button, T } from './ui';

const tables = [
  ['Workouts', 'workouts', () => workoutsCsv(get().sessions)],
  ['Food', 'food', () => foodCsv(get().food)],
  ['Weight and body', 'body', () => bodyCsv(get().profile.weights, get().measures)],
  ['Steps', 'steps', () => stepsCsv(get().steps)],
] as const;

/** Everything someone has logged, as files for Excel or Google Sheets. */
export function ExportData() {
  const { colors } = useTheme();
  const [failed, setFailed] = useState(false);
  return (
    <>
      <View style={{ gap: space.sm }}>
        {tables.map(([title, name, make]) => (
          <Button key={name} title={title} icon="download-outline" bg={colors.surface} onPress={() => {
            setFailed(false);
            shareTable(`welno-${name}-${dayKey(Date.now())}.csv`, make()).catch(() => {
              fail();
              setFailed(true);
            });
          }} />
        ))}
      </View>
      <T variant="small" color={failed ? colors.error : colors.muted}>{failed ? 'Couldn’t make the file. Try again.' : 'Files that open in Excel or Google Sheets.'}</T>
    </>
  );
}
