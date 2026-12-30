import { useMemo } from 'react';
import { activityDays } from './calories';
import { useStore } from './store';

export function useActivity() {
  const steps = useStore((s) => s.steps);
  const sessions = useStore((s) => s.sessions);
  const { kg, cm, weights } = useStore((s) => s.profile);
  return useMemo(() => activityDays(steps, sessions, { kg, cm, weights }), [steps, sessions, kg, cm, weights]);
}
