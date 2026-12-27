// Browsers can't show a reminder later without a push server.
export const allowReminders = async () => false;
export const setReminders = (_remind: { days: number[]; at: number } | null, _trainedToday: boolean, _next: string | null) => {};
