import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Field } from '@/components/Field';
import { TrendChart } from '@/components/TrendChart';
import { CameraScene } from '@/components/Scenes';
import { Button, Card, Chip, IconButton, Screen, Segments, T } from '@/components/ui';
import { sync } from '@/lib/api';
import { historyOf, LARGEST, latest, lengthIn, sites, SMALLEST, type Site } from '@/lib/body';
import { getPicture, lostPicture, shrink, type Picture } from '@/lib/camera';
import { shortDate } from '@/lib/format';
import { fail, remove, success, tap } from '@/lib/haptics';
import { useNow } from '@/lib/hooks';
import { addPhoto, canKeepPhotos, deletePhoto, photoUri } from '@/lib/photos';
import { deleteMeasure, poses, saveMeasures, useStore, type Photo, type Pose } from '@/lib/store';
import { dayKey } from '@/lib/training';
import { makeStyles, radius, space, useTheme } from '@/theme';

const noon = (day: string) => new Date(`${day}T12:00`).getTime();
const dateOf = (day: string) => new Date(noon(day)).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' });

/** Body measurements and progress photos. */
export default function BodyScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Screen hue="pink" bottomInset rising>
      <View style={styles.header}>
        <IconButton name="arrow-back" label="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/profile'))} />
        <T variant="title">Your body</T>
      </View>
      <CameraScene>
        <T variant="heading">See the change</T>
        <T color={colors.muted}>A photo and a tape measure show what the scale can’t.</T>
      </CameraScene>
      {canKeepPhotos && <Photos />}
      <Measurements />
    </Screen>
  );
}

function Measurements() {
  const { colors } = useTheme();
  const styles = useStyles();
  const all = useStore((s) => s.measures);
  const units = useStore((s) => s.profile.units);
  const length = useMemo(() => lengthIn(units), [units]);
  const [typed, setTyped] = useState<Partial<Record<Site, string>>>({});
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<Site | null>(null);
  const list = useMemo(() => latest(all), [all]);

  const save = () => {
    const values: Partial<Record<Site, number>> = {};
    for (const site of Object.keys(sites) as Site[]) {
      const text = typed[site]?.trim();
      if (!text) continue;
      const cm = length.cm(Number(text.replace(',', '.')));
      if (!(cm >= SMALLEST && cm <= LARGEST)) {
        fail();
        return setError(`Check your ${sites[site].toLowerCase()}. It should be between ${length.show(SMALLEST)} and ${length.show(LARGEST)}.`);
      }
      values[site] = cm;
    }
    if (!Object.keys(values).length) return setAdding(false);
    saveMeasures(values);
    success();
    setTyped({});
    setError('');
    setAdding(false);
    void sync();
  };

  return (
    <View style={{ gap: space.md }}>
      <T variant="heading">Measurements</T>
      {list.length === 0 && !adding && <T color={colors.muted}>A tape measure often shows change before the scale does. Measure every two to four weeks, in the morning.</T>}
      {list.length > 0 && (
        <Card style={{ paddingVertical: space.sm }}>
          {list.map(({ site, day, cm, change }, i) => (
            <View key={site} style={i > 0 && styles.divider}>
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: open === site }} style={styles.row} onPress={() => {
                tap();
                setOpen(open === site ? null : site);
              }}>
                <View style={{ flex: 1 }}>
                  <T variant="label">{sites[site]}</T>
                  <T variant="small" color={colors.muted}>{shortDate(noon(day))}</T>
                </View>
                {change !== null && <T variant="small" color={colors.muted}>{Math.abs(change) < 0.05 ? 'No change' : `${change > 0 ? '+' : '−'}${length.show(Math.abs(change))}`}</T>}
                <T variant="heading">{length.show(cm)}</T>
              </Pressable>
              {open === site && <SiteHistory site={site} show={length.show} />}
            </View>
          ))}
        </Card>
      )}
      {adding ? (
        <Card style={{ gap: space.md }}>
          <T color={colors.muted}>Fill in the ones you measured, in {length.unit}.</T>
          {(Object.keys(sites) as Site[]).map((site) => (
            <Field key={site} label={sites[site]} value={typed[site] ?? ''} keyboardType="decimal-pad" maxLength={6} style={{ backgroundColor: colors.bg }}
              onChangeText={(v) => setTyped((t) => ({ ...t, [site]: v }))} />
          ))}
          {error !== '' && <T accessibilityRole="alert" color={colors.error}>{error}</T>}
          <Button title="Save measurements" onPress={save} />
          <Button title="Cancel" bg={colors.bg} onPress={() => {
            setAdding(false);
            setError('');
          }} />
        </Card>
      ) : <Button title="Add measurements" icon="add" bg={colors.surface} onPress={() => setAdding(true)} />}
    </View>
  );
}

