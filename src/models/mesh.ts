// 3D models are meshes of small triangles. Pure maths, so it can be tested in Node. The inner loops use plain numbers
// instead of arrays and closures, which take many times longer on a phone.

/** Numbers per corner: x, y, z, part, then which way it faces and how much light reaches it, then `edge`, `u`, its finish and `v`. */
export const STRIDE = 12;
export type Vec = readonly [x: number, y: number, z: number];

/** What a surface is made of, which decides how light plays on it. */
export const finishes = {
  skin: 0, /** `edge` is the distance to the next muscle and `u` counts its fibres. */ muscle: 1, metal: 2,
  /** Metal with a raised diamond grip, laid out by `u` and `v`. */ grip: 3, rubber: 4, paint: 5,
  /** Lights up once its part is filled as far as `u`. */ bead: 6, /** Clear, with something inside as far as its part is filled. */ glass: 7,
} as const;

export type Model = {
  /** Two models with the same key are the same. */
  key: string;
  corners: Float32Array;
  /** Three corners for every triangle. */
  faces: Uint16Array;
  /** Tips the model over a little, for things that look flat when upright. */
  lean?: boolean;
  /** For part 0 made of glass: how high it can be filled, and how wide it is inside at a height. */
  bowl?: { low: number; high: number; wide: (y: number) => number };
};

/** A corner of an outline: how far along the axis, how far from it, how round the corner is, and how much light gets there. */
export type Bend = [along: number, radius: number, round?: number, open?: number];
/** A cross-section, step by step: where each step is, which way it faces, how far that side lies from the middle, and the angle. */
type Section = { x: number; y: number; nx: number; ny: number; far: number; around: number }[];

const TURN = Math.PI * 2;
export const circle = (steps: number): Section => Array.from({ length: steps + 1 }, (_, i) => {
  const around = (i / steps) * TURN;
  const x = Math.cos(around);
  const y = Math.sin(around);
  return { x, y, nx: x, ny: y, far: 1, around };
});

/** Flat sides with rounded corners, which are 1 from the middle. `first` is where the first corner is. */
export const polygon = (sides: number, round: number, first = 0, fine = 3): Section => {
  const steps: Section = [];
  const each = TURN / sides;
  const inner = 1 - round / Math.cos(each / 2);
  for (let corner = 0; corner <= sides; corner++) {
    const middle = first + corner * each;
    // The last corner only closes the loop.
    for (let k = 0; k <= (corner === sides ? 0 : fine); k++) {
      const a = middle + (k / fine - 0.5) * each;
      const nx = Math.cos(a);
      const ny = Math.sin(a);
      const x = Math.cos(middle) * inner + nx * round;
      const y = Math.sin(middle) * inner + ny * round;
      steps.push({ x, y, nx, ny, far: x * nx + y * ny, around: Math.atan2(y, x) + (corner === sides ? TURN : 0) });
    }
  }
  return steps;
};
/** Six flat sides, one of them at the bottom. */
export const hexagon = (round = 0.16) => polygon(6, round);

/** A place on a smooth curve through every one of some points (Catmull-Rom), as `t` goes from 0 to 1. */
export function curve(points: readonly (readonly number[])[], t: number): number[] {
  const at = t * (points.length - 1);
  const i = Math.min(Math.floor(at), points.length - 2);
  const f = at - i;
  const [a, b, c, d] = [points[Math.max(i - 1, 0)], points[i], points[i + 1], points[Math.min(i + 2, points.length - 1)]];
  return b.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * f * f + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * f * f * f));
}

/** A ring of an outline, with which way it faces along the axis (`a`) and away from it (`n`). */
type Ring = { along: number; radius: number; a: number; n: number; open: number };

const EIGHTHS = circle(8);

