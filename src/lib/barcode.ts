// Packaged food from its barcode, looked up in Open Food Facts. Pure apart from the one request, so it can be tested in Node.
import type { Food, Portion } from './nutrition.ts';

/** Whether the last digit agrees with the others, as on every real product. Catches a misread or a typing slip. */
export function isBarcode(code: string): boolean {
  if (!/^(\d{8}|\d{12,14})$/.test(code)) return false;
  const digits = [...code].map(Number).reverse();
  return digits.reduce((sum, d, i) => sum + d * (i % 2 ? 3 : 1), 0) % 10 === 0;
}

type Product = {
  product_name?: string; product_name_en?: string; brands?: string; serving_quantity?: number | string; product_quantity?: number | string;
  nutriments?: Record<string, number | string | undefined>;
};
/** What was found, and whether it has every number needed to log it. */
export type Scan = { food: Food; complete: boolean };

const amount = (x: unknown) => (x === undefined || x === null || x === '' || !Number.isFinite(Number(x)) || Number(x) < 0 ? undefined : Number(x));
const round = (x: number) => Math.round(x * 10) / 10;

export function toScan(code: string, p: Product): Scan {
  const n = p.nutriments ?? {};
  const kj = amount(n['energy-kj_100g']) ?? amount(n.energy_100g);
  const kcal = amount(n['energy-kcal_100g']) ?? (kj === undefined ? undefined : kj / 4.184);
  const [protein, carbs, fat] = [amount(n.proteins_100g), amount(n.carbohydrates_100g), amount(n.fat_100g)];
  const title = (p.product_name_en || p.product_name || '').trim().replace(/\s+/g, ' ');
  const brand = (p.brands ?? '').split(',')[0].trim();
  const name = (brand && !title.toLowerCase().includes(brand.toLowerCase()) ? `${title} (${brand})` : title).slice(0, 80);
  const portions: Portion[] = [];
  const [serving, pack] = [amount(p.serving_quantity), amount(p.product_quantity)];
  if (serving && serving <= 1000) portions.push({ label: 'serving', grams: serving });
  if (pack && pack <= 2000 && pack !== serving) portions.push({ label: 'whole pack', grams: pack });
  const known = [kcal, protein, carbs, fat].every((x) => x !== undefined);
  // Anyone can edit these, so numbers that can't be right go back to the person to check.
  const possible = known && kcal! <= 902 && protein! + carbs! + fat! <= 102;
  return {
    food: { name, code, custom: true, portions, kcal: round(kcal ?? 0), protein: round(protein ?? 0), carbs: round(carbs ?? 0), fat: round(fat ?? 0) },
    complete: possible && title !== '',
  };
}

const FIELDS = 'product_name,product_name_en,brands,serving_quantity,product_quantity,nutriments';
/** Looks a barcode up. Null when nobody has added it yet. Throws when the service can't be reached. */
export async function lookUp(code: string, get: typeof fetch = fetch): Promise<Scan | null> {
  const response = await get(`https://world.openfoodfacts.org/api/v2/product/${code}?fields=${FIELDS}`, {
    headers: { 'User-Agent': 'FoodLog/1.0' }, signal: AbortSignal.timeout(12_000),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Open Food Facts returned ${response.status}`);
  const { product } = (await response.json()) as { product?: Product };
  return product ? toScan(code, product) : null;
}
