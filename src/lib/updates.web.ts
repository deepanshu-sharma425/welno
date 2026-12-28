// A browser gets the newest version whenever a page loads.
export const useNewVersion = (_background: string) => {};
/** After a release, a page that was already open may ask for a part that's gone. Loading it again helps. */
export const repair = async (_background: string) => window.location.reload();
