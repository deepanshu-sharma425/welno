import { useRef, useState } from 'react';
import { ActivityIndicator, Linking, Platform, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { Field } from '@/components/Field';
import { FoodFacts } from '@/components/FoodFacts';
import { CanScene } from '@/components/Scenes';
import { Button, Card, IconButton, Screen, T } from '@/components/ui';
import { isBarcode, lookUp, type Scan } from '@/lib/barcode';
import { number } from '@/lib/format';
import { fail, success } from '@/lib/haptics';
import { sync } from '@/lib/api';
import { addCustomFood, get } from '@/lib/store';
import { makeStyles, radius, space, useTheme } from '@/theme';

type State = { step: 'scan' } | { step: 'busy' } | { step: 'found'; scan: Scan } | { step: 'missing'; code: string; scan?: Scan } | { step: 'error'; code: string; text: string };
// Browsers without their own scanner would have to fetch one from another company's server.
const canScan = Platform.OS !== 'web' || (typeof window !== 'undefined' && 'BarcodeDetector' in window);

/** Finds packaged food by its barcode. */
export default function ScanScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { day = '', meal = '' } = useLocalSearchParams<{ day?: string; meal?: string }>();
  const [permission, ask] = useCameraPermissions();
  const [state, setState] = useState<State>({ step: 'scan' });
  const [typed, setTyped] = useState('');
  const [problem, setProblem] = useState('');
  const amount = (name: string) => router.replace({ pathname: '/food/amount', params: { day, meal, name } });

  /** The camera reports the same barcode many times a second, until this screen is gone. */
  const busy = useRef(false);
  const find = async (code: string) => {
    if (busy.current) return;
    busy.current = true;
    // One they scanned or corrected before, so there's nothing to ask.
    const own = get().customFoods.find((f) => f.code === code);
    if (own) {
      success();
      return amount(own.name);
    }
    setState({ step: 'busy' });
    try {
      const scan = await lookUp(code);
      (scan?.complete ? success : fail)();
      setState(scan?.complete ? { step: 'found', scan } : { step: 'missing', code, scan: scan ?? undefined });
    } catch {
      fail();
      setState({ step: 'error', code, text: 'Couldn’t look it up. Check your connection and try again.' });
    }
    busy.current = false;
  };
  const create = (code: string, scan?: Scan) => {
    const { name = '', kcal, protein, carbs, fat } = scan?.food ?? {};
    router.replace({ pathname: '/food/create', params: { day, meal, code, name, ...(scan?.complete && { kcal: String(kcal), protein: String(protein), carbs: String(carbs), fat: String(fat) }) } });
  };
  const again = () => {
    setTyped('');
    setState({ step: 'scan' });
  };

  return (
    <Screen hue="green" bottomInset rising>
      <View style={styles.header}>
        <IconButton name="close" label="Close" onPress={() => (router.canGoBack() ? router.back() : router.replace('/food'))} />
        <T variant="title">Scan a barcode</T>
      </View>
      {state.step === 'scan' && (
        <>
          {!(canScan && permission?.granted) && <CanScene size={210} height={190} />}
          {canScan && (permission?.granted ? (
            <View style={styles.frame}>
              <CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a'] }}
                onBarcodeScanned={({ data }) => isBarcode(data) && void find(data)} />
              <View pointerEvents="none" style={styles.line} />
            </View>
          ) : permission && (
            <Card style={{ gap: space.lg }}>
              <T>Point your camera at the barcode on a pack, and its calories fill in by themselves.</T>
              <Button title={permission.canAskAgain ? 'Use the camera' : 'Allow the camera in phone settings'} icon="camera"
                onPress={() => void (permission.canAskAgain ? ask() : Linking.openSettings())} />
            </Card>
          ))}
          <View style={{ gap: space.md }}>
            <Field label={canScan ? 'Or type the number under it' : 'Type the number under the barcode'} value={typed} keyboardType="number-pad" maxLength={14}
              onChangeText={(v) => {
                setTyped(v.replace(/\D/g, ''));
                setProblem('');
              }} />
            {problem !== '' && <T accessibilityRole="alert" color={colors.error}>{problem}</T>}
            <Button title="Look it up" bg={canScan ? colors.surface : undefined} disabled={!typed} onPress={() => {
              if (isBarcode(typed)) return void find(typed);
              fail();
              setProblem('That isn’t a full barcode. Check the digits.');
            }} />
          </View>
        </>
      )}
      {state.step === 'busy' && <View style={styles.header}><ActivityIndicator color={colors.ink} /><T color={colors.muted}>Looking it up</T></View>}
      {state.step === 'found' && (
        <Card style={{ gap: space.lg }}>
          <View>
            <T variant="heading">{state.scan.food.name}</T>
            <T color={colors.muted}>Per 100 g: {number(state.scan.food.kcal)} kcal, protein {number(state.scan.food.protein, 1)} g, carbs {number(state.scan.food.carbs, 1)} g, fat {number(state.scan.food.fat, 1)} g</T>
          </View>
          <Button title="Use this" onPress={() => {
            const { food } = state.scan;
            // Another food may have the same name, so this one gets its number too.
            const clash = get().customFoods.some((f) => f.name === food.name);
            const named = clash ? { ...food, name: `${food.name.slice(0, 64)} ${food.code}` } : food;
            addCustomFood(named);
            void sync();
            amount(named.name);
          }} />
          <Button title="Correct the numbers" bg={colors.bg} onPress={() => create(state.scan.food.code!, state.scan)} />
          <FoodFacts />
        </Card>
      )}
      {state.step === 'missing' && (
        <Card style={{ gap: space.lg }}>
          <T variant="heading">{state.scan?.food.name ? `${state.scan.food.name} has no usable numbers yet` : 'This one isn’t in the list yet'}</T>
          <T color={colors.muted}>Copy them from the pack once. Next time you scan it, it’s there.</T>
          <Button title="Add it from the label" onPress={() => create(state.code, state.scan)} />
        </Card>
      )}
      {state.step === 'error' && (
        <Card style={{ gap: space.lg }}>
          <T>{state.text}</T>
          <Button title="Try again" onPress={() => void find(state.code)} />
        </Card>
      )}
      {state.step !== 'scan' && state.step !== 'busy' && <Button title="Scan something else" icon="barcode" bg={colors.surface} onPress={again} />}
    </Screen>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  frame: { height: 260, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.panel },
  line: { position: 'absolute', left: space.xxl, right: space.xxl, top: 129, height: 2, backgroundColor: colors.accent },
}));
