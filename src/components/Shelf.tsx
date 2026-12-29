import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, PanResponder, PixelRatio, StyleSheet, View } from 'react-native';
import type { ExpoWebGLRenderingContext } from 'expo-gl';
import { useIsFocused } from 'expo-router';
import { light } from '@/lib/device';
import { tick } from '@/lib/haptics';
import { useReducedMotion } from '@/lib/hooks';
import { STRIDE, type Model } from '@/models/mesh';
import { solid } from '@/models/shader';
import { Canvas, release } from './Canvas';
import { compile, flatten, FRAME, LARGER, rgb, type Paint } from './gl';
import { Stage } from './Stage';

/** The most pixels it is drawn with. Each drawing is kept four times over, so a million take 16 MB. */
const MOST = light ? 1.1e6 : 3.2e6;
const TILT = 0.12;
/** Seconds one takes to appear, and how long they keep moving after they were last touched. */
const [ARRIVES, RESTS] = [1.1, 14];

/** A click every eighth of a turn, firmer when they're square on. */
function click(m: { spin: number; notch: number }) {
  const next = Math.round(m.spin / (Math.PI / 4));
  if (next !== m.notch) tick(next % 2 === 0);
  m.notch = next;
}

type Seen = { turn: number; tilt: number; zoom: number; formed: number; paint: Float32Array };
type Drawing = { load: (i: number, model: Model) => void; colors: (back: string, accent: string) => void; draw: (list: Seen[]) => void; free: () => void };

function prepare(gl: ExpoWebGLRenderingContext, columns: number, rows: number): Drawing | null {
  const surface = compile(gl, solid);
  if (!surface) return null;
  const { drawingBufferWidth: width, drawingBufferHeight: height } = gl;
  const [side, row] = [width / columns, height / rows];
  surface.use();
  gl.uniform1f(surface.at('fine'), side / 3);
  gl.uniform2f(surface.at('half_size'), side / 2, side / 2);
  gl.uniform2f(surface.at('lean'), 1, 0);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  const placed = new Map<number, { corners: WebGLBuffer; faces: WebGLBuffer; count: number }>();
  let gone = false;
  return {
    load(i, model) {
      if (gone) return;
      const { corners, faces } = placed.get(i) ?? { corners: gl.createBuffer(), faces: gl.createBuffer() };
      gl.bindBuffer(gl.ARRAY_BUFFER, corners);
      gl.bufferData(gl.ARRAY_BUFFER, model.corners, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, faces);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, model.faces, gl.STATIC_DRAW);
      placed.set(i, { corners, faces, count: model.faces.length });
    },
    colors(back, accent) {
      gl.clearColor(...rgb(back), 1);
      gl.uniform3f(surface.at('back'), ...rgb(back));
      gl.uniform3f(surface.at('halo'), ...rgb(back));
      gl.uniform3f(surface.at('accent'), ...rgb(accent));
    },
    draw(list) {
      if (gone) return;
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      for (const [i, { corners, faces, count }] of placed) {
        const { turn, tilt, zoom, formed, paint } = list[i];
        // Counted from the bottom up, and a window has to be whole pixels.
        gl.viewport(Math.round((i % columns) * side), Math.round(height - Math.floor(i / columns) * row - side), Math.round(side), Math.round(side));
        gl.uniform2f(surface.at('spin'), turn, tilt);
        gl.uniform2f(surface.at('focus'), 0, zoom);
        gl.uniform4fv(surface.at('paint'), paint);
        gl.uniform1f(surface.at('reveal'), formed);
        surface.read(corners, STRIDE, [['place', 4], ['face', 4], ['look', 4]]);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, faces);
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
      }
      gl.endFrameEXP();
    },
    free() {
      gone = true;
      release(gl, [...placed.values()].flatMap(({ corners, faces }) => [corners, faces]));
      placed.clear();
    },
  };
}

export type Item = { id: string; /** Only asked for when it's needed, because it takes a moment to build. */ model: () => Model; paint: Paint };
type Props = {
  items: Item[]; columns: number; width: number;
  /** From the top of one row to the next. What the models leave free under them is for `children`. */
  row: number;
  /** Must be dark, and match what is behind it. */
  back: string; accent: string;
  /** What goes over each model. */
  children: (i: number) => ReactNode;
  onFail: () => void;
};

/**
 * Many 3D models in rows, all in one drawing, because a phone can only keep a few of those. They arrive one after the other,
 * sway a little, and spin together under a finger that moves sideways.
 */
