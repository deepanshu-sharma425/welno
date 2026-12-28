import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import type { Metadata } from 'expo-router/server';
import { Field } from '@/components/Field';
import { Button, Card, IconButton, PrivacyLink, Screen, T } from '@/components/ui';
import { deleteAccount, hasPassword } from '@/lib/account';
import { fail, remove } from '@/lib/haptics';
import { useStore } from '@/lib/store';
import { space, useTheme } from '@/theme';

export const generateMetadata = (): Metadata => ({ title: 'Delete your account | Welno', description: 'How to delete your Welno account and everything in it.' });

const goes = [
  'Your name, email, password and Google connection',
  'Every workout, set, routine and programme',
  'Your food, saved meals, steps, weight, measurements and notes',
  'Progress photos on this phone',
];

/** Open to everyone, because the app stores ask for a page about this that works without the app. */
export default function DeleteAccountScreen() {
  const { colors } = useTheme();
  const account = useStore((s) => s.account);
  const [done, setDone] = useState(false);
  return (
    <Screen bottomInset rising>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <IconButton name="arrow-back" label="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <T variant="title">{done ? 'Account deleted' : 'Delete your account'}</T>
      </View>
      {done ? (
        <>
          <T>Your Welno account and everything in it is gone. Thanks for training with us.</T>
          <Button title="Close" onPress={() => router.replace('/')} />
        </>
      ) : (
        <>
          <Card style={{ gap: space.md }}>
            <T variant="heading">What is deleted</T>
            {goes.map((g) => <T key={g}>{g}</T>)}
            <T color={colors.muted}>It happens at once and can’t be undone. Backups of our database lose it within 30 days.</T>
          </Card>
          {account && !account.expired ? <Confirm email={account.email} onDone={() => setDone(true)} /> : (
            <>
              <T>Log in, then open Profile, Settings and Delete account. If you can’t log in, write to us from the email of your account and we’ll delete it. The address is on the privacy page.</T>
              <Button title="Log in" onPress={() => router.push('/account?mode=login')} />
              <PrivacyLink />
            </>
          )}
        </>
      )}
    </Screen>
  );
}

function Confirm({ email, onDone }: { email: string; onDone: () => void }) {
  const { colors } = useTheme();
  /** Null until known. */
  const [asks, setAsks] = useState<boolean | null>(null);
  const [password, setPassword] = useState('');
  const [state, setState] = useState<'idle' | 'sure' | 'busy'>('idle');
  const [error, setError] = useState('');
  useEffect(() => {
    let here = true;
    void hasPassword().then((yes) => {
      if (!here) return;
      setAsks(yes);
      if (yes === null) setError('You need a connection to delete your account.');
    });
    return () => void (here = false);
  }, []);
  const go = async () => {
    remove();
    if (state === 'idle') return setState('sure');
    setState('busy');
    setError('');
    const problem = await deleteAccount(asks ? password : undefined);
    if (!problem) return onDone();
    fail();
    setError(problem);
    setState('idle');
  };
  return (
    <>
      <T color={colors.muted}>You’re logged in as {email}. To keep a copy of your data, use Export your data in Settings first.</T>
      {asks && <Field label="Your password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="current-password" textContentType="password" maxLength={128} />}
      {error !== '' && <T accessibilityRole="alert" color={colors.error}>{error}</T>}
      <Button title={state === 'busy' ? 'Deleting' : state === 'sure' ? 'Tap again to delete everything' : 'Delete my account'} disabled={asks === null || state === 'busy' || (asks && !password)} onPress={() => void go()} />
      <Button title="Keep my account" bg={colors.surface} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
    </>
  );
}
