/// <reference types="node" />
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { programs } from '../src/data/programs.ts';
import { topSets, weeksOfSets } from '../src/lib/progress.ts';
import { bestsIn, bestsOf, lastTime, timesDone } from '../src/lib/records.ts';
import { muscleNames, type Muscle, type Session } from '../src/lib/training.ts';
import { levels, metals as prizeMetals, prizes } from '../src/lib/trophies.ts';
import { apple, applePaint } from '../src/models/apple.ts';
import { barbell, barbellPaint, loadBar, plateText, racks } from '../src/models/barbell.ts';
import { beadPaint, beads, lit } from '../src/models/beads.ts';
import { assemble, behind, bodyParts, closeUp, OTHER, type HalfBody } from '../src/models/body.ts';
import { bottle, bottlePaint } from '../src/models/bottle.ts';
import { bowl, bowlPaint } from '../src/models/bowl.ts';
import { calendar, calendarPaint } from '../src/models/calendar.ts';
import { camera, cameraPaint } from '../src/models/camera.ts';
import { can, canPaint } from '../src/models/can.ts';
import { clock, clockPaint } from '../src/models/clock.ts';
import { dumbbell, dumbbellPaint } from '../src/models/dumbbell.ts';
import { campfire, campfirePaint } from '../src/models/flame.ts';
import { gem, gemPaint } from '../src/models/gem.ts';
import { heart, heartPaint } from '../src/models/heart.ts';
import { looseKettlebell, looseKettlebellPaint } from '../src/models/kettlebell.ts';
import { HALF, lettering } from '../src/models/letters.ts';
import { mat, matPaint } from '../src/models/mat.ts';
import { medal, medalPaint, metals } from '../src/models/medal.ts';
import { finishes, kept, logo, SPECK, SPECKS, specks, STRIDE, type Model } from '../src/models/mesh.ts';
import { trail, trailPaint } from '../src/models/mountain.ts';
import { podium, podiumPaint } from '../src/models/podium.ts';
import { prizePaint, shapes } from '../src/models/prizes.ts';
import { rack, rackPaint } from '../src/models/rack.ts';
import { robot, robotPaint } from '../src/models/robot.ts';
import { rocket, rocketPaint } from '../src/models/rocket.ts';
import { scale, scalePaint } from '../src/models/scale.ts';
import { PARTS } from '../src/models/shader.ts';
import { stairs, stairsPaint } from '../src/models/stairs.ts';
import { BASE, BOTTOM, BRIGHT, LEVELS, NAME, TOP, TRIM } from '../src/models/stand.ts';
import { target, targetPaint } from '../src/models/target.ts';

const LB = 2.20462;
const body = assemble(JSON.parse(readFileSync(new URL('../src/data/body.json', import.meta.url), 'utf8')) as HalfBody);
const cornersOf = ({ corners }: Model) => Array.from({ length: corners.length / STRIDE }, (_, i) => corners.subarray(i * STRIDE, (i + 1) * STRIDE));
const partsOf = (model: Model) => new Set(cornersOf(model).map((c) => c[3]));
/** How far towards the edge of its picture, at 1, a model gets in a whole turn. The same sums as in the shader. */
const reach = ({ corners, lean }: Model, tilt: number) => {
  let most = 0;
  for (let i = 0; i < corners.length; i += STRIDE) {
    for (let k = 0; k < 24; k++) {
      const turn = (k / 24) * Math.PI * 2;
      const x = corners[i] * Math.cos(turn) + corners[i + 2] * Math.sin(turn);
      const away = corners[i + 2] * Math.cos(turn) - corners[i] * Math.sin(turn);
      const y = corners[i + 1] * Math.cos(tilt) - away * Math.sin(tilt);
      const size = 2.4 / (3.6 - corners[i + 1] * Math.sin(tilt) - away * Math.cos(tilt));
      most = Math.max(most, Math.abs(lean ? x * 0.88 - y * 0.47 : x) * size, Math.abs(lean ? x * 0.47 + y * 0.88 : y) * size);
    }
  }
  return most;
};

