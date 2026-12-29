import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Button, IconButton, Screen, T } from '@/components/ui';
import { sync } from '@/lib/api';
import { fonts } from '@/lib/fonts';
import { success } from '@/lib/haptics';
import { get, noteSession, saveExerciseNote } from '@/lib/store';
import { makeStyles, radius, space, useTheme } from '@/theme';

/** Writes a note about an exercise, which shows up every time it's done, or about one finished workout. */
export default function NoteScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { exercise, session: id } = useLocalSearchParams<{ exercise?: string; session?: string }>();
  const session = get().sessions.find((s) => s.id === id);
  const [text, setText] = useState(() => (exercise ? get().exerciseNotes[exercise] : session?.note) ?? '');
  if (!exercise && !session) return <Redirect href="/workouts" />;
  const back = () => (router.canGoBack() ? router.back() : router.replace('/workouts'));
  return (
    <Screen hue="accent" bottomInset rising>
      <View style={styles.header}>
        <IconButton name="close" label="Close without saving" onPress={back} />
        <View style={{ flex: 1 }}>
          <T variant="heading">Your note</T>
          <T variant="small" color={colors.muted}>{exercise ?? session?.title}</T>
        </View>
      </View>
      <TextInput value={text} onChangeText={setText} multiline autoFocus maxLength={500} accessibilityLabel="Your note" placeholderTextColor={colors.muted}
        placeholder={exercise ? 'Seat height, grip, what to watch out for' : 'How it went, how you slept, what hurt'} style={styles.input} />
      <Button title="Save note" onPress={() => {
        if (exercise) saveExerciseNote(exercise, text);
        else if (session) noteSession(session.id, text);
        success();
        back();
        void sync();
      }} />
    </Screen>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  input: {
    minHeight: 140, borderRadius: radius.md, backgroundColor: colors.surface, padding: space.lg, textAlignVertical: 'top',
    ...fonts.regular, fontSize: 16, lineHeight: 23, color: colors.ink,
  },
}));
