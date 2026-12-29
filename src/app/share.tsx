import { useRef, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import type Svg from 'react-native-svg';
import { HEIGHT, ShareCard, WIDTH } from '@/components/ShareCard';
import { Button, IconButton, Screen, T } from '@/components/ui';
import { sharePicture } from '@/lib/files';
import { fail, success } from '@/lib/haptics';
import { useStore } from '@/lib/store';
import { radius, space, useTheme } from '@/theme';

/** Shows a finished workout as a picture before it is shared. */
export default function ShareScreen() {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessions = useStore((s) => s.sessions);
  const session = sessions.find((s) => s.id === id);
  const card = useRef<Svg>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!session) return <Redirect href="/workouts" />;

  const share = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const picture = await new Promise<string>((resolve, reject) => {
        if (!card.current) return reject(new Error('Nothing to draw'));
        setTimeout(() => reject(new Error('Took too long')), 10_000);
        card.current.toDataURL(resolve, { width: WIDTH, height: HEIGHT });
      });
      await sharePicture('welno-workout.png', picture.replace(/\s/g, ''));
      success();
    } catch {
      fail();
      setFailed(true);
    }
    setBusy(false);
  };

  return (
    <Screen hue="violet" bottomInset rising>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <IconButton name="close" label="Close" onPress={() => (router.canGoBack() ? router.back() : router.replace('/workouts'))} />
        <T variant="title">Share</T>
      </View>
      <View accessible accessibilityRole="image" accessibilityLabel={`A picture of your workout, ${session.title}`}
        style={{ alignSelf: 'center', borderRadius: radius.lg, overflow: 'hidden' }}>
        <ShareCard ref={card} session={session} sessions={sessions} size={Math.min(width - space.xl * 2, 420)} />
      </View>
      {failed && <T accessibilityRole="alert" color={colors.error}>Couldn’t make the picture. Try again.</T>}
      <Button title={busy ? 'Making the picture…' : 'Share picture'} icon="share-social" disabled={busy} onPress={() => void share()} />
    </Screen>
  );
}