test('every model is in view, lit the right way and has parts the shader can colour', () => {
  const all = [dumbbell(), body, ...prizes.flatMap((kind) => [1, 5].map((i) => shapes[kind](String(levels[kind][i])))), beads(), apple(), bottle(8), ...[0, 7, 64, 85, 100].map((score) => medal(score)), ...[0, 20, 22.5, 60, 142.5, 300, 500].map((kg) => barbell(loadBar(kg, 'kg'), 'kg')), barbell(loadBar(140, 'lb'), 'lb'), barbell(loadBar(500, 'lb'), 'lb'),
    rocket(), campfire(), trail(), looseKettlebell(), heart(), mat(), scale('82.5', 'KG'), scale('330.7', 'LB'), stairs(6), stairs(12), robot(), bowl(), podium(), target(), gem(), camera(), rack(), can(), clock(0), clock(1105),
    calendar(0, 28, 1, []), calendar(6, 31, 31, Array.from({ length: 31 }, (_, i) => i + 1))];
  for (const model of all) {
    const corners = cornersOf(model);
    // Faces point at corners with 16 bits, which every phone can draw.
    assert.ok(corners.length > 200 && corners.length < 65536, `${model.key}: ${corners.length} corners`);
    assert.equal(model.faces.length % 3, 0);
    const edge = reach(model, model.lean ? 0.32 : 0.09);
    assert.ok(edge > 0.7 && edge < 0.99, `${model.key}: reaches ${edge}`);
    for (const [x, y, z, part, nx, ny, nz, open, edge, , finish] of corners) {
      assert.ok(Math.hypot(x, y, z) < 1.7, `${model.key}: ${[x, y, z]}`);
      assert.ok(Number.isInteger(part) && part >= 0 && part < PARTS, `${model.key}: part ${part}`);
      assert.ok(Math.abs(Math.hypot(nx, ny, nz) - 1) < 0.02, `${model.key}: faces ${[nx, ny, nz]}`);
      assert.ok(open >= 0 && open <= 1 && edge >= 0, `${model.key}: light ${open}, edge ${edge}`);
      assert.ok(Object.values(finishes).includes(finish as 0), `${model.key}: finish ${finish}`);
    }
    // The way a triangle is lit has to match the way it really lies.
    let odd = 0;
    for (let i = 0; i < model.faces.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => corners[model.faces[i + k]]);
      const [u, v] = [[0, 1, 2].map((k) => b[k] - a[k]), [0, 1, 2].map((k) => c[k] - a[k])];
      const flat = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const size = Math.hypot(...flat);
      const lit = [4, 5, 6].map((k) => a[k] + b[k] + c[k]);
      if (size > 1e-6 && Math.abs(flat[0] * lit[0] + flat[1] * lit[1] + flat[2] * lit[2]) < 0.4 * size * Math.hypot(...lit)) odd++;
    }
    assert.ok(odd < model.faces.length / 3 / 100, `${model.key}: ${odd} triangles lit from the wrong side`);
  }
  // Every part gets a colour of its own.
  const rings = [0.4, 1, 0].map((progress) => ({ progress, color: '#F0322B' }));
  for (const [model, paint] of [
    [dumbbell(), dumbbellPaint('#F0322B')], [barbell(loadBar(60, 'kg'), 'kg'), barbellPaint('kg')], [barbell(loadBar(60, 'lb'), 'lb'), barbellPaint('lb')], ...prizes.map((kind) => [shapes[kind]('10'), prizePaint(kind, '#F2BE4A', 0.4, '#F0322B')] as const),
    [beads(), beadPaint(rings)], [apple(), applePaint(0.4, '#F0322B')], [bottle(8), bottlePaint(0.4, '#F0322B')], [medal(64), medalPaint(64, metals.Fair, '#F0322B')],
    [rocket(), rocketPaint('#F0322B')], [campfire(), campfirePaint(0.4)], [trail(), trailPaint(0.4, '#F0322B')], [looseKettlebell(), looseKettlebellPaint('#F0322B')], [heart(), heartPaint],
    [mat(), matPaint('#F0322B')], [scale('82.5', 'KG'), scalePaint('#F0322B')], [stairs(12), stairsPaint([], '#F0322B')], [robot(), robotPaint('#F0322B')],
    [bowl(), bowlPaint('#F0322B')], [podium(), podiumPaint], [target(), targetPaint('#F0322B')], [gem(), gemPaint('#F0322B', '#4C93FF')], [camera(), cameraPaint('#F0322B', '#4C93FF')], [rack(), rackPaint(['#F0322B'])],
    [can(), canPaint('#F0322B', '#4C93FF', '#35C26B')], [clock(600), clockPaint('#F0322B', '#F5C518')], [calendar(1, 31, 28, [2, 4]), calendarPaint('#F0322B', '#4C93FF')],
  ] as const) assert.ok(paint.length <= PARTS && Math.max(...partsOf(model)) < paint.length, model.key);
});

