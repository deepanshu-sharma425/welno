import type { IconName } from './routines';

export type NewsItem = { icon: IconName; title: string; text: string };
export type News = { /** The day it came out, with a letter behind it for a second one that day, so a newer one always sorts later. */ id: string; items: NewsItem[] };

/** What's new in Welno, newest first. The server hands this out too, so a phone can say what a new version brings before it has it. */
export const news: News[] = [
  {
    id: '2026-12-31',
    items: [
      { icon: 'time', title: 'Workout totals refresh right away', text: 'Home and Stats now count short workouts in the same minutes you see in History.' },
      { icon: 'shield-checkmark', title: 'Choose when to use AI', text: 'Request a coach’s note from your workout summary. Meal analysis and coach chat now ask separately. Reset access in Settings.' },
    ],
  },
  {
    id: '2026-12-30',
    items: [
      { icon: 'footsteps', title: 'Walking counts toward active calories', text: 'Home and Stats now include walking. See active calories separately from your estimated burn including rest.' },
      { icon: 'calendar', title: 'Look back at any day', text: 'Move between weeks on Home and tap a date to see your numbers for that day.' },
      { icon: 'flag', title: 'Follow your weight target', text: 'Set a target from Home and see how far you have come. Changing your training goal also updates calorie and macro targets.' },
    ],
  },
  {
    id: '2026-12-29',
    items: [
      { icon: 'color-palette', title: 'Brighter, in 14 themes', text: 'Fuller colours all over the app, and eight new themes, such as Sunset, Ocean and Galaxy. Pick yours in Settings, or choose Soft for a calmer look.' },
      { icon: 'cube', title: 'Ten new 3D models', text: 'A robot for your coach, a bowl for your meals, a calendar of your workouts, a clock for your reminders and more. Turn them with a finger.' },
    ],
  },
  {
    id: '2026-12-28d',
    items: [
      { icon: 'color-palette', title: 'More colour', text: 'Workouts, recovery, food and stats each have a colour of their own, from the menu to the charts. Prefer it calm? Choose One colour in Settings.' },
    ],
  },
  {
    id: '2026-12-28c',
    items: [
      { icon: 'footsteps', title: 'Your own step target', text: 'Choose how many steps to aim for in a day. Tap the number next to Steps on Home, then turn the dial or type any number.' },
    ],
  },
  {
    id: '2026-12-28b',
    items: [
      { icon: 'phone-portrait', title: 'More you can feel', text: 'A rest counts down its last three seconds in your hand, 3D models click as they spin, and the menu, dials, switches and trophies each have a feel of their own.' },
      { icon: 'stats-chart', title: 'Slide over your charts', text: 'Move a finger along a chart to read every point, with a tick for each.' },
      { icon: 'heart', title: 'Your own heartbeat', text: 'With a watch connected, hold the heart on Recovery to feel your resting heart rate.' },
    ],
  },
  {
    id: '2026-12-28',
    items: [
      { icon: 'trophy', title: 'Nine kinds of trophies', text: 'For streaks, workouts, weight lifted, records, hours, calories, steps, food, and one for all-rounders. Each has six levels, from bronze to diamond.' },
      { icon: 'cloud-download', title: 'You choose when to update', text: 'Welno tells you when there’s a new version and what’s in it. Update right away, or keep going and get it the next time you start Welno.' },
      { icon: 'cube', title: 'More in 3D, and more motion', text: 'New models on your weight, steps, workouts and more pages, and everything moves more smoothly.' },
    ],
  },
];
