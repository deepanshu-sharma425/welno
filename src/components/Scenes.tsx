import { useEffect, useMemo, useState, type ComponentProps, type ReactNode } from 'react';
import { dayKey } from '@/lib/training';
import { bowl, bowlPaint } from '@/models/bowl';
import { calendar, calendarPaint } from '@/models/calendar';
import { camera, cameraPaint } from '@/models/camera';
import { can, canPaint } from '@/models/can';
import { clock, clockPaint } from '@/models/clock';
import { gem, gemPaint } from '@/models/gem';
import { podium, podiumPaint } from '@/models/podium';
import { rack, rackPaint } from '@/models/rack';
import { robot, robotPaint } from '@/models/robot';
import { rocket, rocketPaint } from '@/models/rocket';
import { target, targetPaint } from '@/models/target';
import { useTheme } from '@/theme';
import { Beside, Tile } from './Tile';

type Place = { /** How large the model is, in a window as wide as the page. */ size?: number; height?: number; /** Words beside it, in a smaller window. */ children?: ReactNode };

/** Something in 3D at the top of a page. */
function Scene({ size = 200, height = size * 0.92, children, ...tile }: Place & Omit<ComponentProps<typeof Tile>, 'size'>) {
  return children ? <Beside {...tile}>{children}</Beside> : <Tile {...tile} size={size} width="100%" height={height} />;
}

/** The coach. */
export function RobotScene(place: Place) {
  const { pop } = useTheme();
  const paint = useMemo(() => robotPaint(pop.sky), [pop]);
  return <Scene {...place} hue="sky" model={robot} paint={paint} facing={0.25} tilt={0.08} instead="chatbubbles" label="A small robot that waves" />;
}

export function BowlScene(place: Place) {
  const { pop } = useTheme();
  const paint = useMemo(() => bowlPaint(pop.green), [pop]);
  return <Scene {...place} hue="green" model={bowl} paint={paint} facing={0.3} tilt={0.5} instead="restaurant" label="A bowl of food" />;
}

export function PodiumScene(place: Place) {
  return <Scene {...place} hue="gold" model={podium} paint={podiumPaint} facing={0.3} tilt={0.16} instead="podium" label="A winners’ podium" />;
}

export function TargetScene(place: Place) {
  const { ends, pop } = useTheme();
  const paint = useMemo(() => targetPaint(ends[0], pop.blue), [ends, pop]);
  return <Scene {...place} hue="blue" model={target} paint={paint} facing={-0.45} tilt={0.12} instead="flag" label="A target, hit in the middle" />;
}

/** A stone cut in the colours of the theme. */
export function GemScene(place: Place) {
  const { ends } = useTheme();
  const paint = useMemo(() => gemPaint(...ends), [ends]);
  return <Scene {...place} hue="accent" model={gem} paint={paint} facing={null} tilt={0.3} rest={30} instead="diamond" label="A gem in the colours you picked" />;
}

/** The month that `now` is in, with a light for each day they trained. */
export function MonthScene({ now, trained, ...place }: Place & { now: number; trained: number[] }) {
  const { pop } = useTheme();
  const paint = useMemo(() => calendarPaint(pop.violet, pop.orange), [pop]);
  const [year, month, today] = dayKey(now).split('-').map(Number);
  // Weeks begin on Monday, as they do for the streak.
  const first = (new Date(year, month - 1, 1).getDay() + 6) % 7;
  const days = new Date(year, month, 0).getDate();
  return <Scene {...place} hue="violet" model={() => calendar(first, days, today, trained)} paint={paint} facing={0.3} tilt={0.08} instead="calendar" label={`A calendar with the days you trained this month: ${trained.length}`} />;
}

export function CameraScene(place: Place) {
  const { pop } = useTheme();
  const paint = useMemo(() => cameraPaint(pop.pink, pop.gold), [pop]);
  return <Scene {...place} hue="pink" model={camera} paint={paint} facing={-0.4} tilt={0.2} instead="camera" label="A camera" />;
}

export function RackScene(place: Place) {
  const { pop } = useTheme();
  const paint = useMemo(() => rackPaint([pop.violet, pop.pink, pop.green, pop.sky, pop.orange, pop.gold]), [pop]);
  return <Scene {...place} hue="violet" model={rack} paint={paint} facing={0.4} tilt={0.18} instead="barbell" label="A rack of dumbbells" />;
}

export function CanScene(place: Place) {
  const { colors, pop } = useTheme();
  const paint = useMemo(() => canPaint(pop.green, pop.gold, colors.accent), [pop, colors.accent]);
  return <Scene {...place} hue="green" model={can} paint={paint} facing={0.22} tilt={0.2} instead="barcode" label="A can with a barcode" />;
}

/** An alarm clock set to a time, in minutes after midnight. It waits until they have stopped changing it. */
export function ClockScene({ at, ...place }: Place & { at: number }) {
  const { pop } = useTheme();
  const paint = useMemo(() => clockPaint(pop.teal, pop.gold), [pop]);
  const [shown, setShown] = useState(at);
  useEffect(() => {
    const id = setTimeout(() => setShown(at), 450);
    return () => clearTimeout(id);
  }, [at]);
  return <Scene {...place} hue="teal" model={() => clock(shown)} paint={paint} facing={-0.25} tilt={0.1} instead="alarm" label="An alarm clock" />;
}

export function RocketScene(place: Place) {
  const { colors } = useTheme();
  const paint = useMemo(() => rocketPaint(colors.accent), [colors.accent]);
  return <Scene {...place} hue="accent" model={rocket} paint={paint} facing={null} tilt={0.12} rest={20} instead="rocket" label="A rocket" />;
}
