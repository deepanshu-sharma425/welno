import type { IconName } from './routines';

export type NewsItem = { icon: IconName; title: string; text: string };
export type News = { /** The day it came out, with a letter behind it for a second one that day, so a newer one always sorts later. */ id: string; items: NewsItem[] };

/** What's new in Welno, newest first. The server hands this out too, so a phone can say what a new version brings before it has it. */
export const news: News[] = [
  {
    id: '2026-12-28',
    items: [
      { icon: 'trophy', title: 'Nine kinds of trophies', text: 'For streaks, workouts, weight lifted, records, hours, calories, steps, food, and one for all-rounders. Each has six levels, from bronze to diamond.' },
      { icon: 'cloud-download', title: 'You choose when to update', text: 'Welno tells you when there’s a new version and what’s in it. Update right away, or keep going and get it the next time you start Welno.' },
      { icon: 'cube', title: 'More in 3D, and more motion', text: 'New models on your weight, steps, workouts and more pages, and everything moves more smoothly.' },
    ],
  },
];