function SiteHistory({ site, show }: { site: Site; show: (cm: number) => string }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const all = useStore((s) => s.measures);
  const list = historyOf(all, site);
  return (
    <View style={{ gap: space.sm, paddingBottom: space.md }}>
      {list.length > 1 && <TrendChart hue="pink" points={list.map((x) => ({ at: noon(x.day), value: x.cm }))} show={show} caption={(p) => shortDate(p.at)} />}
      {list.slice(-6).reverse().map((x) => (
        <View key={x.day} style={styles.entry}>
          <T color={colors.muted} style={{ flex: 1 }}>{shortDate(noon(x.day))}</T>
          <T>{show(x.cm)}</T>
          <IconButton name="trash-outline" label={`Delete ${sites[site].toLowerCase()} from ${shortDate(noon(x.day))}`} bg={colors.bg} onPress={() => {
            remove();
            deleteMeasure(x.day, site);
            void sync();
          }} />
        </View>
      ))}
    </View>
  );
}

function Photos() {
  const { colors } = useTheme();
  const styles = useStyles();
  const owner = useStore((s) => s.account?.id);
  const every = useStore((s) => s.photos);
  const [pose, setPose] = useState<Pose>('Front');
  const [chosen, setChosen] = useState<string | null>(null);
  const [problem, setProblem] = useState('');
  const today = dayKey(useNow(60_000));
  const mine = useMemo(() => every.filter((p) => p.owner === owner && p.pose === pose), [every, owner, pose]);

  const keep = async (picture: Picture, side: Pose) => {
    // Smaller, and without the place that the camera wrote into it.
    const small = await shrink(picture, 1600, 0.85);
    await addPhoto(small.uri, side);
    success();
  };
  const add = async (from: 'camera' | 'library') => {
    setProblem('');
    try {
      const picture = await getPicture(pose, from);
      if (picture === 'blocked') throw new Error();
      if (picture) await keep(picture, pose);
    } catch {
      fail();
      setProblem(from === 'camera' ? 'Couldn’t take a photo. Check that Welno may use the camera.' : 'Couldn’t keep that photo. Try another one.');
    }
  };
  useEffect(() => {
    void lostPicture(poses).then((lost) => lost && keep(lost.picture, lost.purpose));
  }, []);

  const newest = mine[0];
  const before = mine.find((p) => p.id === chosen && p !== newest) ?? (mine.length > 1 ? mine[mine.length - 1] : undefined);
  return (
    <View style={{ gap: space.md }}>
      <T variant="heading">Progress photos</T>
      <Segments options={poses} value={pose} onChange={(p) => {
        setPose(p);
        setChosen(null);
      }} />
      {newest && before ? (
        <View style={styles.pair}><Shot photo={before} label={dateOf(before.day)} /><Shot photo={newest} label={newest.day === today ? 'Today' : dateOf(newest.day)} /></View>
      ) : newest ? <View style={styles.pair}><Shot photo={newest} label={dateOf(newest.day)} /><View style={{ flex: 1, justifyContent: 'center' }}><T color={colors.muted}>Take the next one in two to four weeks, in the same place and light, to see them side by side.</T></View></View>
        : <T color={colors.muted}>Take one now, and another in a few weeks, to see them side by side.</T>}
      {mine.length > 2 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
          {mine.slice(1).map((p) => <Chip key={p.id} label={dateOf(p.day)} name={`Compare with ${dateOf(p.day)}`} selected={p === before} onPress={() => setChosen(p.id)} />)}
        </ScrollView>
      )}
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button title="Take a photo" icon="camera" style={{ flex: 1, paddingHorizontal: space.sm }} onPress={() => void add('camera')} />
        <Button title="Pick one" icon="image" bg={colors.surface} style={{ flex: 1, paddingHorizontal: space.sm }} onPress={() => void add('library')} />
      </View>
      {problem !== '' && <T accessibilityRole="alert" color={colors.error}>{problem}</T>}
      <T variant="small" color={colors.muted}>Welno never sends these photos anywhere. They are lost if you remove the app.</T>
    </View>
  );
}

function Shot({ photo, label }: { photo: Photo; label: string }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [sure, setSure] = useState(false);
  return (
    <View style={{ flex: 1, gap: space.xs }}>
      <Image source={photoUri(photo.id)} contentFit="cover" style={styles.shot} accessibilityLabel={`${photo.pose} photo from ${label}`} />
      <View style={styles.entry}>
        <T variant="label" style={{ flex: 1 }}>{sure ? 'Delete it?' : label}</T>
        <Pressable accessibilityRole="button" accessibilityLabel={sure ? 'Tap again to delete this photo' : `Delete the photo from ${label}`} hitSlop={8} onPress={() => {
          remove();
          if (sure) deletePhoto(photo.id);
          setSure(!sure);
        }}>
          <Ionicons name={sure ? 'checkmark-circle' : 'trash-outline'} size={22} color={sure ? colors.error : colors.muted} />
        </Pressable>
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64 },
  entry: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 36 },
  divider: { borderTopWidth: 1, borderTopColor: colors.bg },
  pair: { flexDirection: 'row', gap: space.md },
  shot: { width: '100%', aspectRatio: 3 / 4, borderRadius: radius.md, backgroundColor: colors.sunken },
}));
