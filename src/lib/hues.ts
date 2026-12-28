// The colours that set the parts of the app apart. Pure, so that how well they can be read is tested in Node.

/** Each one always stands for the same things. All are bright enough for black on top. */
export const hues = {
  /** Workouts and strength. */ violet: '#A18BFF',
  /** Recovery and the body. */ pink: '#F57FB8',
  /** Food. */ green: '#45C97A',
  /** Stats and time. */ blue: '#6AA6FF',
  /** Weight, water and the coach. */ sky: '#4DBBF2',
  /** Steps and mobility. */ teal: '#22C2A5',
  /** Calories burned, cardio and the streak. */ orange: '#FF8F45',
  /** Records and trophies. */ gold: '#F5B82E',
};
/** The last one is the theme colour someone picked. */
export type Hue = keyof typeof hues | 'accent';
/** For lists where every row gets another one. */
export const inTurn = (i: number) => (['violet', 'orange', 'teal', 'pink', 'blue', 'gold', 'green', 'sky'] as const)[i % 8];

export type Tone = {
  /** Behind an icon, with black on it. */ fill: string;
  /** For icons and lines on a tile or card. */ ink: string;
  /** Behind words. */ tint: string;
  /** At the top of a page. */ glow: string;
};

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hexOf = (rgb: number[]) => `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;
export const mix = (a: string, b: string, t: number) => {
  const [x, y] = [channels(a), channels(b)];
  return hexOf(x.map((c, i) => c + (y[i] - c) * t));
};

const light = (hex: string) => channels(hex).map((c) => c / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
/** How far apart two colours are in brightness, from 1 to 21. Words need 4.5, and icons and lines 3. */
export const contrast = (a: string, b: string) => {
  const [x, y] = [light(a), light(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

type Around = { isDark: boolean; surface: string; bg: string; /** Quiet text, the hardest to read on a colour. */ muted: string };
export function toneOf(color: string, { isDark, surface, bg, muted }: Around): Tone {
  // As strong as it can be with quiet text still easy to read on it. A dark red has to stay fainter than a light green.
  let strength = isDark ? 0.24 : 0.4;
  const glow = () => mix(isDark ? bg : surface, color, strength);
  while (contrast(muted, glow()) < 4.6) strength -= 0.01;
  const tint = mix(surface, color, isDark ? 0.17 : 0.2);
  // A deeper shade for white pages. Only adding black would turn orange into brown.
  const deep = hexOf(channels(color).map((c) => 255 * (c / 255) ** 1.6));
  let ink = isDark ? color : deep;
  for (let black = 0; contrast(ink, tint) < 3.2; black += 0.02) ink = mix(deep, '#000000', black);
  return { fill: color, ink, tint, glow: glow() };
}
