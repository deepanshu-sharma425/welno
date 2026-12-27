// Progress photos. They are files in the app's own folder on this phone, and are never sent anywhere.
import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { get, set, type Pose } from './store';
import { dayKey } from './training';

export const canKeepPhotos = true;
const folder = () => new Directory(Paths.document, 'progress');
const fileOf = (id: string) => new File(folder(), `${id}.jpg`);
export const photoUri = (id: string) => fileOf(id).uri;

/** Keeps a copy of a picture that was just taken or picked. */
export async function addPhoto(uri: string, pose: Pose) {
  const { account } = get();
  if (!account) return;
  folder().create({ idempotent: true, intermediates: true });
  const id = randomUUID();
  await new File(uri).copy(fileOf(id));
  set({ photos: [{ id, day: dayKey(Date.now()), pose, owner: account.id }, ...get().photos] });
}

const erase = (id: string) => {
  const file = fileOf(id);
  if (file.exists) file.delete();
};
export function deletePhoto(id: string) {
  erase(id);
  set({ photos: get().photos.filter((p) => p.id !== id) });
}
/** Every photo of one account, when it's deleted. */
export function deletePhotos(owner: string) {
  const { photos } = get();
  photos.filter((p) => p.owner === owner).forEach((p) => erase(p.id));
  set({ photos: photos.filter((p) => p.owner !== owner) });
}
