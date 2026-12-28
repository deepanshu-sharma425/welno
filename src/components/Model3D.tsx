import { useEffect, useRef, useState } from 'react';
import { AppState, PanResponder, PixelRatio, Platform, View } from 'react-native';
import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import { useIsFocused } from 'expo-router';
import { light } from '@/lib/device';
import { tick } from '@/lib/haptics';
import { useReducedMotion } from '@/lib/hooks';
import { SPECK, SPECKS, specks, STRIDE, type Model } from '@/models/mesh';
import { dust, PARTS, solid } from '@/models/shader';

/** Specks that never settle. */
const LOOSE = 140;
const TILT = 0.32;
const IDLE = 0.45;
/** Phones with 120 Hz screens would otherwise draw twice as often for no visible gain. Light phones draw 30 times a second. */
const FRAME = light ? 28 : 10;
const EIGHTH = Math.PI / 4;
/** Android can't smooth the edges of what it draws, so there it is drawn larger and shrunk to fit. */
const LARGER = Platform.OS === 'android' ? 1.6 : 1;
/** The widest it is drawn, in screen units. Each drawing is kept four times over, so 1000 pixels take 16 MB and 1600 take 40. */
const WIDEST = light ? 1000 / PixelRatio.get() : Infinity;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];

/** Colours for each part of a model, in order. `glow` dims or lifts a part, and is 1 when left out. Beads and glass have `fill` instead: how full they are, from 0 to 1. */
export type Paint = { color: string; glow?: number; fill?: number }[];
/** The shader is told how full a part is with this added, which no brightness ever reaches. */
const FILL = 2;
const flatten = (paint: Paint, empty = false) => {
  const out = new Float32Array(PARTS * 4);
  for (let i = 0; i < PARTS; i++) {
    const { color, glow = 1, fill } = paint[Math.min(i, paint.length - 1)];
    out.set([...rgb(color), fill === undefined ? glow : FILL + (empty ? 0 : fill)], i * 4);
  }
  return out;
};

/** Where to look: a height on the model, and how many times closer than usual. */
export type Focus = { y: number; zoom: number };
const WHOLE: Focus = { y: 0, zoom: 1 };

type Frame = { time: number; /** From 0, all dust, to 1. */ formed: number; turn: number; tilt: number; paint: Float32Array; focus: Focus; /** How much what's in a glass leans over. */ wave: number };
type Drawing = { load: (model: Model | null) => void; colors: (back: string, accent: string) => void; draw: (frame: Frame) => void };

function compile(gl: ExpoWebGLRenderingContext, source: { vertex: string; fragment: string }) {
  const program = gl.createProgram();
  for (const [type, code] of [[gl.VERTEX_SHADER, source.vertex], [gl.FRAGMENT_SHADER, source.fragment]] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.warn('3D shader failed', gl.getShaderInfoLog(shader));
      return null;
    }
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  // Asking where something is makes the app wait for the graphics chip, so each answer is kept.
  const [uniforms, attributes] = [new Map<string, WebGLUniformLocation | null>(), new Map<string, number>()];
  return {
    use: () => gl.useProgram(program),
    at: (name: string) => {
      if (!uniforms.has(name)) uniforms.set(name, gl.getUniformLocation(program, name));
      return uniforms.get(name) ?? null;
    },
    /** Reads attributes of some numbers each from a buffer. */
    read: (buffer: WebGLBuffer | null, stride: number, wanted: [name: string, count: number][]) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      let offset = 0;
      for (const [name, count] of wanted) {
        const place = attributes.get(name) ?? gl.getAttribLocation(program, name);
        attributes.set(name, place);
        gl.enableVertexAttribArray(place);
        gl.vertexAttribPointer(place, count, gl.FLOAT, false, stride * 4, offset * 4);
        offset += count;
      }
    },
  };
}

