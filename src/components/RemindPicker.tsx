import { View } from 'react-native';
import { allowReminders } from '@/lib/reminders';
import { setLook, useStore } from '@/lib/store';
import { space, useTheme } from '@/theme';
import { AlertPrompt } from './AlertPrompt';
import { onOff } from './choices';
import { ClockScene } from './Scenes';
import { Card, Chip, Segments, Stepper, T } from './ui';

const names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const STEP = 15;
const DAY = 24 * 60;
const clockOf = (at: number) => new Date(2000, 0, 1, Math.floor(at / 60), at % 60).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

/** Which days to be reminded to train, and when. */
export function RemindPicker() {
  const { colors } = useTheme();
  const remind = useStore((s) => s.look.remind);
  const change = (patch: Partial<typeof remind>) => setLook({ remind: { ...remind, ...patch } });
  const turn = async (on: boolean) => {
    change({ on });
    // Set them again, now that they are allowed.
    if (on && (await allowReminders())) change({ on });
  };
  return (
    <>
      <Segments options={onOff} value={onOff[remind.on ? 0 : 1]} onChange={(v) => void turn(v === 'On')} />
      {remind.on && (
        <Card style={{ gap: space.lg }}>
          <ClockScene at={remind.at}>
            <T variant="title">{clockOf(remind.at)}</T>
            <T color={colors.muted}>{remind.days.length === 7 ? 'Every day' : [...remind.days].sort((a, b) => a - b).map((d) => names[d]).join(', ')}</T>
          </ClockScene>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {names.map((label, day) => (
              <Chip key={label} label={label} fill selected={remind.days.includes(day)}
                onPress={() => change({ days: remind.days.includes(day) ? remind.days.filter((d) => d !== day) : [...remind.days, day] })} />
            ))}
          </View>
          <Stepper label="Time" value={clockOf(remind.at)} onStep={(d) => change({ at: (remind.at + d * STEP + DAY) % DAY })} />
          {remind.days.length === 0 && <T variant="small" color={colors.muted}>Pick at least one day.</T>}
        </Card>
      )}
      <AlertPrompt color={colors.ink} forReminders />
      <T variant="small" color={colors.muted}>A nudge at the time you pick. It stays quiet on a day you have already trained.</T>
    </>
  );
}
