import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bar, SlideIn } from '@/components/motion';
import { Tile } from '@/components/Tile';
import { Button, IconTile, T } from '@/components/ui';
import { news, type NewsItem } from '@/data/news';
import { bump, fail } from '@/lib/haptics';
import { useSides } from '@/lib/hooks';
import { inTurn } from '@/lib/hues';
import { newestOf, newsAfter } from '@/lib/news';
import { fetchNews, fetchedNews } from '@/lib/news-feed';
import { get, setLook } from '@/lib/store';
import { update, useUpdate } from '@/lib/updates';
import { rocket, rocketPaint } from '@/models/rocket';
import { makeStyles, radius, space, useTheme } from '@/theme';

const here = newestOf(news);

/**
 * What's new, in a sheet over the page: before an update when there is one to `get`, once after it when it's still `unread`, and
 * from the settings at any time.
 */
export default function NewsScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const sides = useSides(0);
  const { height } = useWindowDimensions();
  const { get: asked, unread } = useLocalSearchParams<{ get?: string; unread?: string }>();
  const { waiting, here: ready, progress } = useUpdate();
  const offer = !!asked && waiting;
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [list, setList] = useState(fetchedNews);
  const [seen] = useState(() => get().look.news);
  const [paint] = useState(() => rocketPaint(colors.accent));

  useEffect(() => {
    if (offer) void fetchNews().then(setList);
    else setLook({ news: here });
  }, [offer]);

  // It comes up by itself then.
  useEffect(() => {
    if (asked || unread) bump();
  }, [asked, unread]);

  const items: NewsItem[] = offer ? newsAfter(list, here) : unread && seen ? newsAfter(news, seen) : news[0].items;
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const change = async () => {
    setBusy(true);
    setFailed(false);
    // They've read it now, so the new version doesn't tell them again.
    const before = get().look.news;
    if (items.length) setLook({ news: newestOf(list) });
    try {
      await update(colors.bg, ready);
    } catch {
      setLook({ news: before });
      setBusy(false);
      setFailed(true);
      fail();
    }
  };
  return (
    <View style={styles.page}>
      <Pressable aria-hidden importantForAccessibility="no" style={StyleSheet.absoluteFill} onPress={busy ? undefined : close} />
      <SlideIn style={[styles.sheet, { maxHeight: height * 0.92 - insets.top, marginHorizontal: sides, paddingBottom: insets.bottom + space.lg }]}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content} style={{ flexShrink: 1 }}>
          <View style={styles.sky}><Tile hue="violet" size={offer ? 140 : 190} height={offer ? 118 : 172} model={rocket} paint={paint} facing={null} tilt={0.12} rest={20} instead="rocket" label="A rocket" /></View>
          <T variant="title" style={{ fontSize: 27, lineHeight: 33 }}>{offer ? 'A new version is ready' : unread ? 'Welno was updated' : 'What’s new'}</T>
          {items.length ? items.map((item, i) => (
            <View key={item.title} style={styles.item}>
              <IconTile name={item.icon} hue={inTurn(i)} />
              <View style={{ flex: 1, gap: 2 }}>
                <T variant="label">{item.title}</T>
                <T color={colors.muted}>{item.text}</T>
              </View>
            </View>
          )) : <T color={colors.muted}>Fixes and small improvements.</T>}
        </ScrollView>
        <View style={styles.actions}>
          {failed && <T color={colors.error} accessibilityLiveRegion="polite">Couldn’t update. Check your connection and try again.</T>}
          {busy && progress !== null && <Bar value={progress} color={colors.accent} height={6} />}
          {offer ? (
            <>
              <Button title={busy ? 'Updating…' : 'Update now'} icon={busy ? undefined : 'cloud-download'} disabled={busy} onPress={() => void change()} />
              <Button title="Later" bg={colors.bg} disabled={busy} onPress={close} />
              <T variant="small" color={colors.muted} style={{ textAlign: 'center' }}>
                {ready ? 'If you wait, you get it the next time you open Welno.' : 'It takes a few seconds, and everything you logged stays.'}
              </T>
            </>
          ) : <Button title={unread ? 'Great' : 'Close'} onPress={close} />}
        </View>
      </SlideIn>
    </View>
  );
}

const useStyles = makeStyles(({ colors, tones }) => ({
  page: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, backgroundColor: colors.surface, paddingTop: space.lg },
  content: { gap: space.lg, paddingHorizontal: space.lg, paddingBottom: space.lg },
  sky: { alignItems: 'center', borderRadius: radius.md, backgroundColor: tones.violet.deep, overflow: 'hidden' },
  item: { flexDirection: 'row', gap: space.md },
  actions: { gap: space.md, paddingHorizontal: space.lg },
}));
