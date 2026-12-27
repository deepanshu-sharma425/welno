// Hands a file to the phone's share sheet, from where it can be saved, sent or opened.
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

async function share(name: string, mimeType: string, write: (file: File) => void) {
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  write(file);
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: name });
}
export const shareTable = (name: string, csv: string) => share(name, 'text/csv', (f) => f.write(csv));
export const sharePicture = (name: string, base64: string) => share(name, 'image/png', (f) => f.write(base64, { encoding: 'base64' }));
/** What a file holds, as base64. */
export const base64Of = (uri: string) => new File(uri).base64();

/** Deletes a file that is no longer needed. */
export const forget = (uri: string) => {
  const file = new File(uri);
  if (file.exists) file.delete();
};
