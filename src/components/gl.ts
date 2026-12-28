import { Platform } from 'react-native';
import type { ExpoWebGLRenderingContext } from 'expo-gl';
import { light } from '@/lib/device';
import { PARTS } from '@/models/shader';

// What drawing one 3D model and drawing a whole shelf of them have in common.

/** Phones with 120 Hz screens would otherwise draw twice as often for no visible gain. Light phones draw 30 times a second. */
export const FRAME = light ? 28 : 10;
/** Android can't smooth the edges of what it draws, so there it is drawn larger and shrunk to fit. */
export const LARGER = Platform.OS === 'android' ? 1.6 : 1;

export const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];

/** Colours for each part of a model, in order. `glow` dims or lifts a part, and is 1 when left out. Beads and glass have `fill` instead: how full they are, from 0 to 1. */
export type Paint = { color: string; glow?: number; fill?: number }[];
/** The shader is told how full a part is with this added, which no brightness ever reaches. */
export const FILL = 2;
export const flatten = (paint: Paint, empty = false) => {
  const out = new Float32Array(PARTS * 4);
  for (let i = 0; i < PARTS; i++) {
    const { color, glow = 1, fill } = paint[Math.min(i, paint.length - 1)];
    out.set([...rgb(color), fill === undefined ? glow : FILL + (empty ? 0 : fill)], i * 4);
  }
  return out;
};

export function compile(gl: ExpoWebGLRenderingContext, source: { vertex: string; fragment: string }) {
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
