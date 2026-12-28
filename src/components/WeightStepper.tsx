import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { fonts } from '@/lib/fonts';
import { number, useWeight } from '@/lib/format';
import { tap } from '@/lib/haptics';
import { heaviest, liftNumber, readLift } from '@/lib/scale';
import { useStore } from '@/lib/store';
import { makeStyles, radius, space, useTheme } from '@/theme';
import { useTyping } from './TypedReading';
import { IconButton, T } from './ui';

type Props = {
  label: string;
  /** 0 is for exercises without weights. */
  kg: number;
  onChange: (kg: number) => void;
  /** Whether the box holds something that can't be used, for the buttons that go with it. */
  onBad?: (bad: boolean) => void;
  onOpen?: (open: boolean) => void;
  /** For panels that are always dark. */
  dark?: boolean;
};

/** A weight to lift, with minus and plus buttons. The number can also be tapped and typed, for the weights in between. */
export function WeightStepper(props: Props) {
  const { label, kg, onChange, onOpen, dark } = props;
  const { colors } = useTheme();
  const styles = useStyles();
  const weight = useWeight();
  const [open, setOpen] = useState(false);
  const turn = (to: boolean) => {
    setOpen(to);
    onOpen?.(to);
  };
  if (open) return <Box {...props} onClose={() => turn(false)} />;
  const [bg, color] = dark ? [colors.panel, colors.onPanel] : [colors.bg, colors.ink];
  const value = kg ? weight.lift(kg) : 'Body';
  return (
    <View style={styles.row}>
      <T color={dark ? colors.onPanelMuted : colors.muted} style={{ flex: 1 }}>{label}</T>
      <IconButton name="remove" label={`Less ${label.toLowerCase()}`} disabled={kg <= 0} onPress={() => onChange(weight.step(kg, -1))} bg={bg} color={color} />
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${value}. Type it instead.`}
        style={({ pressed }) => [styles.value, { backgroundColor: bg }, pressed && { opacity: 0.75 }]} onPress={() => {
          tap();
          turn(true);
        }}>
        <T variant="label" color={color} numberOfLines={1}>{value}</T>
      </Pressable>
      <IconButton name="add" label={`More ${label.toLowerCase()}`} onPress={() => onChange(weight.step(kg, 1))} bg={bg} color={color} />
    </View>
  );
}

/** Takes the place of the minus button and the number. What's typed counts at once, so the set can be logged without closing it. */
function Box({ label, kg, onChange, onBad, dark, onClose }: Props & { onClose: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const units = useStore((s) => s.profile.units);
  const { unit } = useWeight();
  // Kept as it was, because the box may start with a rounded number.
  const [was] = useState(kg);
  const { text, change, done, refused } = useTyping({
    text: String(liftNumber(units, was)), live: true, onBad, onClose,
    onType: (typed) => {
      const to = typed === String(liftNumber(units, was)) ? was : readLift(units, typed);
      if (to !== null) onChange(to);
      return to !== null;
    },
  });
  const [bg, color, muted, wrong] = dark ? [colors.panel, colors.onPanel, colors.onPanelMuted, colors.onPanelOver] : [colors.bg, colors.ink, colors.muted, colors.error];
  return (
    <View style={styles.row}>
      <T color={refused ? wrong : muted} accessibilityLiveRegion="polite" style={{ flex: 1 }}>{refused ? `Use 0 to ${number(heaviest(units))} ${unit}` : label}</T>
      <View style={[styles.box, { backgroundColor: bg }]}>
        <TextInput
          autoFocus selectTextOnFocus value={text} onChangeText={change} onBlur={onClose} onSubmitEditing={done} blurOnSubmit={false}
          accessibilityLabel={`${label} in ${unit === 'kg' ? 'kilos' : 'pounds'}`} keyboardType="decimal-pad" returnKeyType="done" maxLength={7} maxFontSizeMultiplier={1.3}
          style={[styles.input, { color }]}
        />
        <T variant="small" color={muted}>{unit}</T>
      </View>
      <IconButton name="checkmark" label={`Use this ${label.toLowerCase()}`} bg={colors.accent} color={colors.onFill} onPress={done} />
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  row: { flexDirection: 'row', alignItems: 'center' },
  value: { minWidth: 76, height: 46, marginHorizontal: 6, paddingHorizontal: space.sm, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  // As wide as the button and the number it replaces.
  box: { flexDirection: 'row', alignItems: 'center', width: 128, height: 46, marginRight: 6, paddingRight: space.md, borderRadius: radius.md, borderWidth: 2, borderColor: colors.accent },
  // The border already shows that this is where you type, so the browser doesn't have to.
  input: { ...fonts.semibold, flex: 1, minWidth: 0, height: 42, padding: 0, fontSize: 18, textAlign: 'center', outlineWidth: 0 },
}));