test('a model is only built again for other numbers', () => {
  let built = 0;
  const make = kept((n: number, unit: string) => {
    built++;
    return { ...beads(), key: `${n}${unit}` };
  });
  assert.equal(make(1, 'kg'), make(1, 'kg'));
  assert.equal(built, 1);
  assert.deepEqual([make(2, 'kg').key, make(2, 'lb').key, make(1, 'kg').key], ['2kg', '2lb', '1kg']);
  assert.equal(built, 4);
  assert.equal(medal(64), medal(64));
  assert.notEqual(medal(64).key, medal(65).key);
});

test('the rings light up with progress, and only fill completely at the goal', () => {
  assert.deepEqual([0, -1, 0.001, 0.5, 0.999, 1, 2].map((p) => lit(p, 48)), [0, 0, 1, 24, 47, 48, 48]);
  const [first, second, third] = beadPaint([0.5, 1, 0].map((progress) => ({ progress, color: '#F0322B' })));
  assert.ok(Math.abs(first.fill - 0.5) < 0.02);
  assert.deepEqual([second.fill, third.fill], [1, 0]);
  // The beads of a ring run clockwise from the top: a quarter of the way round is on the right.
  const right = cornersOf(beads()).filter((c) => c[3] === 0 && c[9] > 0.2 && c[9] < 0.3);
  assert.ok(right.length > 50 && right.every((c) => c[0] > 1 && Math.abs(c[1]) < 0.6));
});

test('the glasses of water and the food stay inside what holds them', () => {
  for (const model of [bottle(8), apple()]) {
    const { low, high, wide } = model.bowl!;
    const glass = cornersOf(model).filter((c) => c[3] === 0);
    const [bottom, top] = [Math.min(...glass.map((c) => c[1])), Math.max(...glass.map((c) => c[1]))];
    assert.ok(low >= bottom - 0.05 && high <= top, `${model.key}: ${low} to ${high} in ${bottom} to ${top}`);
    for (let y = low + 0.1; y < high; y += 0.05) {
      const around = glass.filter((c) => Math.abs(c[1] - y) < 0.09).map((c) => Math.hypot(c[0], c[2]));
      if (around.length) assert.ok(wide(y) > 0 && wide(y) <= Math.max(...around) + 0.01, `${model.key}: ${wide(y)} wide at ${y}`);
    }
  }
  // A line for every glass, the last one where a full bottle ends.
  const lines = cornersOf(bottle(8)).filter((c) => c[3] === 2).map((c) => c[1]);
  assert.ok(Math.abs(Math.max(...lines) - bottle(8).bowl!.high) < 0.02);
  assert.equal(new Set(lines.map((y) => Math.round((y - bottle(8).bowl!.low) / ((bottle(8).bowl!.high - bottle(8).bowl!.low) / 8)))).size, 8);
});

test('a medal shows its score on the front, in the metal of its verdict', () => {
  for (const score of [0, 7, 64, 85, 100]) {
    const print = cornersOf(medal(score)).filter((c) => c[3] === 1 && c[2] > 0);
    const [xs, ys] = [0, 1].map((k) => print.map((c) => c[k]));
    assert.ok(print.length > 20 && Math.max(...xs.map(Math.abs)) < 0.63, `${score} runs off the medal`);
    // In the middle of the disc, which sits lower than the middle of the picture.
    assert.ok(Math.abs((Math.max(...ys) + Math.min(...ys)) / 2 + 0.38) < 0.03, `${score} isn’t in the middle`);
  }
  assert.equal(new Set(Object.values(metals)).size, 3);
  assert.deepEqual([medalPaint(0, metals.Good, '#F0322B'), medalPaint(100, metals.Good, '#F0322B')].map((p) => p[4].fill), [0, 1]);
});

