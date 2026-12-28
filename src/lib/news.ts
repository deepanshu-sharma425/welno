// What's new, and which of it someone hasn't seen. Pure, so it can be tested in Node.
import type { News, NewsItem } from '../data/news';

/** More than this is too much to read before an update. */
const MOST = 6;
/** What came out after the version someone has, newest first. */
export const newsAfter = (list: News[], id: string): NewsItem[] =>
  list.filter((n) => n.id > id).sort((a, b) => (a.id < b.id ? 1 : -1)).flatMap((n) => n.items).slice(0, MOST);
export const newestOf = (list: News[]) => list.reduce((id, n) => (n.id > id ? n.id : id), '');

const isText = (x: unknown): x is string => typeof x === 'string' && x.length > 0 && x.length < 500;
/** Whether this is what the server should send. Anything else is left out, such as the page a hotel shows before it lets someone online. */
export function readNews(x: unknown): News[] {
  const list = typeof x === 'object' && x !== null && 'news' in x && Array.isArray(x.news) ? (x.news as News[]) : [];
  return list.filter((n) => isText(n?.id) && Array.isArray(n.items) && n.items.every((i) => isText(i?.icon) && isText(i.title) && isText(i.text)));
}
