import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { PanResponder, type View } from 'react-native';

/** Follows a finger that slides sideways over something, such as a chart: how far it is from the left edge, and how wide the whole is. Up and down still scrolls the page. */
export function useScrub(onAt: (x: number, width: number) => void) {
  const box = useRef<ComponentRef<typeof View>>(null);
  const tell = useRef(onAt);
  useEffect(() => {
    tell.current = onAt;
  });
  // eslint-disable-next-line react-hooks/refs -- Only read once a finger moves, never while drawing the screen.
  const [pan] = useState(() => {
    let place: { left: number; width: number } | null = null;
    return PanResponder.create({
      // Before the bars or points under the finger get it.
      onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderGrant: (_, g) => {
        place = null;
        box.current?.measureInWindow((left, _top, width) => {
          place = { left, width };
          tell.current(g.moveX - left, width);
        });
      },
      onPanResponderMove: (_, g) => place && tell.current(g.moveX - place.left, place.width),
      onPanResponderTerminationRequest: () => false,
    });
  });
  return [box, pan.panHandlers] as const;
}