test('a model breaks up into specks spread over its surface', () => {
  for (const model of [dumbbell(), body]) {
    const points = specks(model);
    assert.equal(points.length, SPECKS * SPECK);
    const seen = new Set<number>();
    for (let i = 0; i < points.length; i += SPECK) {
      assert.ok(Math.hypot(points[i], points[i + 1], points[i + 2]) < 1.7);
      seen.add(points[i + 3]);
    }
    for (const part of partsOf(model)) assert.ok(seen.has(part), `${model.key}: no specks on part ${part}`);
  }
});

test('the body has every muscle, the same on both sides, and faces the right way', () => {
  const corners = cornersOf(body);
  assert.equal(bodyParts.length, Object.keys(muscleNames).length);
  assert.deepEqual([...partsOf(body)].sort((a, b) => a - b), Array.from({ length: OTHER + 1 }, (_, i) => i));
  for (const [i, m] of bodyParts.entries()) {
    const own = corners.filter((c) => c[3] === i + 1);
    assert.ok(own.length > 100, `${m}: ${own.length} corners`);
    assert.ok(Math.abs(own.reduce((n, c) => n + c[0], 0)) < 1e-3, `${m} is lopsided`);
    // From behind, muscles that are said to be on the back must show more of themselves than from the front.
    const [front, back] = [own.filter((c) => c[6] > 0.2).length, own.filter((c) => c[6] < -0.2).length];
    if (['chest', 'abs', 'biceps', 'quadriceps', 'upper-back', 'lower-back', 'gluteal', 'hamstring', 'calves', 'triceps'].includes(m)) {
      assert.equal(back > front, behind.has(m), `${m}: ${front} corners in front, ${back} behind`);
    }
    // Up close, all of it is still in the picture, which is 3 high and wide from afar.
    const { y, zoom } = closeUp(body, m);
    assert.ok(zoom > 1.2 && zoom <= 1.8, `${m}: zoom ${zoom}`);
    for (const c of own) assert.ok(Math.max(Math.abs(c[0]), Math.abs(c[1] - y)) * zoom < 1.2, `${m} is cut off`);
  }
  const height = (m: Muscle) => {
    const own = corners.filter((c) => c[3] === bodyParts.indexOf(m) + 1);
    return own.reduce((n, c) => n + c[1], 0) / own.length;
  };
  const topDown: Muscle[] = ['neck', 'chest', 'abs', 'quadriceps', 'calves'];
  topDown.forEach((m, i) => i && assert.ok(height(m) < height(topDown[i - 1]), m));
});

test('the dumbbell carries the same dots as the icon', () => {
  assert.equal(logo.length, 12);
  assert.ok(logo.every(([x, y]) => logo.some(([a, b]) => a === -x && b === y)), 'lopsided');
  assert.deepEqual(logo.filter(([, y]) => y === -2).map(([x]) => x), [-1, 1]);
});

test('lettering is one capital high and fits its width and its plate', () => {
  for (const text of [...'0123456789', '25', '45', '100', 'WELNO']) {
    const { width, strokes } = lettering(text);
    const [xs, ys] = [0, 1].map((k) => strokes.flat().map((p) => p[k]));
    assert.ok(Math.max(...xs.map(Math.abs)) <= width / 2 + 0.01, `${text} is wider than ${width}`);
    assert.ok(Math.max(...ys) >= 0.5 - HALF - 0.001 && Math.max(...ys) <= 0.5 && Math.min(...ys) <= -0.5 + HALF + 0.001, `${text}: ${Math.max(...ys)}`);
  }
  // The print stays between the raised hub and the raised rim, on every plate big enough to have some.
  for (const unit of ['kg', 'lb'] as const) {
    for (const { weight, radius } of racks[unit].plates.filter((p) => p.radius >= 0.3)) {
      const print = cornersOf(barbell({ side: [weight], total: 0 }, unit)).filter((c) => c[3] >= 8);
      assert.ok(print.length > 100, `${weight} ${unit} has no print`);
      for (const [, y, z] of print) assert.ok(Math.hypot(y, z) > radius * 0.38 && Math.hypot(y, z) < radius * 0.77, `${weight} ${unit}: ${Math.hypot(y, z) / radius}`);
    }
  }
});