/** The part of a flat face on one side of a height. */
const cutAt = (keep: 1 | -1) => (points: Vec[], height: number): Vec[] => (Math.abs(height) === Infinity ? points : points.flatMap((p, i) => {
  const q = points[(i + 1) % points.length];
  const [from, to] = [(p[1] - height) * keep, (q[1] - height) * keep];
  const t = from / (from - to);
  const crossing: Vec[] = from * to < 0 ? [[p[0] + (q[0] - p[0]) * t, height, p[2] + (q[2] - p[2]) * t]] : [];
  return from >= 0 ? [p, ...crossing] : crossing;
}));
const [above, below] = [cutAt(1), cutAt(-1)];

type Spot = readonly [x: number, y: number];
/** Cuts a flat outline, which may have dents, into triangles. It takes off one corner after another. */
function triangles(outline: Spot[]): Spot[][] {
  const left = [...outline];
  const side = (a: Spot, b: Spot, c: Spot) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const out: Spot[][] = [];
  while (left.length > 3) {
    const at = left.findIndex((b, i) => {
      const [a, c] = [left[(i + left.length - 1) % left.length], left[(i + 1) % left.length]];
      return side(a, b, c) > 0 && !left.some((p) => p !== a && p !== b && p !== c && side(a, b, p) >= 0 && side(b, c, p) >= 0 && side(c, a, p) >= 0);
    });
    if (at < 0) break;
    out.push([left[(at + left.length - 1) % left.length], left[at], left[(at + 1) % left.length]]);
    left.splice(at, 1);
  }
  return [...out, left];
}

/** Collects triangles. `part` and `finish` apply to whatever is added next. */
export class Shape {
  part = 0;
  finish: keyof typeof finishes = 'metal';
  /** Swaps left and right, to build a pair of things once. */
  mirror = false;
  /** Moves everything up by this much, after making it this many times as large. */
  up = 0;
  size = 1;
  /** Where the part being built sits, as three rows that turn it and then move it. */
  private pose: number[] | null = null;
  private corners = new Float32Array(4096 * STRIDE);
  private count = 0;
  private readonly faces: number[] = [];

