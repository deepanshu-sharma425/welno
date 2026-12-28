import { useEffect, useRef, useState } from 'react';
import { TextInput, useWindowDimensions, View } from 'react-native';
import { fonts } from '@/lib/fonts';
import { fail } from '@/lib/haptics';
import { makeStyles, radius, space, useTheme } from '@/theme';
import { IconButton, T } from './ui';

export type Typing = {
  /** What the box starts with. */
  text: string;
  unit: string;
  /** For counting, without a point. The unit is only next to the box for measures. */
  whole?: boolean;
  /** What fits, such as "30 to 250 kg". */
  range: string;
  /** Takes what was typed. False when it can't be used. */
  onType: (text: string) => boolean;
  /** Whether the box holds something that can't be used, for screens with their own save button. */
  onBad?: (bad: boolean) => void;
};

/** What happens in a box that is being typed in. Closing it passes on what was typed, or puts back what was there if that can't be used. */
export function useTyping({ text: given, onType, onBad, live, onClose }: Pick<Typing, 'text' | 'onType' | 'onBad'> & { /** Pass on every change as it's typed. */ live: boolean; onClose: () => void }) {
  // What was there when the box opened. The text given changes along with what is typed.
  const [first] = useState(given);
  const [text, setText] = useState(first);
  const [refused, setRefused] = useState(false);
  const typed = useRef(first);
  const sent = useRef(first);

  const send = () => {
    if (typed.current === sent.current) return true;
    if (!onType(typed.current)) return false;
    sent.current = typed.current;
    return true;
  };
  const change = (to: string) => {
    setText(to);
    setRefused(false);
    typed.current = to;
    if (live) onBad?.(!send());
  };
  const done = () => {
    if (send()) return onClose();
    fail();
    setRefused(true);
  };

  const close = useRef(() => {});
  useEffect(() => {
    close.current = () => {
      if (!send() && sent.current !== first) onType(first);
      onBad?.(false);
    };
  });
  useEffect(() => () => close.current(), []);

  return { text, change, done, refused };
}

const spoken: Record<string, string> = { kg: 'kilos', lb: 'pounds' };
/** The reading of a dial, as a box to type in. */
export function TypedReading({ label, unit, whole, range, onClose, ...rest }: Typing & { label: string; live: boolean; onClose: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const { text, change, done, refused } = useTyping({ ...rest, onClose });
  const size = Math.min(32, width / 12);
  return (
    <View style={styles.row}>
      <View style={styles.side} />
      <View style={styles.middle}>
        {/* Above the box, as the keyboard can cover what's below it. */}
        <T variant="small" accessibilityLiveRegion="polite" color={refused ? colors.error : colors.muted} style={{ textAlign: 'center' }}>{label}: {range}</T>
        <View style={styles.number}>
          <TextInput
            autoFocus selectTextOnFocus value={text} onChangeText={change} onBlur={onClose} onSubmitEditing={done} blurOnSubmit={false}
            accessibilityLabel={`${label} in ${spoken[unit] ?? unit}`} keyboardType={whole ? 'number-pad' : 'decimal-pad'} returnKeyType="done" maxLength={whole ? 7 : 6} maxFontSizeMultiplier={1.3}
            style={[styles.box, { fontSize: size, width: size * 4 }]}
          />
          {!whole && <T variant="heading" color={colors.muted}>{unit}</T>}
        </View>
      </View>
      <IconButton name="checkmark" label={`Use this ${label.toLowerCase()}`} bg={colors.accent} color={colors.onFill} onPress={done} />
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  row: { flexDirection: 'row', alignItems: 'center' },
  side: { width: 46 },
  middle: { flex: 1, alignItems: 'center', gap: space.xs },
  number: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  box: { ...fonts.bold, height: 54, padding: 0, borderRadius: radius.md, backgroundColor: colors.bg, color: colors.ink, textAlign: 'center' },
}));
