// A browser gets the newest version whenever a page loads, so there's nothing to ask.
export const useUpdate = () => ({ able: false, waiting: false, here: false, progress: null as number | null, made: null as Date | null });
export const useLookout = () => {};
export const lookForUpdate = async () => false;
export const update = async (_background: string, _here: boolean) => window.location.reload();
/** After a release, a page that was already open may ask for a part that's gone. Loading it again helps. */
export const repair = async (_background: string) => window.location.reload();