  private corner(x: number, y: number, z: number, nx: number, ny: number, nz: number, open: number, u = 0, v = 0) {
    let at = this.count * STRIDE;
    if (at === this.corners.length) {
      const bigger = new Float32Array(at * 2);
      bigger.set(this.corners);
      this.corners = bigger;
    }
    const c = this.corners;
    const s = this.mirror ? -1 : 1;
    if (this.pose) {
      const m = this.pose;
      [x, y, z] = [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]];
      [nx, ny, nz] = [m[0] * nx + m[1] * ny + m[2] * nz, m[4] * nx + m[5] * ny + m[6] * nz, m[8] * nx + m[9] * ny + m[10] * nz];
    }
    c[at++] = x * s * this.size; c[at++] = y * this.size + this.up; c[at++] = z * this.size; c[at++] = this.part;
    c[at++] = nx * s; c[at++] = ny; c[at++] = nz; c[at++] = open;
    c[at++] = 9; c[at++] = u; c[at++] = finishes[this.finish]; c[at] = v;
    this.count++;
  }

  /** Joins the corners added last, which came row by row, into a sheet. */
  private weave(rows: number, columns: number) {
    let at = this.count - rows * columns;
    const { faces } = this;
    for (let r = 1; r < rows; r++, at++) {
      for (let c = 1; c < columns; c++, at++) faces.push(at, at + 1, at + columns, at + 1, at + columns + 1, at + columns);
    }
  }

  /** Builds something around 0, then turns it about x, y and z, in that order, and puts it in its place. */
  posed([x, y, z]: Vec, [rx, ry, rz]: Vec, build: () => void) {
    const [a, b, c, d, e, f] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)];
    this.pose = [e * c, e * d * b - f * a, e * d * a + f * b, x, f * c, f * d * b + e * a, f * d * a - e * b, y, -d, c * b, c * a, z];
    build();
    this.pose = null;
  }

  /** A block or a pebble: half its size each way, and `square`, from 2 for an egg to 8 for a box with soft edges. */
  block([x, y, z]: Vec, [a, b, c]: Vec, square = 5, [rows, columns] = [22, 44]) {
    const { part } = this;
    // Steps are smallest where it bends most.
    const bent = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / square);
    this.sheet(rows, columns, (r, k) => {
      const up = ((r / rows) * (1 - 2e-7) + 1e-7 - 0.5) * Math.PI;
      // The last step has to end exactly where the first one began.
      const around = ((k % columns) / columns) * TURN;
      const out = bent(Math.cos(up));
      return [x + a * out * bent(Math.sin(around)), y + b * bent(Math.sin(up)), z + c * out * bent(Math.cos(around))];
    }, () => 1, () => part);
  }

  /** Runs an outline around an axis, as on a lathe. The cross-section doesn't have to be round. `cuts` are places along the axis where the part changes. */
  turn(outline: Bend[], section: Section, { axis = 'x', cuts = [], partAt }: { axis?: 'x' | 'y' | 'z'; cuts?: number[]; partAt?: (along: number) => number } = {}) {
    // Which way each straight piece faces.
    const facing = outline.slice(1).map(([a, r], i) => {
      const [da, dr] = [a - outline[i][0], r - outline[i][1]];
      const l = Math.hypot(da, dr) || 1;
      return { a: -dr / l, n: da / l };
    });
    const strips: Ring[][] = [[]];
    outline.forEach(([along, radius, round = 0, open = 1], i) => {
      const [before, after] = [facing[i - 1], facing[i]];
      const strip = strips[strips.length - 1];
      if (!before || !after) return void strip.push({ along, radius, ...(before ?? after), open });
      if (!round) {
        // A sharp corner: each side keeps its own shading.
        strip.push({ along, radius, ...before, open });
        return void strips.push([{ along, radius, ...after, open }]);
      }
      const reach = ([a, r]: Bend) => {
        const l = Math.hypot(a - along, r - radius) || 1;
        const t = Math.min(round, l * 0.49) / l;
        return [along + (a - along) * t, radius + (r - radius) * t];
      };
      const [from, to] = [reach(outline[i - 1]), reach(outline[i + 1])];
      const steps = Math.max(2, Math.round(Math.acos(Math.max(-1, Math.min(1, before.a * after.a + before.n * after.n))) / 0.45));
      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        const bend = (a: number, b: number, c: number) => (1 - t) ** 2 * a + 2 * t * (1 - t) * b + t * t * c;
        const [a, n] = [before.a * (1 - t) + after.a * t, before.n * (1 - t) + after.n * t];
        const l = Math.hypot(a, n) || 1;
        strip.push({ along: bend(from[0], along, to[0]), radius: bend(from[1], radius, to[1]), a: a / l, n: n / l, open });
      }
    });
    for (const strip of strips) {
      let piece = [strip[0]];
      for (let i = 1; i < strip.length; i++) {
        const [from, to] = [strip[i - 1], strip[i]];
        const between = cuts.map((c) => (c - from.along) / (to.along - from.along)).filter((t) => t > 0.001 && t < 0.999).sort((x, y) => x - y);
        for (const t of between) {
          const mix = (key: keyof Ring) => from[key] + (to[key] - from[key]) * t;
          const cut = { along: mix('along'), radius: mix('radius'), a: mix('a'), n: mix('n'), open: mix('open') };
          this.spin([...piece, cut], section, axis, partAt);
          piece = [cut];
        }
        piece.push(to);
      }
      this.spin(piece, section, axis, partAt);
    }
  }

  private spin(rings: Ring[], section: Section, axis: 'x' | 'y' | 'z', partAt?: (along: number) => number) {
    if (partAt) this.part = partAt((rings[0].along + rings[1].along) / 2);
    for (const { along, radius, a, n, open } of rings) {
      for (let i = 0; i < section.length; i++) {
        const s = section[i];
        const over = a * s.far;
        const l = Math.sqrt(over * over + n * n) || 1;
        if (axis === 'x') this.corner(along, s.y * radius, s.x * radius, over / l, (s.ny * n) / l, (s.nx * n) / l, open, s.around * radius, along);
        else if (axis === 'y') this.corner(s.y * radius, along, s.x * radius, (s.ny * n) / l, over / l, (s.nx * n) / l, open);
        else this.corner(s.x * radius, s.y * radius, along, (s.nx * n) / l, (s.ny * n) / l, over / l, open);
      }
    }
    this.weave(rings.length, section.length);
  }

  /** Any smooth sheet, given where each of its corners is. It works out for itself which way it faces. */
  sheet(rows: number, columns: number, at: (row: number, column: number) => Vec, open: (row: number, column: number) => number, partAt: (y: number) => number) {
    const step = 0.01;
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= columns; c++) {
        const here = at(r, c);
        const [e, w, n, s] = [at(r, c + step), at(r, c - step), at(r + step, c), at(r - step, c)];
        const [ax, ay, az] = [e[0] - w[0], e[1] - w[1], e[2] - w[2]];
        const [bx, by, bz] = [n[0] - s[0], n[1] - s[1], n[2] - s[2]];
        const [nx, ny, nz] = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
        const l = Math.hypot(nx, ny, nz);
        this.part = partAt(here[1]);
        this.corner(here[0], here[1], here[2], nx / l, ny / l, nz / l, open(r, c));
      }
    }
    this.weave(rows + 1, columns + 1);
  }

  /** A bent rod in the plane that faces us, through places given with their thickness. */
  rod(places: [x: number, y: number, thick: number][], section: Section, partAt: (y: number) => number) {
    places.forEach(([x, y, thick], i) => {
      const [before, after] = [places[Math.max(i - 1, 0)], places[Math.min(i + 1, places.length - 1)]];
      const l = Math.hypot(after[0] - before[0], after[1] - before[1]) || 1;
      const nx = (after[1] - before[1]) / l;
      const ny = -(after[0] - before[0]) / l;
      this.part = partAt(y);
      for (const s of section) this.corner(x + nx * s.x * thick, y + ny * s.x * thick, s.y * thick, nx * s.x, ny * s.x, s.y, 1);
    });
    this.weave(places.length, section.length);
  }

  ball(x: number, y: number, radius: number, section: Section, partAt: (y: number) => number, u = 0, rows = 9, z = 0) {
    for (let r = 0; r <= rows; r++) {
      const up = Math.cos((r / rows) * Math.PI);
      const out = Math.sin((r / rows) * Math.PI);
      this.part = partAt(y + up * radius);
      for (const s of section) this.corner(x + s.x * out * radius, y + up * radius, z + s.y * out * radius, s.x * out, up, s.y * out, 1, u);
    }
    this.weave(rows + 1, section.length);
  }

  /** A small raised dot at a place, facing `(ox, oy, oz)`, which must be 1 long. */
  dot(x: number, y: number, z: number, ox: number, oy: number, oz: number, radius: number, height: number) {
    // Two directions along the surface.
    const l = Math.hypot(ox, oz);
    const sx = l ? oz / l : 1;
    const sz = l ? -ox / l : 0;
    const [ux, uy, uz] = [oy * sz, oz * sx - ox * sz, -oy * sx];
    for (let ring = 0; ring < 3; ring++) {
      const r = ring === 0 ? radius : ring === 1 ? radius * 0.78 : 0;
      const h = ring === 0 ? 0 : ring === 1 ? height : height * 1.1;
      const flat = ring === 0 ? 0.24 : ring === 1 ? 0.98 : 1;
      const slope = Math.sqrt(1 - flat * flat);
      for (let i = 0; i <= 8; i++) {
        const cos = EIGHTHS[i].x;
        const sin = EIGHTHS[i].y;
        const dx = sx * cos + ux * sin;
        const dy = uy * sin;
        const dz = sz * cos + uz * sin;
        this.corner(x + dx * r + ox * h, y + dy * r + oy * h, z + dz * r + oz * h, dx * slope + ox * flat, dy * slope + oy * flat, dz * slope + oz * flat, 1);
      }
    }
    this.weave(3, 9);
  }

  /** Raised lettering. `place` says where on the model a spot of the text goes, and `lift` how far it stands out. */
  print(strokes: (readonly [x: number, y: number])[][], half: number, lift: number, place: (x: number, y: number, up: number) => Vec) {
    // Across a stroke: how far out, how high, and how much it faces up. The edges slope.
    const profile = [[-1, 0, 0.3], [-0.8, 1, 1], [0.8, 1, 1], [1, 0, 0.3]];
    const step = 1e-4;
    const towards = (from: Vec, to: Vec): Vec => {
      const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
      const l = Math.hypot(d[0], d[1], d[2]);
      return [d[0] / l, d[1] / l, d[2] / l];
    };
    for (const points of strokes) {
      const last = points.length - 1;
      const loop = Math.hypot(points[0][0] - points[last][0], points[0][1] - points[last][1]) < 1e-6;
      // `end` is -1 or 1 where a stroke slopes down to its start or its end.
      const row = (x: number, y: number, tx: number, ty: number, end: number) => {
        const here = place(x, y, 0);
        const up = towards(here, place(x, y, step));
        const side = towards(here, place(x - ty * step, y + tx * step, 0));
        const along = towards(here, place(x + tx * step, y + ty * step, 0));
        for (const [out, high, flat] of profile) {
          const [x1, y1, z1] = place(x - ty * out * half, y + tx * out * half, end ? 0 : high * lift);
          const [facing, other, sign] = end ? [0.3, along, end] : [flat, side, Math.sign(out)];
          const slope = Math.sqrt(1 - facing * facing) * sign;
          const [nx, ny, nz] = [up[0] * facing + other[0] * slope, up[1] * facing + other[1] * slope, up[2] * facing + other[2] * slope];
          // On a round surface, up and sideways aren't quite square to each other.
          const l = Math.hypot(nx, ny, nz);
          this.corner(x1, y1, z1, nx / l, ny / l, nz / l, 1);
        }
      };
      let rows = 0;
      points.forEach(([x, y], i) => {
        const before = points[i ? i - 1 : loop ? last - 1 : 0];
        const after = points[i < last ? i + 1 : loop ? 1 : last];
        const l = Math.hypot(after[0] - before[0], after[1] - before[1]);
        const [tx, ty] = [(after[0] - before[0]) / l, (after[1] - before[1]) / l];
        const end = loop ? 0 : i === 0 ? -1 : i === last ? 1 : 0;
        const inside = half * 0.2 * end;
        if (end < 0) row(x, y, tx, ty, end);
        row(x - tx * inside, y - ty * inside, tx, ty, 0);
        if (end > 0) row(x, y, tx, ty, end);
        rows += end ? 2 : 1;
      });
      this.weave(rows, profile.length);
    }
  }

  /** One flat face without dents, however many corners it has. `cuts` are the heights where the part changes. */
  face(points: Vec[], { cuts = [], partAt }: { cuts?: number[]; partAt?: (y: number) => number } = {}) {
    let [nx, ny, nz] = [0, 0, 0];
    points.forEach(([x, y, z], i) => {
      const [a, b, c] = points[(i + 1) % points.length];
      nx += (y - b) * (z + c);
      ny += (z - c) * (x + a);
      nz += (x - a) * (y + b);
    });
    const l = Math.hypot(nx, ny, nz) || 1;
    for (let i = 0; i <= cuts.length; i++) {
      const piece = below(above(points, cuts[i - 1] ?? -Infinity), cuts[i] ?? Infinity);
      if (piece.length < 3) continue;
      if (partAt) this.part = partAt(piece.reduce((n, p) => n + p[1], 0) / piece.length);
      for (let k = 2; k < piece.length; k++) this.faces.push(this.count, this.count + k - 1, this.count + k);
      for (const [x, y, z] of piece) this.corner(x, y, z, nx / l, ny / l, nz / l, 1);
    }
  }

  /** Something flat cut out of a thick plate, such as a lightning bolt, with sloping edges. The outline goes round anticlockwise. */
  plate(outline: (readonly [x: number, y: number])[], half: number, slope: number, bands: Parameters<Shape['face']>[1] = {}) {
    const count = outline.length;
    const inner = outline.map(([x, y], i) => {
      const [before, after] = [outline[(i + count - 1) % count], outline[(i + 1) % count]];
      const [l1, l2] = [Math.hypot(x - before[0], y - before[1]), Math.hypot(after[0] - x, after[1] - y)];
      const [ax, ay, bx, by] = [(before[1] - y) / l1, (x - before[0]) / l1, (y - after[1]) / l2, (after[0] - x) / l2];
      const reach = slope / (1 + ax * bx + ay * by);
      return [x + (ax + bx) * reach, y + (ay + by) * reach] as const;
    });
    const edge = half - slope * 0.7;
    for (const side of [1, -1]) {
      const add = (points: Vec[]) => this.face(side > 0 ? points : points.toReversed(), bands);
      for (const corners of triangles(inner)) add(corners.map(([x, y]): Vec => [x, y, half * side]));
      outline.forEach(([x, y], i) => {
        const next = (i + 1) % count;
        add([[x, y, edge * side], [...outline[next], edge * side], [...inner[next], half * side], [...inner[i], half * side]]);
      });
    }
    outline.forEach(([x, y], i) => {
      const [a, b] = outline[(i + 1) % count];
      this.face([[x, y, -edge], [a, b, -edge], [a, b, edge], [x, y, edge]], bands);
    });
  }

  done(key: string, lean = false): Model {
    return { key, corners: this.corners.slice(0, this.count * STRIDE), faces: new Uint16Array(this.faces), lean };
  }
}

