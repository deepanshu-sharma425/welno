import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Field } from '@/components/Field';
import { Button, Screen, T } from '@/components/ui';
import { setNewPassword } from '@/lib/account';
import { fail, success } from '@/lib/haptics';
import { useTheme } from '@/theme';

/** Where the link in a password email leads. */
export default function ResetScreen() {
  const { colors } = useTheme();
  const { token } = useLocalSearchParams<{ token?: string }>();
  const [password, setPassword] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const [error, setError] = useState(token ? '' : 'This link isn’t complete. Open the newest email and tap its link again.');
  const save = async () => {
    if (state === 'busy' || !token) return;
    const short = password.length < 8;
    setState('busy');
    const problem = short ? 'Use at least 8 characters for the password.' : await setNewPassword(token, password);
    (problem ? fail : success)();
    setError(problem ?? '');
    setState(problem ? 'idle' : 'done');
  };
  if (state === 'done') {
    return (
      <Screen hue="accent" bottomInset rising>
        <T variant="title">Your password is changed</T>
        <T color={colors.muted}>You’ve been logged out everywhere. Log in with the new password, here or in the app.</T>
        <Button title="Log in" onPress={() => router.replace('/account?mode=login')} />
      </Screen>
    );
  }
  return (
    <Screen hue="accent" bottomInset rising>
      <T variant="title">Set a new password</T>
      <Field label="New password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false}
        autoComplete="new-password" textContentType="newPassword" maxLength={128} hint="At least 8 characters" onSubmitEditing={() => void save()} />
      {error !== '' && <T accessibilityRole="alert" color={colors.error}>{error}</T>}
      <Button title={state === 'busy' ? 'One moment' : 'Save password'} disabled={state === 'busy' || !token} onPress={() => void save()} />
      <Button title="Back to login" bg={colors.surface} onPress={() => router.replace('/account?mode=login')} />
    </Screen>
  );
}
