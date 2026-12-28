import { sync } from '@/lib/api';
import { number } from '@/lib/format';
import { targetDial } from '@/lib/step-days';
import { useStepTarget } from '@/lib/steps';
import { saveProfile } from '@/lib/store';
import { Ruler } from './Ruler';

const { low, high, count, at, mark, read } = targetDial;
const save = (stepTarget: number) => {
  saveProfile({ stepTarget });
  void sync();
};

/** Steps to walk in a day. Turn it by hundreds, or tap the number to type any other. */
export function StepTargetDial() {
  const target = useStepTarget();
  const here = mark(target);
  return (
    <Ruler
      label="Daily target" count={count} every={10} value={here} mark={(i) => number(i * 100)} buttons={['Lower target', 'Higher target']}
      format={(i) => number(i === here ? target : at(i))} onChange={(i) => save(at(i))}
      typing={{
        unit: 'steps', whole: true, text: String(target), range: `${number(low)} to ${number(high)} steps`,
        onType: (text) => {
          const typed = read(text);
          if (typed !== null) save(typed);
          return typed !== null;
        },
      }}
    />
  );
}
