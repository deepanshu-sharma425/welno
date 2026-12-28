import { sync } from '@/lib/api';
import { useWeight } from '@/lib/format';
import { bodyNumber, bodyScale } from '@/lib/scale';
import { saveProfile, useStore, type Profile } from '@/lib/store';
import { Card } from './ui';
import { Ruler } from './Ruler';

const CM = 2.54;
const feet = (inches: number) => `${Math.floor(inches / 12)}′${inches % 12}″`;

type WeightProps = {
  label: string;
  kg: number;
  /** The lightest weight offered, in kg. */
  from?: number;
  /** For screens with their own save button: reports every change at once, and whether what's being typed can't be used. */
  live?: boolean;
  onBad?: (bad: boolean) => void;
  onChange: (kg: number) => void;
};

/** Turn it by tenths, or tap the number to type any weight. Nothing is reported until it's changed, so switching units never rounds a value. */
export function WeightRuler({ label, kg, from, live, onBad, onChange }: WeightProps) {
  const units = useStore((s) => s.profile.units);
  const { unit, body } = useWeight();
  const scale = bodyScale(units, from);
  const here = scale.mark(kg);
  return (
    <Ruler
      key={`${unit}${scale.low}`} live={live} label={label} count={scale.count} every={10} value={here} mark={(i) => String(scale.at(i))}
      format={(i) => (i === here ? body(kg) : `${scale.at(i)} ${unit}`)} onChange={(i) => onChange(scale.kgAt(i))}
      typing={{
        unit, text: bodyNumber(units, kg), hint: `From ${scale.low} to ${scale.high} ${unit}`, onBad,
        onType: (text) => {
          const typed = scale.read(text);
          if (typed !== null) onChange(typed);
          return typed !== null;
        },
      }}
    />
  );
}

export function WeightDial() {
  const kg = useStore((s) => s.profile.kg);
  return <Card><WeightRuler label="Weight" kg={kg} onChange={(v) => update({ kg: v })} /></Card>;
}

export function HeightDial() {
  const cm = useStore((s) => s.profile.cm);
  const metric = useStore((s) => s.profile.units) === 'Metric';
  return (
    <Card>
      {metric ? (
        <Ruler key="cm" label="Height" count={131} every={10} value={clamp(cm - 100, 130)}
          format={(i) => `${100 + i} cm`} mark={(i) => String(100 + i)} onChange={(i) => update({ cm: 100 + i })} />
      ) : (
        <Ruler key="in" label="Height" count={55} every={12} value={clamp(cm / CM - 36, 54)}
          format={(i) => feet(36 + i)} mark={(i) => `${(36 + i) / 12}′`} onChange={(i) => update({ cm: (36 + i) * CM })} />
      )}
    </Card>
  );
}

const clamp = (n: number, max: number) => Math.min(Math.max(Math.round(n), 0), max);

function update(patch: Partial<Pick<Profile, 'kg' | 'cm'>>) {
  saveProfile(patch);
  void sync();
}