export function Shelf({ items, columns, width, row, back, accent, children, onFail }: Props) {
  const reduced = useReducedMotion();
  const focused = useIsFocused();
  const [awake, setAwake] = useState(true);
  const [drawing, setDrawing] = useState<Drawing | null>(null);
  const rows = Math.ceil(items.length / columns);
  const height = rows * row;
  const motion = useRef({
    time: 0, /** Seconds since it last woke up. */ up: 0, spin: 0, speed: 0, held: false, sway: 0, /** The eighth of a turn they were last at. */ notch: 0,
    keys: [] as string[], formed: [] as number[], paint: [] as Float32Array[], wake: null as (() => void) | null,
  });

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setAwake(s === 'active'));
    return () => sub.remove();
  }, []);

  // One at a time, with room in between for whatever else the phone has to do.
  useEffect(() => {
    if (!drawing || reduced === null) return;
    const m = motion.current;
    let id: ReturnType<typeof setTimeout>;
    const next = (i: number) => {
      if (i === items.length) return;
      const model = items[i].model();
      if (m.keys[i] !== model.key) {
        drawing.load(i, model);
        m.keys[i] = model.key;
        m.formed[i] = reduced ? 1 : 0;
        m.wake?.();
      }
      id = setTimeout(() => next(i + 1), 40);
    };
    id = setTimeout(() => next(0), 0);
    return () => clearTimeout(id);
  }, [drawing, items, reduced]);

  useEffect(() => {
    if (!drawing || reduced === null) return;
    drawing.colors(back, accent);
    const m = motion.current;
    const wanted = items.map((x) => flatten(x.paint));
    // Colours change at once here. It's the arriving that people see.
    m.paint = wanted;
    const list = (): Seen[] => items.map((_, i) => {
      const formed = m.formed[i] ?? 0;
      const near = 1 - (1 - formed) ** 3;
      return {
        formed, paint: wanted[i], tilt: TILT, zoom: 0.72 + 0.28 * near + 0.09 * Math.sin(near * Math.PI),
        turn: m.spin + m.sway * 0.42 * Math.sin(m.time * 0.75 + i * 0.9) - (1 - near) * 3,
      };
    });
    if (reduced) {
      m.wake = () => drawing.draw(list());
      m.wake();
      return () => {
        m.wake = null;
      };
    }
    if (!focused || !awake) return;
    let before = 0;
    let id = 0;
    const frame = (now: number) => {
      id = requestAnimationFrame(frame);
      if (before && now - before < FRAME) return;
      const dt = before ? Math.min((now - before) / 1000, 0.05) : 0;
      before = now;
      m.time += dt;
      m.up += dt;
      const still = m.up > RESTS;
      m.sway += ((still ? 0 : 1) - m.sway) * Math.min(dt * 1.6, 1);
      m.formed = m.formed.map((f) => Math.min(f + dt / ARRIVES, 1));
      if (!m.held) {
        m.spin += m.speed * dt;
        m.speed *= 1 - Math.min(dt * 1.8, 1);
        // After a flick they click on, slower and slower.
        if (Math.abs(m.speed) > 1.4) click(m);
        // Once a flick has worn off, they come round to the front again.
        if (Math.abs(m.speed) < 1.2) m.spin += (Math.round(m.spin / (Math.PI * 2)) * Math.PI * 2 - m.spin) * Math.min(dt * 2.4, 1);
      }
      drawing.draw(list());
      if (still && m.sway < 0.004 && !m.held) {
        cancelAnimationFrame(id);
        id = 0;
      }
    };
    m.wake = () => {
      m.up = 0;
      if (id) return;
      before = 0;
      id = requestAnimationFrame(frame);
    };
    m.wake();
    return () => {
      m.wake = null;
      cancelAnimationFrame(id);
    };
  }, [drawing, reduced, focused, awake, back, accent, items]);

  const [pan] = useState(() => {
    let from = 0;
    const sideways = (dx: number, dy: number) => Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy);
    const drop = (speed: number) => {
      const m = motion.current;
      [m.held, m.speed] = [false, Math.max(-12, Math.min(12, speed * 12))];
      m.wake?.();
    };
    return PanResponder.create({
      // Before what's under the finger gets it, so a swipe never opens one of them. Up and down still scrolls the page.
      onMoveShouldSetPanResponderCapture: (_, g) => sideways(g.dx, g.dy),
      onPanResponderGrant: () => {
        const m = motion.current;
        [from, m.held] = [m.spin, true];
        m.wake?.();
      },
      onPanResponderMove: (_, g) => {
        const m = motion.current;
        m.spin = from + g.dx * 0.014;
        click(m);
        m.wake?.();
      },
      onPanResponderRelease: (_, g) => drop(g.vx),
      onPanResponderTerminate: () => drop(0),
    });
  });

  const scale = Math.min(LARGER, Math.sqrt(MOST / (width * height)) / PixelRatio.get());
  const [wide, tall] = [width * scale, height * scale];
  return (
    <View {...pan.panHandlers} style={{ width, height }}>
      <View aria-hidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, { overflow: 'hidden', pointerEvents: 'none' }]}>
        <Stage size={width} height={height}>
          {() => (
            <Canvas style={{ width: wide, height: tall, marginHorizontal: (width - wide) / 2, marginVertical: (height - tall) / 2, transform: [{ scale: 1 / scale }] }}
              prepare={(gl) => prepare(gl, columns, rows)} onFail={onFail} onReady={(ready) => {
                // On a light phone, this is a new drawing after coming back from another page.
                motion.current.keys = [];
                setDrawing(ready);
              }} />
          )}
        </Stage>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {items.map(({ id }, i) => <View key={id} style={{ width: width / columns, height: row }}>{children(i)}</View>)}
      </View>
    </View>
  );
}
