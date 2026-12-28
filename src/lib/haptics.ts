import * as Haptics from 'expo-haptics';
import { Platform, Vibration } from 'react-native';
import { buildUpTimes } from './moments';
import { get } from './store';

const { AndroidHaptics, ImpactFeedbackStyle: Impact, NotificationFeedbackType: Notice } = Haptics;
const quiet = () => {};
const enabled = () => Platform.OS !== 'web' && get().look.haptics;
const android = Platform.OS === 'android';
const version = android ? Number(Platform.Version) : 0;

/** Each effect on both platforms. The finer ones only exist on newer versions of Android, and asking an older one for them does nothing at all. */
const effects = {
  tick: [version >= 34 ? AndroidHaptics.Segment_Frequent_Tick : AndroidHaptics.Clock_Tick, () => Haptics.selectionAsync()],
  notch: [version >= 34 ? AndroidHaptics.Segment_Tick : AndroidHaptics.Context_Click, () => Haptics.impactAsync(Impact.Light)],
  tap: [AndroidHaptics.Clock_Tick, () => Haptics.selectionAsync()],
  off: [version >= 34 ? AndroidHaptics.Toggle_Off : AndroidHaptics.Clock_Tick, () => Haptics.impactAsync(Impact.Soft)],
  on: [version >= 34 ? AndroidHaptics.Toggle_On : AndroidHaptics.Context_Click, () => Haptics.impactAsync(Impact.Rigid)],
  press: [AndroidHaptics.Virtual_Key, () => Haptics.impactAsync(Impact.Soft)],
  drop: [version >= 30 ? AndroidHaptics.Gesture_End : AndroidHaptics.Virtual_Key, () => Haptics.impactAsync(Impact.Light)],
  grab: [version >= 34 ? AndroidHaptics.Drag_Start : AndroidHaptics.Context_Click, () => Haptics.impactAsync(Impact.Medium)],
  bump: [AndroidHaptics.Context_Click, () => Haptics.impactAsync(Impact.Medium)],
  remove: [AndroidHaptics.Long_Press, () => Haptics.impactAsync(Impact.Rigid)],
  success: [version >= 30 ? AndroidHaptics.Confirm : AndroidHaptics.Context_Click, () => Haptics.notificationAsync(Notice.Success)],
  error: [version >= 30 ? AndroidHaptics.Reject : AndroidHaptics.Long_Press, () => Haptics.notificationAsync(Notice.Error)],
} as const;
type Effect = keyof typeof effects;

function play(effect: Effect) {
  const [onAndroid, onApple] = effects[effect];
  (android ? Haptics.performAndroidHapticsAsync(onAndroid) : onApple()).catch(quiet);
}

const strength: Effect[] = ['tick', 'notch', 'tap', 'off', 'on', 'press', 'drop', 'grab', 'bump', 'remove', 'success', 'error'];
let waiting: Effect | null = null;
/** One touch gives one effect. When a button and what it does both ask, only the strongest plays, a moment later. */
function ask(effect: Effect) {
  if (!enabled()) return;
  if (waiting === null) {
    void Promise.resolve().then(() => {
      // Checked again, so the tap that turns haptics off is already silent.
      if (waiting && enabled()) play(waiting);
      waiting = null;
    });
  }
  if (waiting === null || strength.indexOf(effect) > strength.indexOf(waiting)) waiting = effect;
}

let last = 0;
/** One notch of a dial. Fast flicks skip some, because a motor asked too often buzzes instead of ticking. */
export function tick(strong = false) {
  const now = Date.now();
  if (now - last < 32 || !enabled()) return;
  last = now;
  play(strong ? 'notch' : 'tick');
}

/** Choosing an option or stepping a value. */
export const tap = () => ask('tap');
/** A switch. */
export const flip = (on: boolean) => ask(on ? 'on' : 'off');
/** A full-size button. */
export const press = () => ask('press');
/** Something was picked up and moves with the finger, and was let go again. */
export const grab = () => ask('grab');
export const drop = () => ask('drop');
/** Something came to a stop: the end of a dial, or a page that comes up by itself. */
export const bump = () => ask('bump');
/** Something was completed, such as a set. */
export const success = () => ask('success');
/** Something was deleted or undone. */
export const remove = () => ask('remove');
/** Something didn't work. */
export const fail = () => ask('error');

const pulses = (gap: number, ...effects: Effect[]) => effects.forEach((effect, i) => (i ? setTimeout(() => ask(effect), i * gap) : ask(effect)));
/** A workout begins. */
export const begin = () => pulses(110, 'tap', 'press', 'grab');
/** A glass of water being poured. */
export const pour = () => pulses(75, 'press', 'tap', 'tick', 'tick');
/** Too much of something. It worked, so it isn't an error. */
export const warn = () => pulses(140, 'bump', 'bump');
/** One beat of a heart. */
export const thump = () => pulses(150, 'bump', 'tap');
/** The seconds just before a rest is over. */
export const soon = () => ask('grab');
/** The last set of an exercise, or a whole workout: a knock, then the usual success. */
export const complete = () => pulses(150, 'bump', 'success');

/** Ticks that come faster and firmer, and lead up to something `ms` from now. Gives back a way to stop them. */
export function buildUp(ms: number) {
  const ids = buildUpTimes(ms).map((at) => setTimeout(() => tick(at > ms / 2), at));
  return () => ids.forEach(clearTimeout);
}

/** A new record: three pulses that build up. */
export const celebrate = () => pulses(130, 'press', 'bump', 'success');
/** A rest is over. Long enough to notice with the phone lying on a bench. */
export const restOver = () => {
  if (enabled()) Vibration.vibrate(400);
};
