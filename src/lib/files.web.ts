/** Downloads a file, or offers it to other apps where the browser can. */
async function give(name: string, blob: Blob) {
  const file = new File([blob], name, { type: blob.type });
  if (blob.type.startsWith('image/') && navigator.canShare?.({ files: [file] })) {
    try {
      return await navigator.share({ files: [file] });
    } catch (error) {
      if ((error as Error).name === 'AbortError') return; // They closed it.
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
export const shareTable = (name: string, csv: string) => give(name, new Blob([csv], { type: 'text/csv' }));
export const sharePicture = (name: string, base64: string) =>
  give(name, new Blob([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], { type: 'image/png' }));
/** What a file holds, as base64. */
export async function base64Of(uri: string): Promise<string> {
  const blob = await (await fetch(uri)).blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export const forget = (uri: string) => URL.revokeObjectURL(uri);
