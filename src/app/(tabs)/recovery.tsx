import { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { ahead, RecoveryView, type When } from '@/components/RecoveryView';
import { ReadinessCard } from '@/components/ReadinessCard';
import { TabHeader } from '@/components/TabHeader';
import { Button, Screen } from '@/components/ui';
import { READY } from '@/lib/generate';
import { useNow } from '@/lib/hooks';
import { useStore } from '@/lib/store';
import { dayKey, muscleNames, recovery } from '@/lib/training';

const all = Object.keys(muscleNames).length;

export default function RecoveryScreen() {
  const sessions = useStore((s) => s.sessions);
  const now = useNow(60_000);
  const [when, setWhen] = useState<When>('Now');
  const hours = ahead[when];
  const ready = useMemo(() => all - recovery(sessions, now + hours * 3_600_000).filter((r) => r.recovered < READY).length, [sessions, now, hours]);
  return (
    <Screen hue="pink" rising>
      <TabHeader title="Recovery" detail={`${ready === all ? 'Every muscle' : `${ready} of ${all} muscles`} ${hours ? `will be ready in ${hours} h` : `${ready === all ? 'is' : 'are'} ready to train`}`} />
      <ReadinessCard day={dayKey(now)} />
      <RecoveryView when={when} onWhen={setWhen} />
      <Button title="Build a workout from what’s ready" icon="flash" onPress={() => router.push('/generate')} />
    </Screen>
  );
}
