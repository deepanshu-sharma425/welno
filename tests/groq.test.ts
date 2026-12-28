/// <reference types="node" />
import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { ask, transcribe } from '../src/server/groq.ts';

const real = { fetch: globalThis.fetch, random: Math.random, error: console.error };
let calls: { key: string; model: string }[] = [];
let answer: (key: string, model: string) => Response;
const ok = () => Response.json({ choices: [{ message: { content: 'Well done.' } }], text: ' two roti ' });
const no = (status: number, headers = {}) => new Response('{}', { status, headers });
const question = { models: ['big', 'small'], messages: [], temperature: 0, tokens: 10, seconds: 5 };

beforeEach(() => {
  calls = [];
  console.error = () => {};
  process.env.GROQ_API_KEY = 'one';
  process.env.GROQ_API_KEY_2 = 'two';
  globalThis.fetch = (async (_, init) => {
    const key = new Headers(init?.headers).get('Authorization')!.replace('Bearer ', '');
    const model = init?.body instanceof FormData ? String(init.body.get('model')) : JSON.parse(String(init?.body)).model;
    calls.push({ key, model });
    return answer(key, model);
  }) as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = real.fetch;
  Math.random = real.random;
  console.error = real.error;
});

test('both keys share the load', async () => {
  answer = ok;
  for (const chance of [0.1, 0.9]) {
    Math.random = () => chance;
    assert.equal(await ask(question), 'Well done.');
    assert.equal(await transcribe(new Blob(['x']), 'meal.m4a', ''), 'two roti');
  }
  assert.deepEqual(calls.map((c) => c.key), ['two', 'two', 'one', 'one']);
});

test('one key works alone', async () => {
  answer = ok;
  delete process.env.GROQ_API_KEY_2;
  for (let i = 0; i < 20; i++) await ask(question);
  assert.ok(calls.length === 20 && calls.every((c) => c.key === 'one'));
});

test('a key that is refused or used up hands over to the other', async () => {
  Math.random = () => 0.9;
  for (const status of [401, 403, 429]) {
    calls = [];
    answer = (key) => (key === 'one' ? no(status) : ok());
    assert.equal(await ask(question), 'Well done.');
    assert.deepEqual(calls, [{ key: 'one', model: 'big' }, { key: 'two', model: 'big' }]);
  }
});

test('any other trouble goes straight to the next model', async () => {
  answer = (_, model) => (model === 'big' ? no(503) : ok());
  assert.equal(await ask(question), 'Well done.');
  assert.deepEqual(calls.map((c) => c.model), ['big', 'small']);
});

test('at worst it makes six calls, as the hosting allows ten for a whole request', async () => {
  answer = () => no(429, { 'retry-after': '0.01' });
  assert.equal(await ask(question), null);
  assert.equal(calls.length, 6);
  calls = [];
  assert.equal(await transcribe(new Blob(['x']), 'meal.m4a', ''), null);
  assert.equal(calls.length, 4);
});

test('without a key it gives up quietly', async () => {
  delete process.env.GROQ_API_KEY;
  delete process.env.GROQ_API_KEY_2;
  assert.equal(await ask(question), null);
  assert.equal(calls.length, 0);
});