test('plates add up to the weight lifted', () => {
  assert.deepEqual(loadBar(60, 'kg'), { side: [20], total: 60 });
  assert.deepEqual(loadBar(142.5, 'kg'), { side: [25, 25, 10, 1.25], total: 142.5 });
  assert.deepEqual(loadBar(20, 'kg'), { side: [], total: 20 });
  assert.deepEqual(loadBar(12, 'kg'), { side: [], total: 20 });
  assert.deepEqual(loadBar(135 / LB, 'lb'), { side: [45], total: 135 });
  assert.deepEqual(loadBar(225 / LB, 'lb'), { side: [45, 45], total: 225 });
  // Every weight the app's own steppers can reach is loaded exactly, heaviest plate first.
  for (let kg = 20; kg <= 300; kg += 2.5) {
    const { side, total } = loadBar(kg, 'kg');
    assert.equal(total, kg);
    assert.deepEqual(side, [...side].sort((a, b) => b - a));
  }
  for (let lb = 45; lb <= 600; lb += 5) assert.equal(loadBar(lb / LB, 'lb').total, lb);
});

test('says which plates go on the bar', () => {
  assert.equal(plateText(60, 'kg'), '20 kg on each side');
  assert.equal(plateText(142.5, 'kg'), '2 × 25 + 10 + 1.25 kg on each side');
  assert.equal(plateText(20, 'kg'), 'Just the 20 kg bar');
  assert.equal(plateText(21, 'kg'), 'Just the 20 kg bar');
  assert.equal(plateText(12, 'kg'), null);
  assert.equal(plateText(0, 'kg'), null);
  // No plates make 61, so this is the nearest below it.
  assert.equal(plateText(61, 'kg'), '20 kg on each side makes 60 kg');
  assert.equal(plateText(135 / LB, 'lb'), '45 lb on each side');
  assert.equal(plateText(143 / LB, 'lb'), '45 + 2.5 lb on each side makes 140 lb');
  for (let kg = 20; kg <= 300; kg += 2.5) assert.ok(!plateText(kg, 'kg')!.includes('makes'), `${kg}`);
});

test('a heavier bar shows more plates', () => {
  // Parts 1 to 7 are plates. What comes after is the print on them.
  const plates = (kg: number) => [...partsOf(barbell(loadBar(kg, 'kg'), 'kg'))].filter((p) => p > 0 && p < 8).sort();
  assert.deepEqual(plates(20), []);
  assert.deepEqual(plates(142.5), [1, 4, 7]); // 25s, a 10 and a 1.25.
  assert.equal(racks.kg.plates[3].weight, 10);
  assert.equal(barbellPaint('kg')[4].color, racks.kg.plates[3].color);
});

