import type { Gear } from './staples.ts';

/** One exercise of a programme. `main` lifts follow the programme's weekly sets and reps, and `link` makes a superset with the next one. */
export type Slot = { name: string; sets: number; reps: number; seconds?: number; main?: true; link?: true };
export type Program = {
  id: string; title: string;
  /** One line for the list, and a few sentences for its own page. */
  summary: string; about: string;
  level: 'Beginner' | 'Some experience'; weeks: number; gear: Gear[];
  /** One week, in order. */
  days: { title: string; items: Slot[] }[];
  /** Sets and reps of the main lifts, week by week. Without it everything stays as written. */
  waves?: [sets: number, reps: number][];
};

const main = (name: string, sets: number, reps: number): Slot => ({ name, sets, reps, main: true });
const lift = (name: string, sets: number, reps: number): Slot => ({ name, sets, reps });
const hold = (name: string, sets: number, seconds: number): Slot => ({ name, sets, reps: 0, seconds });
/** Two exercises done back to back. */
const pair = (a: Slot, b: Slot): Slot[] => [{ ...a, link: true }, b];

const [BENCH, ROW, SQUAT, PRESS, HINGE] = ['Barbell Bench Press - Medium Grip', 'Bent Over Barbell Row', 'Barbell Squat', 'Standing Military Press', 'Romanian Deadlift'];

