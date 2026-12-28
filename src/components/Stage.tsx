import { createContext, use, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Dimensions, View } from 'react-native';
import { useIsFocused } from 'expo-router';
import { light } from '@/lib/device';

/** What wants to know when the page around it scrolls. */
export const Scrolled = createContext<Set<() => void> | null>(null);

/** Whether a box has been on the screen yet, on a page that may have to be scrolled to reach it. */
export function useSeen() {
  const [seen, setSeen] = useState(false);
  const box = useRef<ComponentRef<typeof View>>(null);
  const looking = use(Scrolled);
  useEffect(() => {
    if (seen) return;
    const look = () => box.current?.measureInWindow((_x, y, _width, height) => {
      if (height > 0 && y + height > 0 && y < Dimensions.get('window').height) setSeen(true);
    });
    const id = setTimeout(look, 250);
    looking?.add(look);
    return () => {
      clearTimeout(id);
      looking?.delete(look);
    };
  }, [seen, looking]);
  return [box, seen] as const;
}

/**
 * Keeps a square free for a 3D model, or some other shape, and has it made once it has been scrolled to, so pages open as fast
 * as without one. Light phones also let go of it while another page is in front.
 */
export function Stage({ size, height = size, children }: { size: number; height?: number; children: () => ReactNode }) {
  const [box, seen] = useSeen();
  const focused = useIsFocused();
  return <View ref={box} collapsable={false} style={{ width: size, height }}>{seen && (focused || !light) && children()}</View>;
}
