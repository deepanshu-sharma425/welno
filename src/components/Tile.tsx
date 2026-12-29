import { useEffect, useRef, useState, type ComponentProps, type ReactElement, type ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { IconName } from '@/data/routines';
import { thump } from '@/lib/haptics';
import type { Model } from '@/models/mesh';
import { radius, space, useTheme, type Hue } from '@/theme';
import { Model3D } from './Model3D';
import { Beat } from './motion';
import { Stage } from './Stage';

type Props = Omit<ComponentProps<typeof Model3D>, 'model' | 'back' | 'halo' | 'accent' | 'onFail'> & {
  model: () => Model;
  /** The colour of the light behind it. */
  hue: Hue;
  /** For a window that is narrower or lower than the square the model turns in. */
  width?: number | '100%'; height?: number;
  /** Takes its place where 3D can't be drawn. */
  instead: IconName | ReactElement;
  /** Makes it beat like a heart, this many times a minute. Hold it to feel that. */
  beat?: number;
};

/** A small window with something in 3D in it. */
export function Tile({ hue, size, width = size, height = size, model, instead, beat, ...rest }: Props) {
  const { colors, tones } = useTheme();
  const { deep, halo } = tones[hue];
  const [flat, setFlat] = useState(false);
  const pulse = useRef<ReturnType<typeof setInterval>>(undefined);
  const letGo = () => clearInterval(pulse.current);
  useEffect(() => () => clearInterval(pulse.current), []);
  const held = beat ? {
    onTouchStart: () => {
      letGo();
      thump();
      pulse.current = setInterval(thump, 60_000 / beat);
    }, onTouchEnd: letGo, onTouchCancel: letGo,
  } : null;
  return (
    <View {...held} style={{ width, height, borderRadius: radius.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: deep }}>
      {!flat ? (
        <Stage size={size}>
          {() => {
            const drawn = <Model3D returns rest={12} draggable {...rest} model={model()} size={size} back={deep} halo={halo} accent={colors.accent} onFail={() => setFlat(true)} />;
            return beat ? <Beat perMinute={beat}>{drawn}</Beat> : drawn;
          }}
        </Stage>
      ) : typeof instead === 'string' ? <Ionicons name={instead} size={44} color={colors.onPanel} accessibilityLabel={rest.label} /> : instead}
    </View>
  );
}

/** A tile with words beside it. It's a little smaller on narrow phones. */
export function Beside({ children, ...tile }: Omit<Props, 'size'> & { children: ReactNode }) {
  const { width } = useWindowDimensions();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
      <Tile {...tile} size={width < 350 ? 104 : 132} />
      <View style={{ flex: 1, gap: space.sm }}>{children}</View>
    </View>
  );
}