function prepare(gl: ExpoWebGLRenderingContext): Drawing | null {
  const [surface, cloud] = [compile(gl, solid), compile(gl, dust)];
  if (!surface || !cloud) return null;
  const [corners, faces, now, before] = [gl.createBuffer(), gl.createBuffer(), gl.createBuffer(), gl.createBuffer()];
  const { drawingBufferWidth: width, drawingBufferHeight: height } = gl;
  surface.use();
  gl.uniform1f(surface.at('fine'), width / 3);
  gl.uniform2f(surface.at('half_size'), width / 2, height / 2);
  cloud.use();
  gl.uniform1f(cloud.at('size'), Math.max(2, width / 165));
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.viewport(0, 0, width, height);

  let triangles = 0;
  let shown: Float32Array | null = null;
  let bowl: Model['bowl'];
  return {
    load(model) {
      const points = new Float32Array((LOOSE + SPECKS) * SPECK);
      // Loose specks come first. Light above 1.5 marks them.
      for (let i = 0; i < LOOSE; i++) points.set([Math.sin(i * 12.9) * 1.7, Math.sin(i * 78.2) * 1.5, Math.sin(i * 37.7) * 1.2, 0, 0, 0, 0, 2], i * SPECK);
      if (model) {
        points.set(specks(model), LOOSE * SPECK);
        gl.bindBuffer(gl.ARRAY_BUFFER, corners);
        gl.bufferData(gl.ARRAY_BUFFER, model.corners, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, faces);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, model.faces, gl.STATIC_DRAW);
      }
      triangles = model?.faces.length ?? 0;
      bowl = model?.bowl;
      gl.bindBuffer(gl.ARRAY_BUFFER, before);
      gl.bufferData(gl.ARRAY_BUFFER, shown ?? points, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, now);
      gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
      cloud.use();
      gl.uniform1f(cloud.at('morph'), shown ? 1 : 0);
      for (const program of [surface, cloud]) {
        program.use();
        gl.uniform2f(program.at('lean'), model?.lean ? 0.88 : 1, model?.lean ? 0.47 : 0);
      }
      if (model) shown = points;
    },
    colors(back, accent) {
      gl.clearColor(...rgb(back), 1);
      surface.use();
      gl.uniform3f(surface.at('back'), ...rgb(back));
      gl.uniform3f(surface.at('accent'), ...rgb(accent));
      cloud.use();
      gl.uniform3f(cloud.at('accent'), ...rgb(accent));
    },
    draw({ time, formed, turn, tilt, paint, focus, wave }) {
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const aim = (program: typeof surface) => {
        program.use();
        gl.uniform2f(program.at('spin'), turn, tilt);
        gl.uniform2f(program.at('focus'), focus.y, focus.zoom);
        gl.uniform4fv(program.at('paint'), paint);
      };
      // The surface closes over the specks once most of them have arrived.
      const reveal = Math.max((formed - 0.55) / 0.45, 0);
      if (triangles && reveal > 0) {
        aim(surface);
        gl.uniform1f(surface.at('reveal'), reveal);
        if (bowl) {
          const full = paint[3] - FILL;
          const high = bowl.low + (bowl.high - bowl.low) * full;
          if (full > 0.002) gl.uniform3f(surface.at('drink'), high, wave, bowl.wide(high));
          else gl.uniform3f(surface.at('drink'), -9, 0, 0);
        }
        surface.read(corners, STRIDE, [['place', 4], ['face', 4], ['look', 4]]);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, faces);
        gl.drawElements(gl.TRIANGLES, triangles, gl.UNSIGNED_SHORT, 0);
      }
      aim(cloud);
      gl.uniform1f(cloud.at('time'), time);
      gl.uniform1f(cloud.at('formed'), formed);
      cloud.read(before, SPECK, [['old', 3]]);
      cloud.read(now, SPECK, [['place', 4], ['face', 4]]);
      gl.enable(gl.BLEND);
      gl.drawArrays(gl.POINTS, 0, triangles && formed < 1 ? LOOSE + SPECKS : LOOSE);
      gl.disable(gl.BLEND);
      gl.endFrameEXP();
    },
  };
}

type Props = {
  /** Null while it is still loading. */
  model: Model | null; size: number; paint: Paint;
  /** Must be dark and match what is behind it. */
  back: string; accent: string;
  /** Read out instead of the picture. */
  label: string;
  draggable?: boolean; paused?: boolean;
  /** Turns to this angle and stays there. Null keeps it turning by itself. */
  facing?: number | null;
  focus?: Focus;
  tilt?: number;
  /** After being turned by hand, it goes back to where it was `facing`. */
  returns?: boolean;
  /** Stops moving after this many seconds, to save the battery. A touch or a change wakes it up. */
  rest?: number;
  /** Called when this device can't draw it, so something else can take its place. */
  onFail?: () => void;
};

/**
 * A turning 3D model. It gathers itself from specks of dust when it appears, and flows into the next model when `model`
 * changes. It stops drawing whenever it can't be seen.
 */
