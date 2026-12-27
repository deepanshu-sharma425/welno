import type { Pose } from './store';
// A browser can clear what a site has stored whenever it likes, so photos are only kept on a phone.
export const canKeepPhotos = false;
export const photoUri = (_id: string) => '';
export const addPhoto = async (_uri: string, _pose: Pose) => {};
export const deletePhoto = (_id: string) => {};
export const deletePhotos = (_owner: string) => {};