test('every trophy stands on a base with its number, and fills from the foot up in its metal', () => {
  for (const kind of prizes) {
    const corners = cornersOf(shapes[kind]('25'));
    const height = (part: number) => {
      const own = corners.filter((c) => c[3] === part).map((c) => c[1]);
      return { count: own.length, middle: own.reduce((n, y) => n + y, 0) / own.length, low: Math.min(...own), high: Math.max(...own) };
    };
    // Not every shape is as tall, but no level in between is left out.
    const used = Array.from({ length: LEVELS }, (_, i) => i).filter((i) => height(i).count);
    assert.ok(used.length >= 11 && used.at(-1)! - used[0] === used.length - 1, `${kind}: levels ${used}`);
    const band = (TOP - BOTTOM) / LEVELS;
    for (const i of used) assert.ok(Math.abs(height(i).middle - (BOTTOM + (i + 0.5) * band)) < band, `${kind}: level ${i} is at ${height(i).middle}`);
    // The base is under everything, with the number on both sides of it.
    assert.ok(height(BASE).high < BOTTOM + 0.05 && height(BASE).low === Math.min(...corners.map((c) => c[1])), kind);
    // The marks on the stopwatch have the same colour.
    const print = corners.filter((c) => c[3] === NAME && c[1] < BOTTOM);
    assert.ok(print.length > 40 && print.some((c) => c[2] > 0.4) && print.some((c) => c[2] < -0.4), kind);
    for (const [x, y] of print) assert.ok(Math.abs(x) < 0.5 && y > -1.1, `${kind}: ${[x, y]}`);

    // Half way there, half of what people see of it is lit.
    const lit = (full: number) => used.filter((i) => prizePaint(kind, '#F2BE4A', full, '#F0322B')[i].color === '#F2BE4A').length;
    assert.deepEqual([0, 0.01, 0.5, 0.99, 1].map(lit), [0, 1, Math.ceil(used.length / 2), used.length, used.length], kind);
    assert.ok(prizePaint(kind, '#F2BE4A', 0.9, '#F0322B')[used.at(-1)!].color !== '#F2BE4A', `${kind} looks full too early`);
    // Its bright parts only light up once it's won.
    assert.deepEqual([0.99, 1].map((full) => prizePaint(kind, '#F2BE4A', full, '#F0322B')[BRIGHT].fill), [0, 1]);
    assert.equal(prizePaint(kind, '#F2BE4A', 1, '#F0322B').length, Math.max(BASE, NAME, TRIM, BRIGHT) + 1);
  }
  assert.equal(new Set(prizes.map((kind) => shapes[kind]('25').key)).size, prizes.length);
  // Long numbers still fit on it.
  for (const n of levels.energy) assert.ok(cornersOf(shapes.energy(String(n))).filter((c) => c[3] === NAME).every((c) => Math.abs(c[0]) < 0.24), `${n}`);
  assert.equal(new Set(prizeMetals.map((m) => m.color)).size, prizeMetals.length);
});

test('the lights on the mountain climb with the steps, and lie on its slopes', () => {
  const lights = cornersOf(trail()).filter((c) => c[3] === NAME);
  const byShare = [...new Set(lights.map((c) => c[9]))].sort((a, b) => a - b);
  assert.ok(byShare.length > 40 && byShare[0] > 0 && byShare.at(-1)! < 1);
  const heights = byShare.map((share) => lights.filter((c) => c[9] === share).reduce((n, c) => n + c[1], 0) / lights.filter((c) => c[9] === share).length);
  heights.forEach((y, i) => i && assert.ok(y > heights[i - 1], `light ${i} is lower than the one before`));
  assert.deepEqual([0, 0.5, 1].map((full) => trailPaint(full, '#F0322B')[NAME].fill), [0, 0.5, 1]);
  // The flag only takes the colour at the top.
  assert.deepEqual([0.99, 1].map((full) => trailPaint(full, '#F0322B')[BRIGHT].color === '#F0322B'), [false, true]);
});

test('the scale shows the weight on its screen', () => {
  for (const [text, unit] of [['82.5', 'KG'], ['100', 'KG'], ['330.7', 'LB'], ['45', 'KG']]) {
    const corners = cornersOf(scale(text, unit));
    const [screen, digits] = [2, 3].map((part) => corners.filter((c) => c[3] === part));
    const edge = (list: typeof corners, k: number) => [Math.min(...list.map((c) => c[k])), Math.max(...list.map((c) => c[k]))];
    for (const k of [0, 2]) {
      const [[from, to], [low, high]] = [edge(screen, k), edge(digits, k)];
      assert.ok(low > from + 0.02 && high < to - 0.02, `${text} ${unit} runs off the screen: ${[low, high]} of ${[from, to]}`);
    }
  }
});