export const programs: Program[] = [
  {
    id: 'basics', title: 'Full body basics', level: 'Beginner', weeks: 8, gear: ['Dumbbells', 'Barbell', 'Bench', 'Cables', 'Machines'],
    summary: 'Three gym days a week that teach the main lifts.',
    about: 'Every session works the whole body, so you practise each lift often. Start light. The weight goes up whenever you reach all your reps, and halfway through the reps come down so you can lift more.',
    waves: [[3, 10], [3, 10], [3, 10], [3, 10], [3, 8], [3, 8], [3, 8], [3, 8]],
    days: [
      { title: 'Full body A', items: [main(SQUAT, 3, 10), main(BENCH, 3, 10), lift('Seated Cable Rows', 3, 12), lift('Dumbbell Bicep Curl', 2, 12), hold('Plank', 3, 30)] },
      { title: 'Full body B', items: [main(HINGE, 3, 10), main(PRESS, 3, 10), lift('Wide-Grip Lat Pulldown', 3, 12), lift('Triceps Pushdown', 2, 12), lift('Dead Bug', 3, 10)] },
      { title: 'Full body C', items: [main('Leg Press', 3, 10), main('Dumbbell Bench Press', 3, 10), lift('One-Arm Dumbbell Row', 3, 12), lift('Side Lateral Raise', 3, 15), lift('Standing Calf Raises', 3, 15)] },
    ],
  },
  {
    id: 'home', title: 'Dumbbells at home', level: 'Beginner', weeks: 6, gear: ['Dumbbells'],
    summary: 'Three days a week with nothing but a pair of dumbbells.',
    about: 'Short sessions with arm exercises paired up to save time. When your dumbbells run out of weight, add reps instead.',
    days: [
      { title: 'Home A', items: [lift('Dumbbell Squat', 3, 12), lift('Pushups', 3, 10), lift('Bent Over Two-Dumbbell Row', 3, 12), lift('Side Lateral Raise', 3, 12), hold('Plank', 3, 30)] },
      { title: 'Home B', items: [lift('Stiff-Legged Dumbbell Deadlift', 3, 12), lift('Standing Dumbbell Press', 3, 10), ...pair(lift('Dumbbell Bicep Curl', 3, 12), lift('Standing Dumbbell Triceps Extension', 3, 12)), lift('Dead Bug', 3, 10)] },
      { title: 'Home C', items: [lift('Dumbbell Lunges', 3, 10), lift('Push-Up Wide', 3, 10), lift('Reverse Flyes', 3, 12), ...pair(lift('Hammer Curls', 3, 12), lift('Tricep Dumbbell Kickback', 3, 12)), lift('Reverse Crunch', 3, 12)] },
    ],
  },
  {
    id: 'no-kit', title: 'No equipment', level: 'Beginner', weeks: 6, gear: [],
    summary: 'Three days a week on the floor at home or anywhere else.',
    about: 'Bodyweight only. You add a rep whenever you reach the target on every set, so it keeps getting harder by itself.',
    days: [
      { title: 'Bodyweight A', items: [lift('Bodyweight Squat', 3, 15), lift('Pushups', 3, 8), lift('Butt Lift (Bridge)', 3, 15), lift('Dead Bug', 3, 10), hold('Plank', 3, 30)] },
      { title: 'Bodyweight B', items: [lift('Bodyweight Walking Lunge', 3, 10), lift('Incline Push-Up', 3, 12), lift('Single Leg Glute Bridge', 3, 10), lift('Crunches', 3, 15), hold('Side Bridge', 2, 20)] },
      { title: 'Bodyweight C', items: [lift('Bodyweight Squat', 4, 15), lift('Push-Ups - Close Triceps Position', 3, 6), lift('Glute Kickback', 3, 15), lift('Mountain Climbers', 3, 20), lift('Reverse Crunch', 3, 12)] },
    ],
  },
  {
    id: 'upper-lower', title: 'Upper and lower', level: 'Some experience', weeks: 8, gear: ['Dumbbells', 'Barbell', 'Bench', 'Cables', 'Machines'],
    summary: 'Four days a week, each muscle trained twice.',
    about: 'Two upper body days and two leg days. The big lifts start at ten reps and come down to six as the weight goes up. The smaller ones stay at higher reps for muscle.',
    waves: [[3, 10], [3, 10], [4, 10], [4, 8], [4, 8], [4, 8], [4, 6], [4, 6]],
    days: [
      { title: 'Upper body 1', items: [main(BENCH, 3, 10), main(ROW, 3, 10), lift('Seated Dumbbell Press', 3, 10), lift('Wide-Grip Lat Pulldown', 3, 12), ...pair(lift('Dumbbell Bicep Curl', 3, 12), lift('Triceps Pushdown', 3, 12))] },
      { title: 'Lower body 1', items: [main(SQUAT, 3, 10), lift(HINGE, 3, 10), lift('Leg Extensions', 3, 12), lift('Lying Leg Curls', 3, 12), lift('Standing Calf Raises', 3, 15)] },
      { title: 'Upper body 2', items: [main(PRESS, 3, 10), lift('Seated Cable Rows', 3, 10), lift('Incline Dumbbell Press', 3, 10), lift('Face Pull', 3, 15), ...pair(lift('Hammer Curls', 3, 12), lift('Cable Rope Overhead Triceps Extension', 3, 12))] },
      { title: 'Lower body 2', items: [main('Barbell Deadlift', 3, 8), lift('Leg Press', 3, 12), lift('Seated Leg Curl', 3, 12), lift('Seated Calf Raise', 3, 15), lift('Cable Crunch', 3, 15)] },
    ],
  },
  {
    id: 'push-pull-legs', title: 'Push, pull, legs', level: 'Some experience', weeks: 6, gear: ['Dumbbells', 'Barbell', 'Bench', 'Cables', 'Machines', 'Pull-up bar'],
    summary: 'Six days a week for people who love the gym.',
    about: 'Pushing, pulling and legs, twice over. The first round of the week is heavier and the second has more reps. Miss a day and carry on with the next one.',
    waves: [[4, 8], [4, 8], [4, 8], [4, 6], [4, 6], [4, 6]],
    days: [
      { title: 'Push 1', items: [main(BENCH, 4, 8), lift('Seated Dumbbell Press', 3, 10), lift('Incline Dumbbell Press', 3, 10), lift('Side Lateral Raise', 3, 15), lift('Triceps Pushdown', 3, 12)] },
      { title: 'Pull 1', items: [main(ROW, 4, 8), lift('Pullups', 3, 6), lift('Seated Cable Rows', 3, 10), lift('Face Pull', 3, 15), lift('Barbell Curl', 3, 10)] },
      { title: 'Legs 1', items: [main(SQUAT, 4, 8), lift(HINGE, 3, 10), lift('Leg Press', 3, 12), lift('Lying Leg Curls', 3, 12), lift('Standing Calf Raises', 4, 12)] },
      { title: 'Push 2', items: [main(PRESS, 4, 8), lift('Dumbbell Bench Press', 3, 12), lift('Cable Crossover', 3, 15), lift('Side Lateral Raise', 3, 15), lift('Cable Rope Overhead Triceps Extension', 3, 12)] },
      { title: 'Pull 2', items: [lift('Wide-Grip Lat Pulldown', 4, 12), lift('One-Arm Dumbbell Row', 3, 12), lift('Reverse Flyes', 3, 15), lift('Hammer Curls', 3, 12), lift('Dumbbell Shrug', 3, 12)] },
      { title: 'Legs 2', items: [main('Barbell Deadlift', 4, 8), lift('Dumbbell Lunges', 3, 12), lift('Leg Extensions', 3, 15), lift('Seated Leg Curl', 3, 15), lift('Seated Calf Raise', 4, 15)] },
    ],
  },
  {
    id: 'strength', title: 'Strength block', level: 'Some experience', weeks: 8, gear: ['Dumbbells', 'Barbell', 'Bench', 'Cables', 'Pull-up bar'],
    summary: 'Three heavy days a week for a bigger squat, bench and deadlift.',
    about: 'Few exercises, long rests. Reps on the main lifts drop from six to three over the weeks while the weight climbs. Know how to do each lift safely before you start.',
    waves: [[4, 6], [4, 6], [4, 6], [5, 5], [5, 5], [5, 5], [5, 3], [5, 3]],
    days: [
      { title: 'Squat day', items: [main(SQUAT, 4, 6), main(BENCH, 4, 6), lift('Seated Cable Rows', 3, 10), hold('Plank', 3, 45)] },
      { title: 'Deadlift day', items: [main('Barbell Deadlift', 4, 6), main(PRESS, 4, 6), lift('Pullups', 3, 6), lift('Dead Bug', 3, 10)] },
      { title: 'Bench day', items: [main(BENCH, 4, 6), lift(HINGE, 3, 8), main(ROW, 4, 6), lift('Close-Grip Barbell Bench Press', 3, 8)] },
    ],
  },
];