export function Model3D({ model, size, paint, back, accent, label, draggable = false, paused = false, facing = null, focus = WHOLE, tilt = TILT, returns = false, rest = Infinity, onFail }: Props) {
  const reduced = useReducedMotion();
  const focused = useIsFocused();
  const [awake, setAwake] = useState(true);
  const [drawing, setDrawing] = useState<Drawing | null>(null);
  const motion = useRef({
    turn: 0.7, speed: IDLE, time: 0, formed: 0, models: 0, held: false, /** Dragged since it was last told where to face. */ free: false,
    focus: { ...WHOLE }, paint: null as Float32Array | null, still: null as (() => void) | null, wake: null as (() => void) | null,
    /** Seconds since it last woke up, and how much of its swaying it does, from 0 to 1. */ up: 0, sway: 0, /** How fast it turned a moment ago, and how what's in the glass leans over and rocks because of it. */ spin: 0, wave: 0, rock: 0,
  });

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setAwake(s === 'active'));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!drawing) return;
    drawing.load(model);
    motion.current.formed = 0;
    if (model) motion.current.models++;
  }, [drawing, model]);

  useEffect(() => {
    motion.current.free = false;
  }, [facing]);

  useEffect(() => {
    if (!drawing || reduced === null) return;
    drawing.colors(back, accent);
    const m = motion.current;
    const wanted = flatten(paint);
    if (reduced) {
      if (facing !== null && !m.free) m.turn = facing;
      m.still = () => drawing.draw({ time: 0, formed: 1, turn: m.turn, tilt, paint: wanted, focus, wave: 0 });
      return m.still();
    }
    m.still = null;
    // Whatever can be filled starts out empty.
    m.paint ??= flatten(paint, true);
    if (!focused || !awake || paused) return;
    const colors = m.paint;
    let before = 0;
    let id = 0;
    const frame = (now: number) => {
      id = requestAnimationFrame(frame);
      if (before && now - before < FRAME) return;
      // After a pause, carry on from where it stopped.
      const dt = before ? Math.min((now - before) / 1000, 0.05) : 0;
      before = now;
      m.time += dt;
      m.up += dt;
      m.formed = Math.min(m.formed + dt / (m.models > 1 ? 1.2 : 2), 1);
      const ease = (rate: number) => Math.min(dt * rate, 1);
      const [full, turned] = [colors[3], m.turn];
      for (let i = 0; i < colors.length; i++) colors[i] += (wanted[i] - colors[i]) * (wanted[i] < FILL ? ease(7) : m.formed > 0.8 ? ease(2.6) : 0);
      m.sway += ((m.up < rest - 2 ? 1 : 0) - m.sway) * ease(2.5);
      m.focus.y += (focus.y - m.focus.y) * ease(4);
      m.focus.zoom += (focus.zoom - m.focus.zoom) * ease(4);
      if (!m.held) {
        if (facing !== null && !m.free) {
          const off = facing + Math.sin(m.time * 0.8) * 0.16 * m.sway - m.turn;
          // The short way round.
          m.turn += (off - Math.round(off / (Math.PI * 2)) * Math.PI * 2) * ease(5);
        } else {
          m.turn += m.speed * dt;
          m.speed += ((facing === null ? IDLE : 0) - m.speed) * ease(1.4); // A flick eases back to the idle turn.
          if (returns && Math.abs(m.speed) < 0.6) m.free = false;
        }
      }
      if (model?.bowl && dt) {
        // It stays behind when the glass starts to turn, or is stirred by what's poured in, and rocks until it settles.
        const spin = (m.turn - turned) / dt;
        m.rock += (spin - m.spin) * 0.05 + (Math.min((Math.abs(colors[3] - full) / dt) * 30, 8) - m.wave * 120 - m.rock * 2.4) * dt;
        m.wave = Math.max(-0.28, Math.min(0.28, m.wave + m.rock * dt));
        m.spin = spin;
      }
      drawing.draw({ time: m.time, formed: m.formed, turn: m.turn, tilt: tilt + Math.sin(m.time * 0.6) * tilt * 0.25 * m.sway, paint: colors, focus: m.focus, wave: m.wave });
      if (m.up > rest && !m.held && !m.free) {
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
  }, [drawing, reduced, focused, awake, paused, back, accent, paint, facing, focus, tilt, model, returns, rest]);

  // eslint-disable-next-line react-hooks/refs -- Only read once a finger moves, never while drawing the screen.
  const [pan] = useState(() => {
    let from = 0;
    let notch = 0;
    return PanResponder.create({
      // Only sideways drags, so the page still scrolls.
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderGrant: () => {
        const m = motion.current;
        from = m.turn;
        notch = Math.round(from / EIGHTH);
        m.held = true;
        m.free = true;
        m.wake?.();
      },
      onPanResponderMove: (_, g) => {
        const m = motion.current;
        m.turn = from + g.dx * 0.012;
        // A click every eighth of a turn, firmer when it's square on.
        const next = Math.round(m.turn / EIGHTH);
        if (next !== notch) tick(next % 2 === 0);
        notch = next;
        m.still?.();
      },
      onPanResponderRelease: (_, g) => {
        const m = motion.current;
        m.held = false;
        m.speed = Math.max(-12, Math.min(12, g.vx * 12));
        m.wake?.();
      },
      onPanResponderTerminate: () => {
        const m = motion.current;
        m.held = false;
        m.wake?.();
      },
    });
  });

  const drawn = Math.min(size * LARGER, WIDEST);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width: size, height: size, overflow: 'hidden' }}
      {...(draggable ? pan.panHandlers : { pointerEvents: 'none' as const })}>
      <GLView style={{ width: drawn, height: drawn, margin: (size - drawn) / 2, transform: [{ scale: size / drawn }] }} onContextCreate={(gl) => {
        const ready = prepare(gl);
        if (ready) setDrawing(ready);
        else onFail?.();
      }} />
    </View>
  );
}
