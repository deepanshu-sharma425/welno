import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import type { Pose } from './store';

export type Picture = { uri: string; width: number; height: number };
/** A meal to log, or which side of the body. */
type Purpose = 'meal' | Pose;
const options = { mediaTypes: ['images'], quality: 1 } satisfies ImagePicker.ImagePickerOptions;
/** What a picture was wanted for. Kept outside the app's memory, because a phone short of it may close the app while the camera is open. */
const WANTED = 'fitness.picture-for';

const first = (result: ImagePicker.ImagePickerResult | ImagePicker.ImagePickerErrorResult | null): Picture | null =>
  (result && 'assets' in result && result.assets?.[0]) || null;

/** Takes a photo or picks one. Null when they changed their mind. */
export async function getPicture(purpose: Purpose, from: 'camera' | 'library'): Promise<Picture | 'blocked' | null> {
  if (from === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return 'blocked';
  localStorage.setItem(WANTED, purpose);
  const result = await (from === 'camera' ? ImagePicker.launchCameraAsync(options) : ImagePicker.launchImageLibraryAsync(options));
  localStorage.removeItem(WANTED);
  return first(result);
}

/** A picture that was on its way when Android closed the app. Only for what it was taken for: a body photo must never be read as a meal. */
export async function lostPicture<P extends Purpose>(purposes: readonly P[]): Promise<{ picture: Picture; purpose: P } | null> {
  const purpose = purposes.find((p) => p === localStorage.getItem(WANTED));
  if (!purpose) return null;
  localStorage.removeItem(WANTED);
  const picture = first(await ImagePicker.getPendingResultAsync().catch(() => null));
  return picture && { picture, purpose };
}

/** A smaller JPEG. It also leaves behind the place and time that cameras write into a photo. */
export async function shrink({ uri, width, height }: Picture, longest: number, compress: number) {
  const image = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > longest) image.resize(width > height ? { width: longest } : { height: longest });
  const small = await image.renderAsync();
  return small.saveAsync({ format: SaveFormat.JPEG, compress, base64: true });
}
