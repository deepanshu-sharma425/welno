import { useLayoutEffect, useRef, useState } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';

type Freed = { /** Gives back everything it was given. Drawing after that does nothing. */ free: () => void };

/**
 * Somewhere for a 3D drawing. Android doesn't always clean up after one, which costs the size of its models each time, so it is
 * given back by hand just before it goes.
 */
export function Canvas<D extends Freed>({ style, prepare, onReady, onFail }: {
  style: StyleProp<ViewStyle>; prepare: (gl: ExpoWebGLRenderingContext) => D | null; onReady: (drawing: D) => void; onFail?: () => void;
}) {
  const made = useRef<D | null>(null);
  const [round, setRound] = useState(0);
  // Before anything is taken off the screen, while there's still something to give back to.
  useLayoutEffect(() => () => {
    if (!made.current) return;
    made.current.free();
    made.current = null;
    // Pages far below the one in front are only hidden. Those need a new drawing when they come back.
    setRound((n) => n + 1);
  }, []);
  return (
    <GLView key={round} style={style} onContextCreate={(gl) => {
      const ready = prepare(gl);
      made.current = ready;
      if (ready) onReady(ready);
      else onFail?.();
    }} />
  );
}

/** Frees buffers at once. Without waiting for it, the drawing would be gone first. */
export function release(gl: ExpoWebGLRenderingContext, buffers: (WebGLBuffer | null)[]) {
  for (const buffer of buffers) gl.deleteBuffer(buffer);
  // Only phones have this one.
  (gl as Partial<ExpoWebGLRenderingContext>).flushEXP?.();
}