/** Builds a model the first time it's asked for, and keeps it until it's asked for with other numbers. */
export function kept<Of extends unknown[]>(build: (...of: Of) => Model) {
  let key: string;
  let model: Model;
  return (...of: Of) => {
    const now = JSON.stringify(of);
    if (now !== key) [key, model] = [now, build(...of)];
    return model;
  };
}

/** The app's logo: a W made of dots, 1 apart, with its middle at 0. */
export const logo: [x: number, y: number][] = ['#...#', '#...#', '#.#.#', '#.#.#', '.#.#.']
  .flatMap((row, r) => [...row].flatMap((c, i): [number, number][] => (c === '#' ? [[i - 2, 2 - r]] : [])));

/** Numbers per speck: x, y, z, part, then which way it faces and how much light reaches it. */
export const SPECK = 8;
/** Every model turns into the same number of specks, so one can flow into another. */
export const SPECKS = 6000;
/** Specks spread evenly over a model, from which it gathers itself. */
export function specks({ corners, faces }: Model): Float32Array {
  const out = new Float32Array(SPECKS * SPECK);
  // The same numbers every time, so a model never looks different between visits.
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const count = faces.length / 3;
  const totals = new Float32Array(count);
  let total = 0;
  for (let f = 0; f < count; f++) {
    const a = faces[f * 3] * STRIDE;
    const b = faces[f * 3 + 1] * STRIDE;
    const c = faces[f * 3 + 2] * STRIDE;
    const ax = corners[a];
    const ay = corners[a + 1];
    const az = corners[a + 2];
    const ux = corners[b] - ax;
    const uy = corners[b + 1] - ay;
    const uz = corners[b + 2] - az;
    const vx = corners[c] - ax;
    const vy = corners[c + 1] - ay;
    const vz = corners[c + 2] - az;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    total += Math.sqrt(nx * nx + ny * ny + nz * nz);
    totals[f] = total;
  }
  let f = 0;
  for (let i = 0; i < SPECKS; i++) {
    const wanted = ((i + random()) / SPECKS) * total;
    while (f < count - 1 && totals[f] < wanted) f++;
    const s = Math.sqrt(random());
    const t = random();
    const kb = s * (1 - t);
    const kc = s * t;
    const ka = 1 - s;
    const a = faces[f * 3] * STRIDE;
    const b = faces[f * 3 + 1] * STRIDE;
    const c = faces[f * 3 + 2] * STRIDE;
    const at = i * SPECK;
    for (let k = 0; k < SPECK; k++) out[at + k] = corners[a + k] * ka + corners[b + k] * kb + corners[c + k] * kc;
    out[at + 3] = corners[a + 3];
  }
  return out;
}
