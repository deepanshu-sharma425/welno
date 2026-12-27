/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isBarcode, lookUp, toScan } from '../src/lib/barcode.ts';

test('only real barcodes are looked up', () => {
  for (const code of ['8901058851298', '8901262010016', '012000161155', '96385074']) assert.ok(isBarcode(code), code);
  for (const code of ['8901058851297', '890105885129', '', 'https://x.y', '12345']) assert.ok(!isBarcode(code), code);
});

const label = { 'energy-kcal_100g': 389, proteins_100g: 8.2, carbohydrates_100g: 59.6, fat_100g: 13.5 };
test('a product becomes a food with its servings', () => {
  const { food, complete } = toScan('8901058851298', { product_name: ' Masala  Noodles ', brands: 'Maggi,Nestlé', serving_quantity: '70', product_quantity: 280, nutriments: label });
  assert.ok(complete);
  assert.deepEqual(food, {
    name: 'Masala Noodles (Maggi)', code: '8901058851298', custom: true, kcal: 389, protein: 8.2, carbs: 59.6, fat: 13.5,
    portions: [{ label: 'serving', grams: 70 }, { label: 'whole pack', grams: 280 }],
  });
  assert.equal(toScan('1', { product_name: 'Maggi noodles', brands: 'Maggi', nutriments: label }).food.name, 'Maggi noodles', 'the brand isn’t said twice');
  assert.equal(toScan('1', { product_name: 'x', nutriments: { ...label, 'energy-kcal_100g': undefined, energy_100g: 1628 } }).food.kcal, 389.1, 'energy can come in kJ');
});

test('missing or impossible numbers are left for the person to check', () => {
  assert.ok(!toScan('1', { product_name: 'x', nutriments: { ...label, fat_100g: '' } }).complete);
  assert.ok(!toScan('1', { product_name: 'x', nutriments: { ...label, 'energy-kcal_100g': 1628 } }).complete, 'kJ typed as kcal');
  assert.ok(!toScan('1', { product_name: 'x', nutriments: { ...label, carbohydrates_100g: 95 } }).complete);
  assert.ok(!toScan('1', { nutriments: label }).complete, 'no name');
  assert.ok(toScan('1', { product_name: 'Water', nutriments: { 'energy-kcal_100g': 0, proteins_100g: 0, carbohydrates_100g: 0, fat_100g: 0 } }).complete, 'zero is a number');
});

test('looking up tells "not there" from "not reachable"', async () => {
  const answer = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as typeof fetch;
  assert.equal(await lookUp('8901058851298', answer(404, { status: 0 })), null);
  assert.equal((await lookUp('8901058851298', answer(200, { product: { product_name: 'x', nutriments: label } })))?.complete, true);
  await assert.rejects(lookUp('8901058851298', answer(503, {})));
});
