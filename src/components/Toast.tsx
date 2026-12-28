import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useBarSpace, useSides } from '@/lib/hooks';
import { makeStyles, radius, space, useTheme } from '@/theme';
import { LEAVE, SlideIn } from './motion';
import { Button, T } from './ui';

/** A short message at the bottom of the screen that leaves by itself. Give it a new `key` for each message. */
export function Toast({ text, detail, over, onUndo, onDone }: { text: string; detail?: string; /** Shows the detail in red. */ over?: boolean; onUndo?: () => void; onDone: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const bar = useBarSpace();
  const sides = useSides(space.lg);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const id = leaving ? setTimeout(onDone, LEAVE) : setTimeout(() => setLeaving(true), 6000);
    return () => clearTimeout(id);
  }, [leaving, onDone]);
  return (
    <SlideIn leaving={leaving} style={[styles.toast, { left: sides, right: sides, bottom: bar || space.lg }]}>
      <View style={{ flex: 1 }}>
        <T variant="label" color={colors.onPanel}>{text}</T>
        {detail && <T variant="small" color={over ? colors.onPanelOver : colors.onPanelMuted}>{detail}</T>}
      </View>
      {onUndo && <Button title="Undo" bg={colors.panelRaised} color={colors.onPanel} style={{ minHeight: 46 }} onPress={onUndo} />}
    </SlideIn>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  toast: {
    position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: space.md,
    padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.panelRaised,
  },
}));
