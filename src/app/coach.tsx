import { useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, ScrollView, TextInput, View, type ScrollViewInstance } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Consent } from '@/components/Consent';
import { RobotScene } from '@/components/Scenes';
import { Chip, Glow, IconButton, T } from '@/components/ui';
import { askCoach } from '@/lib/api';
import { factsFor } from '@/lib/facts';
import { fonts } from '@/lib/fonts';
import { useWeight } from '@/lib/format';
import { fail, remove, success } from '@/lib/haptics';
import { useSides } from '@/lib/hooks';
import { get, set, useStore, type ChatLine } from '@/lib/store';
import { makeStyles, radius, space, useTheme } from '@/theme';

const ideas = ['What should I train today?', 'How is my week going?', 'Am I eating enough protein?', 'Why did my strength stop going up?'];
/** Kept on the phone, and sent along with a question. */
const [KEPT, SENT] = [60, 8];

const said = (role: ChatLine['role'], text: string): ChatLine => ({ role, text, at: Date.now() });
const about = (weight: ReturnType<typeof useWeight>) => factsFor(get(), weight, Date.now());

/** Questions about someone's own training, answered from what they have logged. */
export default function CoachScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const sides = useSides();
  const weight = useWeight();
  const { ask = '' } = useLocalSearchParams<{ ask?: string }>();
  const agreed = useStore((s) => s.look.coachAI);
  const lines = useStore((s) => s.chat);
  const [text, setText] = useState(ask);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const list = useRef<ScrollViewInstance>(null);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const send = async (question: string) => {
    const asked = question.trim();
    if (!asked || busy) return;
    const mine = said('user', asked);
    const talk = [...get().chat, mine];
    set({ chat: talk.slice(-KEPT) });
    setText('');
    setError('');
    setBusy(true);
    const { account } = get();
    const reply = await askCoach(about(weight), talk.slice(-SENT).map((l) => ({ role: l.role, text: l.text.slice(0, 2000) })));
    setBusy(false);
    // Someone may have logged out while it was thinking.
    if (get().account?.id !== account?.id) return;
    if (reply.error !== undefined) {
      fail();
      // The question goes back in the box, so it isn't lost.
      set({ chat: get().chat.filter((l) => l !== mine) });
      setText(asked);
      return setError(reply.error);
    }
    success();
    set({ chat: [...get().chat, said('assistant', reply.text)].slice(-KEPT) });
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.root, { paddingTop: insets.top + space.lg }]}>
      <Glow hue="sky" />
      <View style={[styles.header, { paddingHorizontal: sides }]}>
        <IconButton name="arrow-back" label="Go back" onPress={back} />
        <T variant="title" style={{ flex: 1 }}>Coach</T>
        {lines.length > 0 && <IconButton name="trash-outline" label="Clear the conversation" disabled={busy} onPress={() => {
          remove();
          set({ chat: [] });
        }} />}
      </View>
      {agreed ? (
        <>
          <ScrollView ref={list} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.lines, { paddingHorizontal: sides }]} style={{ flex: 1 }}
            onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}>
            {lines.length === 0 && (
              <>
                <RobotScene size={230} height={210} />
                <T color={colors.muted}>Ask about your training, food or recovery. The coach sees what you have logged.</T>
                <View style={styles.ideas}>{ideas.map((i) => <Chip key={i} label={i} selected={false} onPress={() => void send(i)} />)}</View>
              </>
            )}
            {lines.map((l, i) => (
              <View key={i} accessible accessibilityLabel={`${l.role === 'user' ? 'You' : 'Coach'}: ${l.text}`} style={[styles.line, l.role === 'user' ? styles.mine : styles.theirs]}>
                <T selectable color={l.role === 'user' ? colors.onInk : colors.ink}>{l.text}</T>
              </View>
            ))}
            {busy && <View style={[styles.line, styles.theirs]}><ActivityIndicator accessibilityLabel="The coach is thinking" color={colors.ink} /></View>}
            {error !== '' && <T accessibilityRole="alert" color={colors.error}>{error}</T>}
          </ScrollView>
          <View style={[styles.footer, { paddingHorizontal: sides, paddingBottom: insets.bottom + space.md }]}>
            <View style={styles.ask}>
              <TextInput value={text} onChangeText={setText} multiline maxLength={500} placeholder="Ask your coach" accessibilityLabel="Ask your coach" placeholderTextColor={colors.muted} style={styles.input} />
              <IconButton name="arrow-up" label="Send" bg={colors.accent} color={colors.onFill} disabled={busy || !text.trim()} onPress={() => void send(text)} />
            </View>
            <T variant="small" color={colors.muted} style={{ textAlign: 'center' }}>It can be wrong, and it isn’t a doctor.</T>
          </View>
        </>
      ) : (
        <View style={{ paddingHorizontal: sides, paddingVertical: space.xl, gap: space.lg }}>
          <RobotScene size={230} height={210} />
          <Consent scope="coachAI" text="Your questions go to Groq, an AI company, together with your workouts, food, height, weight, age, sex and goal. Your name and email don’t. The answers come from a computer and can be wrong." onLater={back} />
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  lines: { paddingVertical: space.xl, gap: space.md },
  ideas: { gap: space.sm, alignItems: 'flex-start' },
  line: { maxWidth: '88%', paddingHorizontal: space.lg, paddingVertical: space.md, borderRadius: radius.md },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.ink },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.surface },
  footer: { paddingTop: space.sm, gap: space.sm },
  ask: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  input: {
    flex: 1, minHeight: 48, maxHeight: 130, borderRadius: radius.md, backgroundColor: colors.surface, paddingHorizontal: space.lg, paddingVertical: 12,
    ...fonts.regular, fontSize: 16, color: colors.ink,
  },
}));
