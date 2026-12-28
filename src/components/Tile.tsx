import { useState, type ComponentProps, type ReactElement } from 'react';
import { View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { IconName } from '@/data/routines';
import type { Model } from '@/models/mesh';
import { radius, useTheme } from '@/theme';
import { Model3D } from './Model3D';
import { Stage } from './Stage';

type Props = Omit<ComponentProps<typeof Model3D>, 'model' | 'back' | 'accent' | 'onFail'> & {
  model: () => Model;
  /** For a window that is narrower or lower than the square the model turns in. */
  width?: number; height?: number;
  /** Takes its place where 3D can't be drawn. */
  instead: IconName | ReactElement;
};

/** A small dark window with something in 3D in it. */
export function Tile({ size, width = size, height = size, model, instead, ...rest }: Props) {
  const { colors } = useTheme();
  const [flat, setFlat] = useState(false);
  return (
    <View style={{ width, height, borderRadius: radius.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.panel }}>
      {!flat ? (
        <Stage size={size}>
          {() => <Model3D returns rest={12} draggable {...rest} model={model()} size={size} back={colors.panel} accent={colors.accent} onFail={() => setFlat(true)} />}
        </Stage>
      ) : typeof instead === 'string' ? <Ionicons name={instead} size={44} color={colors.onPanel} accessibilityLabel={rest.label} /> : instead}
    </View>
  );
}
