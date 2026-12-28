import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ErrorBoundaryProps } from 'expo-router';
import { repair } from '@/lib/updates';

const background = '#0B0B0B';

/** Takes the place of a screen that can't be drawn, so the app doesn't close. Plain on purpose, as the app's own parts may be what's broken. */
export function Problem({ retry }: ErrorBoundaryProps) {
  const [busy, setBusy] = useState(false);
  const again = async () => {
    setBusy(true);
    // A repaired version may be out already. Don't keep anyone waiting for it on a slow connection.
    await Promise.race([repair(background).catch(() => {}), new Promise((resolve) => setTimeout(resolve, 8_000))]);
    await retry();
    setBusy(false);
  };
  return (
    <View style={styles.page}>
      <Text accessibilityRole="header" style={styles.title}>Something went wrong</Text>
      <Text style={styles.text}>What you’ve logged is safe. Try again, or close Welno and open it a bit later.</Text>
      <Pressable accessibilityRole="button" disabled={busy} onPress={() => void again()} style={[styles.button, busy && { opacity: 0.5 }]}>
        <Text style={styles.label}>{busy ? 'One moment' : 'Try again'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 32, backgroundColor: background },
  title: { color: '#FFFFFF', fontSize: 24, fontWeight: '700', textAlign: 'center' },
  text: { color: '#A8A8A8', fontSize: 16, lineHeight: 24, textAlign: 'center' },
  button: { marginTop: 8, paddingVertical: 16, paddingHorizontal: 40, borderRadius: 999, backgroundColor: '#F0322B' },
  label: { color: background, fontSize: 16, fontWeight: '700' },
});
