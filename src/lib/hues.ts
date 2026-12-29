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

export type ThemeColor = { from: string; /** The other end, for a blend of two colours. */ to?: string; /** What a plain one runs into at the top of a page. */ near?: string;
  /** Older versions of the app only know the first six, and take this one instead. */ like: 'Red' | 'Orange' | 'Yellow' | 'Green' | 'Blue' | 'Pink' };
const themeColors = {
  Red: { from: '#F0322B', near: '#FF8A1F', like: 'Red' }, Orange: { from: '#FF8A1F', near: '#F5C518', like: 'Orange' },
  Yellow: { from: '#F5C518', near: '#FF8A1F', like: 'Yellow' }, Green: { from: '#35C26B', near: '#F5C518', like: 'Green' },
  Teal: { from: '#1FC2A7', near: '#4C93FF', like: 'Green' }, Blue: { from: '#4C93FF', near: '#A07BFF', like: 'Blue' },
  Violet: { from: '#A07BFF', near: '#FF6B9A', like: 'Blue' }, Pink: { from: '#FF6B9A', near: '#A07BFF', like: 'Pink' },
  Sunset: { from: '#FF9238', to: '#F5589E', like: 'Orange' }, Berry: { from: '#FF6FA5', to: '#A67DFF', like: 'Pink' },
  Galaxy: { from: '#9C7DFF', to: '#3FBBFF', like: 'Blue' }, Ocean: { from: '#4AA3FF', to: '#25CDB5', like: 'Blue' },
  Aurora: { from: '#35D38A', to: '#7C9BFF', like: 'Green' }, Citrus: { from: '#FFC52E', to: '#6FD66A', like: 'Yellow' },
} satisfies Record<string, ThemeColor>;
export type Accent = keyof typeof themeColors;
/** Colour themes. All are bright enough for black text on top. */
export const accents: Record<Accent, ThemeColor> = themeColors;

/** What each colour runs into, where there's room for two. */
export const partners: Record<keyof typeof hues, string> = {
  violet: hues.pink, pink: hues.violet, green: hues.gold, blue: hues.violet, sky: hues.violet, teal: hues.sky, orange: hues.pink, gold: hues.orange,
};

/** The look someone picked: full colour, quieter ones, or only one. */
export type Level = 'bright' | 'soft' | 'one';
export type Tone = {
  /** Behind an icon, with black on it, and what it runs into. */ fill: string; sweep: string;
  /** For icons and lines on a tile or card. */ ink: string;
  /** Behind words. */ tint: string;
  /** At the top of a page, on the left and on the right. */ glow: string; glowEnd: string;
  /** A card in this colour, from one corner to the other, and what's written and drawn on it. */ card: { from: string; to: string; ink: string; quiet: string; mark: string };
  /** Behind something in 3D: where the picture ends, and the light in its middle. White is easy to read on the first. */ deep: string; halo: string;
};

/** A surface that runs from one colour into another. */
export const blend = (from: string, to: string, way = '115deg') => ({ backgroundColor: from, ...(from !== to && { backgroundImage: `linear-gradient(${way}, ${from}, ${to})` }) });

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

type Around = { isDark: boolean; surface: string; bg: string; /** Always dark, in both modes. */ panel: string; ink: string; /** Quiet text, the hardest to read on a colour. */ muted: string };
const BLACK = '#0B0B0B';
/** A darker shade that keeps its colour, where only adding black would make it dull. */
const shade = (color: string, richer: number, light: number) => hexOf(channels(color).map((c) => 255 * (c / 255) ** richer * light));
const isWarm = (color: string) => { const [r, g, b] = channels(color); return r > g && g > b * 1.4 && g > 90; };

export function toneOf(color: string, partner: string, level: Exclude<Level, 'one'>, { isDark, surface, bg, panel, ink: words, muted }: Around): Tone {
  const bright = level === 'bright';
  // As strong as it can be with quiet text still easy to read on it. A dark red has to stay fainter than a light green.
  const washed = (base: string, of: string, wanted: number) => {
    let strength = wanted * (bright ? 1.5 : 1);
    while (contrast(muted, mix(base, of, strength)) < 4.6) strength -= 0.01;
    return mix(base, of, strength);
  };
  const glow = (of: string) => washed(isDark ? bg : surface, of, isDark ? 0.24 : 0.4);
  const tint = washed(surface, color, isDark ? 0.17 : 0.2);
  // A deeper shade for white pages. Only adding black would turn orange into brown.
  const deep = hexOf(channels(color).map((c) => 255 * (c / 255) ** 1.6));
  let ink = isDark ? color : deep;
  for (let black = 0; contrast(ink, tint) < 3.2; black += 0.02) ink = mix(deep, '#000000', black);
  let quiet = mix(BLACK, color, 0.4);
  for (let t = 0.4; contrast(quiet, color) < 4.6 && t > 0; t -= 0.02) quiet = mix(BLACK, color, t);
  // The light behind a model may be strong, but where words are it has to be dark.
  let light = 0.46;
  // Dark orange and dark yellow are brown, so those lean on the colour they run into, or on rose.
  const lit = isWarm(color) ? mix(color, isWarm(partner) ? '#D9388F' : partner, 0.85) : color;
  while (contrast('#A8A8A8', shade(lit, 1.9, light)) < 4.6) light -= 0.01;
  return {
    fill: color, sweep: bright ? mix(color, partner, 0.5) : color, ink, tint, glow: glow(color), glowEnd: glow(bright ? partner : color),
    card: bright ? { from: mix(color, '#FFFFFF', 0.4), to: color, ink: BLACK, quiet, mark: BLACK } : { from: tint, to: tint, ink: words, quiet: muted, mark: ink },
    deep: bright ? shade(lit, 1.9, light) : panel, halo: bright ? shade(lit, 1.3, 0.72) : panel,
  };
}
