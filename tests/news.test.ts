/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { news, type News } from '../src/data/news.ts';
import { newestOf, newsAfter, readNews } from '../src/lib/news.ts';

const item = (title: string) => ({ icon: 'star' as const, title, text: 'x' });
const list: News[] = [{ id: '2027-01-05b', items: [item('c')] }, { id: '2027-01-05', items: [item('b')] }, { id: '2026-12-28', items: [item('a'), item('a2')] }];

test('the list of what’s new goes from newest to oldest, and every entry says something', () => {
  assert.ok(news.length > 0);
  for (const [i, n] of news.entries()) {
    assert.match(n.id, /^20\d\d-\d\d-\d\d[a-z]?$/);
    assert.ok(!Number.isNaN(Date.parse(n.id.slice(0, 10))), n.id);
    if (i) assert.ok(n.id < news[i - 1].id, `${n.id} isn’t older than ${news[i - 1].id}`);
    assert.ok(n.items.length > 0 && n.items.length <= 6 && new Set(n.items.map((x) => x.title)).size === n.items.length, n.id);
    // Short enough to read before an update.
    for (const x of n.items) assert.ok(x.title.length <= 40 && x.text.length <= 180 && /[.!?]$/.test(x.text), x.title);
  }
  assert.equal(newestOf(news), news[0].id);
});

test('someone sees what came out after their own version, newest first', () => {
  assert.deepEqual(newsAfter(list, '2027-01-05').map((x) => x.title), ['c']);
  assert.deepEqual(newsAfter(list.toReversed(), '2026-12-01').map((x) => x.title), ['c', 'b', 'a', 'a2']);
  assert.deepEqual(newsAfter(list, newestOf(list)), []);
  assert.deepEqual([newestOf(list), newestOf([])], ['2027-01-05b', '']);
  assert.equal(newsAfter(Array.from({ length: 9 }, (_, i) => ({ id: `2027-02-0${i + 1}`, items: [item(`${i}`)] })), '').length, 6);
});

test('only believes an answer that looks like news', () => {
  assert.deepEqual(readNews(JSON.parse(JSON.stringify({ news: list }))), list);
  for (const wrong of [null, undefined, 'news', [], {}, { news: 'x' }, { news: [null, 1, { id: 5, items: [] }, { id: 'a' }, { id: 'a', items: [{ title: 'no icon', text: 'x' }] }] }]) assert.deepEqual(readNews(wrong), []);
});
