import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Platform, View } from 'react-native';
import { AudioModule, AudioQuality, IOSOutputFormat, setAudioModeAsync, useAudioRecorder, type RecordingOptions } from 'expo-audio';
import { readPhoto, readVoice, type Reply } from '@/lib/api';
import { getPicture, lostPicture, shrink, type Picture } from '@/lib/camera';
import { base64Of, forget } from '@/lib/files';
import { clock } from '@/lib/format';
import { fail, success } from '@/lib/haptics';
import { useNow } from '@/lib/hooks';
import { useStore } from '@/lib/store';
import { makeStyles, radius, space, useTheme } from '@/theme';
import { Consent } from './Consent';
import { Button, T, Tool, Touch } from './ui';

/** Safari can't record webm. */
const webm = Platform.OS === 'web' && typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/webm');
/** Speech needs no more than this, so it uploads fast on a slow connection. */
const speech: RecordingOptions = {
  extension: '.m4a', sampleRate: 16_000, numberOfChannels: 1, bitRate: 32_000,
  android: { outputFormat: 'mpeg4', audioEncoder: 'aac' },
  ios: { outputFormat: IOSOutputFormat.MPEG4AAC, audioQuality: AudioQuality.MEDIUM, linearPCMBitDepth: 16, linearPCMIsBigEndian: false, linearPCMIsFloat: false },
  web: { mimeType: webm ? 'audio/webm' : 'audio/mp4', bitsPerSecond: 32_000 },
};
const LONGEST = 30_000;
type Way = 'camera' | 'library' | 'voice';

/** A photo or a few spoken words, turned into text for the meal box. The person checks it there before anything is logged. */
export function MealCapture({ onText }: { onText: (text: string) => void }) {
  const { colors, raised } = useTheme();
  const styles = useStyles();
  const agreed = useStore((s) => s.look.mealAI);
  const recorder = useAudioRecorder(speech);
  const [asking, setAsking] = useState<Way | null>(null);
  const [state, setState] = useState<'idle' | 'photo' | 'voice'>('idle');
  /** When the recording started. */
  const [since, setSince] = useState<number | null>(null);
  const [note, setNote] = useState<{ text: string; settings?: boolean } | null>(null);
  const stopping = useRef(false);
  const now = useNow(250, since !== null);

  const refuse = (text: string, settings = false) => {
    fail();
    setNote({ text, settings });
  };
  const show = (reply: Reply, nothing: string) => {
    setState('idle');
    if (reply.error !== undefined) return refuse(reply.error);
    if (!reply.text) return refuse(nothing);
    success();
    onText(reply.text);
    setNote({ text: 'Check the foods and amounts before you add them.' });
  };

  const read = async (picture: Picture) => {
    setState('photo');
    setNote(null);
    const small = await shrink(picture, 1024, 0.7).catch(() => null);
    show(small?.base64 ? await readPhoto(small.base64) : { error: 'Couldn’t open that photo. Try another one.' }, 'No food found in that photo. Try again closer up, or type your meal.');
  };
  const photo = async (from: 'camera' | 'library') => {
    const picture = await getPicture('meal', from).catch(() => null);
    if (picture === 'blocked') return refuse('Welno isn’t allowed to use the camera.', true);
    if (picture) await read(picture);
  };
  const record = async () => {
    setNote(null);
    try {
      if (!(await AudioModule.requestRecordingPermissionsAsync()).granted) return refuse('Welno isn’t allowed to use the microphone.', true);
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      stopping.current = false;
      setSince(Date.now());
    } catch {
      refuse('Couldn’t start the microphone. Try again, or type your meal.');
    }
  };
  const stop = async (use: boolean) => {
    if (stopping.current) return;
    stopping.current = true;
    setSince(null);
    if (use) setState('voice');
    const sound = await (async () => {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false });
      const { uri } = recorder;
      if (!uri) return null;
      const base64 = use ? await base64Of(uri) : null;
      forget(uri);
      return base64;
    })().catch(() => null);
    if (use) show(sound ? await readVoice(sound, webm ? 'webm' : 'm4a') : { error: 'Couldn’t hear anything. Try again, or type your meal.' }, 'Couldn’t hear any food in that. Try again, or type your meal.');
  };
  const go = (way: Way) => void (way === 'voice' ? record() : photo(way));
  const start = (way: Way) => (agreed ? go(way) : setAsking(way));

  // Long enough for any meal. Also keeps a forgotten recording from running on.
  useEffect(() => {
    if (since === null) return;
    const id = setTimeout(() => void stop(true), LONGEST);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [since]);
  // Phones short of memory may have closed the app while the camera was open.
  useEffect(() => {
    if (!agreed) return;
    void lostPicture(['meal']).then((lost) => lost && read(lost.picture));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (asking) {
    return (
      <Consent scope="mealAI" text="Your photo or recording goes to Groq, an AI company, which turns it into text. Welno doesn’t keep it. You check the result before it’s logged." onLater={() => setAsking(null)}
        onAgree={() => {
          setAsking(null);
          go(asking);
        }} />
    );
  }
  if (since !== null) {
    return (
      <View style={styles.live}>
        <View style={{ flex: 1 }}>
          <T variant="label" color={colors.onPanel} style={{ fontVariant: ['tabular-nums'] }}>Listening {clock(Math.max(now - since, 0))}</T>
          <T variant="small" color={colors.onPanelMuted}>Say “two roti and a bowl of dal”</T>
        </View>
        <Button title="Cancel" bg={raised} color={colors.onPanel} style={styles.small} onPress={() => void stop(false)} />
        <Button title="Done" style={styles.small} onPress={() => void stop(true)} />
      </View>
    );
  }
  return (
    <View style={{ gap: space.md }}>
      {state === 'idle' ? (
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Tool icon="camera-outline" label="Take a photo" onPress={() => start('camera')} />
          <Tool icon="image-outline" label="Pick a photo" onPress={() => start('library')} />
          <Tool icon="mic-outline" label="Say it" onPress={() => start('voice')} />
        </View>
      ) : (
        <View style={styles.busy}><ActivityIndicator color={colors.ink} /><T color={colors.muted}>{state === 'photo' ? 'Looking at your photo' : 'Writing down what you said'}</T></View>
      )}
      {note && <T accessibilityLiveRegion="polite" variant="small" color={colors.muted}>{note.text}</T>}
      {note?.settings && Platform.OS !== 'web' && (
        <Touch style={{ minHeight: 44, justifyContent: 'center' }} onPress={() => void Linking.openSettings()}><T variant="small" style={{ textDecorationLine: 'underline' }}>Open phone settings</T></Touch>
      )}
    </View>
  );
}

const useStyles = makeStyles(({ colors, tones }) => ({
  busy: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56 },
  live: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.lg, borderRadius: radius.lg, backgroundColor: tones.green.deep },
  small: { minHeight: 46, paddingHorizontal: space.lg },
}));