test('a staircase has a step for every week, each higher than the last', () => {
  for (const weeks of [6, 8, 12]) {
    const corners = cornersOf(stairs(weeks));
    const tops = Array.from({ length: weeks }, (_, i) => Math.max(...corners.filter((c) => c[3] === i).map((c) => c[1])));
    tops.forEach((y, i) => i && assert.ok(y > tops[i - 1] + 0.05));
    assert.equal(corners.filter((c) => c[3] >= weeks && c[3] < 12).length, 0);
  }
  for (const { weeks } of programs) assert.ok(weeks <= 12, 'more weeks than steps');
  const colors = stairsPaint([1, 0.5, 0], '#F0322B').map((p) => p.color);
  assert.equal(colors[0], '#f0322b');
  assert.equal(new Set(colors.slice(0, 3)).size, 3);
  assert.deepEqual([stairsPaint([1, 1], '#F0322B'), stairsPaint([1, 0.9], '#F0322B')].map((p) => p.at(-1)!.color), ['#F0322B', '#F2F4F6']);
});

const at = (day: number) => new Date(2026, 5, day, 12).getTime(); // 1 June 2026 is a Monday.
const session = (day: number, name: string, muscle: Muscle, sets: [reps: number, kg: number][]): Session => ({
  id: `${name}${day}`, planId: null, title: 'x', category: 'Strength', plannedMinutes: null, startedAt: at(day), seconds: 1800, effort: 7, kcal: 200,
  exercises: [{ name, kind: 'reps', primary: [muscle], secondary: ['triceps'], target: { sets: 1, reps: 8, kg: 0, seconds: 0 }, sets: sets.map(([reps, kg]) => ({ parts: [{ reps, kg, seconds: 0 }] })) }],
});
const list = [session(17, 'Bench', 'chest', [[5, 80], [8, 80]]), session(9, 'Bench', 'chest', [[8, 70]]), session(7, 'Dips', 'chest', [[12, 0]]), session(2, 'Bench', 'chest', [[8, 60], [3, 65]])];

test('weeks run Monday to Sunday, from the first workout to now', () => {
  const weeks = weeksOfSets(list, at(18));
  assert.deepEqual(weeks.map((w) => w.sets.chest), [3, 1, 2]); // Sunday the 7th belongs to the first week.
  assert.deepEqual(weeks.map((w) => w.sets.triceps), [1.5, 0.5, 1]);
  assert.deepEqual(weeks.map((w) => w.total), [3, 1, 2]);
  assert.equal(new Date(weeks[0].from).getDate(), 1);
  assert.equal(weeksOfSets([], at(18)).length, 1);
  assert.equal(weeksOfSets([session(-900, 'Bench', 'chest', [[5, 50]])], at(18)).length, 52);
});

test('the bar shows the heaviest set of each workout, oldest first', () => {
  assert.deepEqual(topSets('Bench', list).map((t) => [t.kg, t.reps]), [[65, 3], [70, 8], [80, 8]]);
  assert.deepEqual(topSets('Dips', list), []);
});

test('the exercise index gives the same answers as reading every workout', () => {
  assert.equal(lastTime('Bench', list)?.at, at(17));
  assert.equal(lastTime('Squat', list), null);
  assert.deepEqual(bestsIn('Bench', list), bestsOf('Bench', list.flatMap((s) => s.exercises)));
  assert.equal(bestsIn('Squat', list), null);
  assert.equal(timesDone('Bench', list).length, 3);
  // A new list, as after finishing a workout, is read afresh.
  assert.equal(lastTime('Bench', [session(18, 'Bench', 'chest', [[5, 90]]), ...list])?.at, at(18));
});

test('the calendar lights the days someone trained, on both sides', () => {
  const lit = (model: Model) => cornersOf(model).filter((c) => c[3] === 4);
  assert.equal(lit(calendar(1, 31, 28, [])).length, 0);
  const one = lit(calendar(1, 31, 28, [7]));
  assert.equal(lit(calendar(1, 31, 28, [7, 8, 20])).length, one.length * 3);
  assert.ok(one.some((c) => c[2] > 0.1) && one.some((c) => c[2] < -0.1));
  // The month begins on a Tuesday, so the 7th is the first Monday after it: on the left of the second row.
  assert.ok(one.filter((c) => c[2] > 0).every((c) => c[0] < -0.6 && c[1] > -0.1 && c[1] < 0.2));
  assert.notEqual(calendar(1, 31, 28, [7]).key, calendar(1, 31, 28, [8]).key);
});
