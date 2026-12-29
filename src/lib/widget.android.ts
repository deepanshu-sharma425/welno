import { isRunningInExpoGo } from 'expo';
import { builtIn, findExercise } from '@/data/routines';
import { accents, themeOf } from '@/theme';
import { get } from './store';
import { widgetData } from './widget-data';

let shown = '';
/** Brings the home screen widget up to date, if anything on it changed. */
export function updateWidget() {
  if (isRunningInExpoGo()) return;
  try {
    const state = get();
    const plans = [...state.routines, ...builtIn].map((r) => ({ title: r.title, muscles: r.items.flatMap((i) => findExercise(i.name)?.primary ?? []) }));
    const data = widgetData(state, plans, accents[themeOf(state.look)].from, new Date());
    if (JSON.stringify(data) === shown) return;
    // Loaded only where the native module exists.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    (require('../widgets/Today') as typeof import('../widgets/Today')).default.updateSnapshot(data);
    shown = JSON.stringify(data);
  } catch (error) {
    console.warn('Could not update the widget', error);
  }
}
